import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanupFoldableRuntime, initFoldableRuntime } from '@/lib/foldable/initFoldableRuntime';
import { useFoldableStore, windowSizeClassFor } from './useFoldableStore';

const native = vi.hoisted(() => ({
  isNative: false,
  listeners: new Map<string, (event: unknown) => void>(),
  remove: vi.fn(),
  install: vi.fn(async () => {}),
  getFoldState: vi.fn(),
  getBarPlacement: vi.fn(),
  isDeviceFoldable: vi.fn(),
}));

vi.mock('@/lib/platform', () => ({ isNativeApp: () => native.isNative }));
vi.mock('@erkamyaman/capacitor-foldable', () => ({
  installFoldablePolyfill: native.install,
  Foldable: {
    addListener: vi.fn(async (name: string, listener: (event: unknown) => void) => {
      native.listeners.set(name, listener);
      return { remove: native.remove };
    }),
    getFoldState: native.getFoldState,
    getBarPlacement: native.getBarPlacement,
    isDeviceFoldable: native.isDeviceFoldable,
  },
}));

const root = document.documentElement;
let width = 390;
let height = 844;
let mediaListeners: Array<() => void> = [];
let segments: Array<{ x: number; y: number; width: number; height: number }> = [];
const devicePosture = Object.assign(new EventTarget(), { type: 'continuous' });

function resize(next: number) {
  width = next;
  mediaListeners.forEach((listener) => listener());
}

function fold(type: string, next: typeof segments) {
  segments = next;
  devicePosture.type = type;
  devicePosture.dispatchEvent(new Event('change'));
}

const bookSegments = [
  { x: 0, y: 0, width: 440, height: 800 },
  { x: 460, y: 0, width: 440, height: 800 },
];

beforeEach(() => {
  width = 390;
  height = 844;
  mediaListeners = [];
  segments = [];
  devicePosture.type = 'continuous';
  native.isNative = false;
  native.listeners.clear();
  native.remove.mockClear();
  native.install.mockClear();
  native.getFoldState.mockResolvedValue({ state: 'flat', posture: 'flat', isSeparating: false });
  native.getBarPlacement.mockResolvedValue({ verticalBarEdge: null, inset: 0 });
  native.isDeviceFoldable.mockResolvedValue({ foldable: false, supportsTabletop: false });

  vi.stubGlobal('matchMedia', (query: string) => ({
    get matches() {
      const [, side, px] = /min-(width|height):\s*(\d+)px/.exec(query) ?? [];
      return (side === 'height' ? height : width) >= Number(px);
    },
    addEventListener: (_: string, listener: () => void) => mediaListeners.push(listener),
    removeEventListener: (_: string, listener: () => void) => {
      mediaListeners = mediaListeners.filter((item) => item !== listener);
    },
  }));
  vi.stubGlobal('viewport', {
    get segments() {
      return segments;
    },
  });
  Object.defineProperty(navigator, 'devicePosture', { configurable: true, value: devicePosture });
});

afterEach(() => {
  cleanupFoldableRuntime();
  vi.unstubAllGlobals();
  Reflect.deleteProperty(navigator, 'devicePosture');
});

describe('windowSizeClassFor', () => {
  it.each([
    [599, 'compact'],
    [600, 'medium'],
    [839, 'medium'],
    [840, 'expanded'],
  ])('%ipx is %s', (px, expected) => {
    expect(windowSizeClassFor(px >= 600, px >= 840)).toBe(expected);
  });
});

