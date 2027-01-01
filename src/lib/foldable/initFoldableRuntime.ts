/**
 * Starts fold and window-size detection. Call once, before React renders.
 *
 * Every platform is read through the web standards (`navigator.devicePosture`,
 * `viewport.segments`, `matchMedia`). On native the plugin's polyfill supplies
 * those, sets the `--fold-*` properties itself, and adds what the standards
 * lack: the hinge position while flat, and where the system put its bars.
 *
 * The plugin loads with a dynamic `import()` on native only, so none of it is
 * in the web startup bundle.
 */
import type { BarPlacement, FoldState } from '@erkamyaman/capacitor-foldable';
import { isNativeApp } from '@/lib/platform';
import {
  INITIAL_FOLDABLE_STATE,
  useFoldableStore,
  windowSizeClassFor,
  type FoldPosture,
  type FoldRect,
} from '@/stores/useFoldableStore';

const WEB_FOLD_PROPERTIES = ['--fold-left', '--fold-top', '--fold-width', '--fold-height'];
const WEB_FOLD_CLASSES = ['fold-vertical', 'fold-horizontal'];

interface FoldableWindow {
  viewport?: { segments?: ArrayLike<FoldRect> | null };
  visualViewport?: { segments?: ArrayLike<FoldRect> | null } | null;
}

interface PostureSource extends EventTarget {
  type: string;
}

let started: Promise<void> | null = null;
let teardown: Array<() => void> = [];
/** Bumped on cleanup, so a start that is still awaiting the plugin gives up. */
let generation = 0;

function devicePosture(): PostureSource | undefined {
  return (navigator as Navigator & { devicePosture?: PostureSource }).devicePosture;
}

function readSegments(): FoldRect[] {
  const source = window as unknown as FoldableWindow;
  const segments = source.viewport?.segments ?? source.visualViewport?.segments;
  return Array.from(segments ?? [], ({ x, y, width, height }) => ({ x, y, width, height }));
}

/** The gap between the first two segments. */
function hingeBetween([first, second]: FoldRect[]): FoldRect | null {
  if (!second) return null;

  if (second.y > first.y) {
    const y = first.y + first.height;
    return { x: first.x, y, width: first.width, height: second.y - y };
  }

  const x = first.x + first.width;
  return { x, y: first.y, width: second.x - x, height: first.height };
}

/** On the web only: the native polyfill owns these. */
function syncWebFoldProperties(hinge: FoldRect | null): void {
  const root = document.documentElement;
  root.classList.remove(...WEB_FOLD_CLASSES);

  if (!hinge) {
    WEB_FOLD_PROPERTIES.forEach((name) => root.style.removeProperty(name));
    return;
  }

  const values = [hinge.x, hinge.y, hinge.width, hinge.height];
  WEB_FOLD_PROPERTIES.forEach((name, index) => root.style.setProperty(name, `${values[index]}px`));
  root.classList.add(hinge.height > hinge.width ? 'fold-vertical' : 'fold-horizontal');
}

/** Whether the on-screen keyboard may be up. */
function isTyping(): boolean {
  return Boolean(document.activeElement?.matches(
    'textarea, [contenteditable="true"], input:not([type="button"], [type="checkbox"], [type="radio"], [type="range"], [type="submit"], [type="file"])',
  ));
}

function startWindowSizeClass(): void {
  const medium = window.matchMedia('(min-width: 600px)');
  const expanded = window.matchMedia('(min-width: 840px)');
  const tall = window.matchMedia('(min-height: 480px)');

  const update = () => {
    const windowSizeClass = windowSizeClassFor(medium.matches, expanded.matches);
    document.documentElement.dataset.windowSize = windowSizeClass;
    // The keyboard shortens the window. That must not move the navigation while typing.
    const isTallWindow = tall.matches || (isTyping() && useFoldableStore.getState().isTallWindow);
    useFoldableStore.setState({ windowSizeClass, isTallWindow });
  };

  for (const query of [medium, expanded, tall]) {
    query.addEventListener('change', update);
    teardown.push(() => query.removeEventListener('change', update));
  }
  update();
}

/**
 * Keeps segments and posture current. `nativeFold` returns the plugin's latest
 * report, or null on the web.
 */
function startSegmentTracking(nativeFold: () => FoldState | null): () => void {
  let lastReading = '';
  const update = () => {
    const segments = readSegments();
    const fold = nativeFold();
    let hingeRect: FoldRect | null;
    let posture: FoldPosture = 'flat';

    if (fold) {
      // The outer screen has no fold, whatever the hinge is doing.
      const onOuterDisplay = fold.activeDisplay === 'outer';
      hingeRect = onOuterDisplay ? null : (fold.hingeBounds ?? null);
      if (!onOuterDisplay) posture = fold.posture;
    } else {
      hingeRect = hingeBetween(segments);
      if (hingeRect && devicePosture()?.type === 'folded') {
        posture = hingeRect.height > hingeRect.width ? 'book' : 'tabletop';
      }
    }

    // Every change of page height lands here. Write only when the fold itself changed.
    const reading = JSON.stringify([posture, hingeRect, segments]);
    if (reading === lastReading) return;
    lastReading = reading;

    if (!fold) syncWebFoldProperties(hingeRect);
    document.documentElement.dataset.posture = posture;
    useFoldableStore.setState({
      posture,
      segments,
      segmentCount: Math.max(segments.length, 1),
      hingeRect,
    });
  };

  const posture = devicePosture();
  posture?.addEventListener('change', update);
  teardown.push(() => posture?.removeEventListener('change', update));

  window.addEventListener('resize', update);
  teardown.push(() => window.removeEventListener('resize', update));

  if (typeof ResizeObserver !== 'undefined') {
    const observer = new ResizeObserver(update);
    observer.observe(document.documentElement);
    teardown.push(() => observer.disconnect());
  }

  update();
  return update;
}

async function startNative(run: number): Promise<void> {
  const { Foldable, installFoldablePolyfill } = await import('@erkamyaman/capacitor-foldable');
  // Before segment tracking: it defines the APIs that tracking listens to.
  await installFoldablePolyfill();
  if (run !== generation) return;

  let fold: FoldState | null = null;
  const update = startSegmentTracking(() => fold);
  const applyFold = (next: FoldState) => {
    fold = next;
    update();
  };

  let barEvents = 0;
  const applyBars = ({ verticalBarEdge, inset }: BarPlacement) => {
    useFoldableStore.setState({ barPlacement: verticalBarEdge ?? 'bottom', barInset: inset });
  };

  const handles = [
    await Foldable.addListener('foldStateChange', applyFold),
    await Foldable.addListener('barPlacementChange', (next) => {
      barEvents++;
      applyBars(next);
    }),
  ];
  const remove = () => handles.forEach((handle) => void handle.remove());
  if (run !== generation) return remove();
  teardown.push(remove);

  // An event that arrives while these are in flight is newer than the reply.
  const initialFold = await Foldable.getFoldState();
  if (run !== generation) return;
  if (!fold) applyFold(initialFold);

  const { foldable } = await Foldable.isDeviceFoldable();
  if (run !== generation) return;
  useFoldableStore.setState({ isFoldableDevice: foldable });

  const seenBars = barEvents;
  const initialBars = await Foldable.getBarPlacement();
  if (run !== generation) return;
  if (barEvents === seenBars) applyBars(initialBars);

  // iOS suspends the web view while the app moves between displays, so events
  // can be late or missed. Ask again on the way back.
  const refresh = () => {
    if (document.visibilityState !== 'visible') return;
    void Promise.all([Foldable.getFoldState(), Foldable.getBarPlacement()])
      .then(([nextFold, nextBars]) => {
        if (run !== generation) return;
        applyFold(nextFold);
        applyBars(nextBars);
      })
      .catch((error: unknown) => console.error('[Foldable] Could not refresh:', error));
  };
  document.addEventListener('visibilitychange', refresh);
  window.addEventListener('focus', refresh);
  teardown.push(() => {
    document.removeEventListener('visibilitychange', refresh);
    window.removeEventListener('focus', refresh);
  });
}

export function initFoldableRuntime(): Promise<void> {
  if (started) return started;

  const run = generation;
  const native = isNativeApp();
  useFoldableStore.setState({ isNativeCapacitor: native });
  startWindowSizeClass();

  const tracking = native ? startNative(run) : Promise.resolve(void startSegmentTracking(() => null));

  started = tracking
    .catch((error: unknown) => console.error('[Foldable] Fold detection unavailable:', error))
    .then(() => {
      if (run === generation) useFoldableStore.setState({ hasResolvedInitialState: true });
    });
  return started;
}

export function cleanupFoldableRuntime(): void {
  generation++;
  started = null;
  teardown.forEach((undo) => undo());
  teardown = [];
  syncWebFoldProperties(null);
  delete document.documentElement.dataset.posture;
  delete document.documentElement.dataset.windowSize;
  useFoldableStore.setState(INITIAL_FOLDABLE_STATE);
}

import.meta.hot?.dispose(cleanupFoldableRuntime);