describe('foldable runtime on the web', () => {
  it('tracks the window size class without loading the plugin', async () => {
    await initFoldableRuntime();
    expect(useFoldableStore.getState()).toMatchObject({
      windowSizeClass: 'compact',
      isNativeCapacitor: false,
      hasResolvedInitialState: true,
    });
    expect(root.dataset.windowSize).toBe('compact');

    resize(900);
    expect(useFoldableStore.getState().windowSizeClass).toBe('expanded');
    expect(root.dataset.windowSize).toBe('expanded');
    expect(native.install).not.toHaveBeenCalled();
  });

  it('notes whether the window is tall enough for navigation at the side', async () => {
    height = 390;
    await initFoldableRuntime();
    expect(useFoldableStore.getState().isTallWindow).toBe(false);

    height = 800;
    mediaListeners.forEach((listener) => listener());
    expect(useFoldableStore.getState().isTallWindow).toBe(true);
  });

  it('does not count the on-screen keyboard as a shorter window', async () => {
    const field = document.body.appendChild(document.createElement('input'));
    height = 800;
    await initFoldableRuntime();

    // The keyboard comes up under a tablet's text field.
    field.focus();
    height = 424;
    mediaListeners.forEach((listener) => listener());
    expect(useFoldableStore.getState().isTallWindow).toBe(true);

    // The same height with nothing being typed is a window that really is short.
    field.blur();
    mediaListeners.forEach((listener) => listener());
    expect(useFoldableStore.getState().isTallWindow).toBe(false);
    field.remove();
  });

  it('still notices a short window that was short before typing', async () => {
    const field = document.body.appendChild(document.createElement('input'));
    height = 390;
    await initFoldableRuntime();
    field.focus();
    mediaListeners.forEach((listener) => listener());
    expect(useFoldableStore.getState().isTallWindow).toBe(false);
    field.remove();
  });

  it('reads book and tabletop from the device posture and segments', async () => {
    await initFoldableRuntime();

    fold('folded', bookSegments);
    expect(useFoldableStore.getState()).toMatchObject({
      posture: 'book',
      segmentCount: 2,
      hingeRect: { x: 440, y: 0, width: 20, height: 800 },
    });
    expect(root.dataset.posture).toBe('book');
    expect(root.style.getPropertyValue('--fold-left')).toBe('440px');
    expect(root.classList.contains('fold-vertical')).toBe(true);

    fold('folded', [
      { x: 0, y: 0, width: 800, height: 440 },
      { x: 0, y: 460, width: 800, height: 440 },
    ]);
    expect(useFoldableStore.getState()).toMatchObject({
      posture: 'tabletop',
      hingeRect: { x: 0, y: 440, width: 800, height: 20 },
    });
    expect(root.classList.contains('fold-horizontal')).toBe(true);
  });

  it.each([
    ['flat', () => {}],
    ['folded', () => fold('folded', bookSegments)],
  ])('writes nothing when the page resizes and the fold has not changed (%s)', async (_, arrange) => {
    await initFoldableRuntime();
    arrange();
    root.classList.add('dark');
    const writes = new MutationObserver(() => {});
    writes.observe(root, { attributes: true });
    const before = useFoldableStore.getState();

    // Any change of page height reads the fold again.
    window.dispatchEvent(new Event('resize'));

    expect(writes.takeRecords()).toEqual([]);
    expect(useFoldableStore.getState()).toBe(before);
    writes.disconnect();
    root.classList.remove('dark');
  });

  it('counts trifold segments and measures the first hinge', async () => {
    await initFoldableRuntime();
    fold('continuous', [
      { x: 0, y: 0, width: 340, height: 800 },
      { x: 350, y: 0, width: 340, height: 800 },
      { x: 700, y: 0, width: 340, height: 800 },
    ]);
    expect(useFoldableStore.getState()).toMatchObject({
      posture: 'flat',
      segmentCount: 3,
      hingeRect: { x: 340, y: 0, width: 10, height: 800 },
    });
  });

  it('removes stale fold properties when back to one segment', async () => {
    await initFoldableRuntime();
    fold('folded', bookSegments);
    fold('continuous', []);

    expect(useFoldableStore.getState()).toMatchObject({ posture: 'flat', segmentCount: 1, hingeRect: null });
    expect(root.style.getPropertyValue('--fold-left')).toBe('');
    expect(root.classList.contains('fold-vertical')).toBe(false);
  });

  it('starts once and cleans up its listeners and root state', async () => {
    await initFoldableRuntime();
    await initFoldableRuntime();
    expect(mediaListeners).toHaveLength(3);

    cleanupFoldableRuntime();
    expect(mediaListeners).toHaveLength(0);
    expect(root.dataset.posture).toBeUndefined();
    expect(root.dataset.windowSize).toBeUndefined();
  });
});

describe('foldable runtime on native', () => {
  beforeEach(() => {
    native.isNative = true;
  });

  it('installs the polyfill and follows native fold and bar events', async () => {
    await initFoldableRuntime();
    expect(native.install).toHaveBeenCalledTimes(1);
    expect(useFoldableStore.getState()).toMatchObject({
      isNativeCapacitor: true,
      hasResolvedInitialState: true,
      barPlacement: 'bottom',
    });

    const hingeBounds = { x: 0, y: 330, width: 466, height: 40 };
    native.listeners.get('foldStateChange')?.({ state: 'half-opened', posture: 'tabletop', hingeBounds });
    native.listeners.get('barPlacementChange')?.({ verticalBarEdge: 'trailing', inset: 68 });
    expect(useFoldableStore.getState()).toMatchObject({
      posture: 'tabletop',
      hingeRect: hingeBounds,
      barPlacement: 'trailing',
      barInset: 68,
    });
    // The plugin polyfill owns --fold-* on native.
    expect(root.style.getPropertyValue('--fold-top')).toBe('');

    native.listeners.get('foldStateChange')?.({
      state: 'flat',
      posture: 'flat',
      activeDisplay: 'outer',
      hingeBounds,
    });
    expect(useFoldableStore.getState()).toMatchObject({ posture: 'flat', hingeRect: null });

    cleanupFoldableRuntime();
    expect(native.remove).toHaveBeenCalledTimes(2);
  });

  it('reads the fold and bars again when the app comes back to the screen', async () => {
    await initFoldableRuntime();
    const hingeBounds = { x: 456, y: 0, width: 40, height: 669 };
    native.getFoldState.mockResolvedValue({ state: 'half-opened', posture: 'book', hingeBounds });
    native.getBarPlacement.mockResolvedValue({ verticalBarEdge: 'trailing', inset: 84 });

    document.dispatchEvent(new Event('visibilitychange'));

    await vi.waitFor(() =>
      expect(useFoldableStore.getState()).toMatchObject({
        posture: 'book',
        barPlacement: 'trailing',
        barInset: 84,
      }),
    );
  });

  it('notes that the device folds, whichever screen it is on', async () => {
    native.isDeviceFoldable.mockResolvedValue({ foldable: true, supportsTabletop: true });

    await initFoldableRuntime();

    expect(useFoldableStore.getState().isFoldableDevice).toBe(true);
  });

  it('still resolves when the plugin fails', async () => {
    native.install.mockRejectedValueOnce(new Error('unavailable'));
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});

    await initFoldableRuntime();

    expect(useFoldableStore.getState().hasResolvedInitialState).toBe(true);
    expect(error).toHaveBeenCalled();
    error.mockRestore();
  });
});
