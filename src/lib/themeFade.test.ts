import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { THEME_FADE_ATTRIBUTE, changeThemeWithFade } from './themeFade';

type StartViewTransition = (callback: () => void) => { finished: Promise<void> };

function setReducedMotion(reduce: boolean) {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: query.includes('prefers-reduced-motion') ? reduce : false,
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  })) as unknown as typeof window.matchMedia;
}

function setViewTransitions(start: StartViewTransition | undefined) {
  Object.defineProperty(document, 'startViewTransition', { value: start, configurable: true, writable: true });
}

/** Mimics ThemeProvider: the store change puts the class on <html>. */
const applyDark = () => document.documentElement.classList.add('dark');

describe('changeThemeWithFade', () => {
  const originalMatchMedia = window.matchMedia;

  beforeEach(() => {
    document.documentElement.classList.remove('dark');
    document.documentElement.removeAttribute(THEME_FADE_ATTRIBUTE);
    setReducedMotion(false);
  });

  afterEach(() => {
    window.matchMedia = originalMatchMedia;
    setViewTransitions(undefined);
  });

  it('crossfades and applies the theme inside the transition, then clears its attribute', async () => {
    let resolveFinished!: () => void;
    const finished = new Promise<void>((resolve) => { resolveFinished = resolve; });
    let attributeDuringCallback: string | null = null;
    const start = vi.fn<StartViewTransition>((callback) => {
      attributeDuringCallback = document.documentElement.getAttribute(THEME_FADE_ATTRIBUTE);
      callback();
      return { finished };
    });
    setViewTransitions(start);

    changeThemeWithFade('dark', applyDark);

    expect(start).toHaveBeenCalledTimes(1);
    expect(attributeDuringCallback).toBe('to-dark');
    // The theme is applied synchronously, inside the transition callback.
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(document.documentElement.getAttribute(THEME_FADE_ATTRIBUTE)).toBe('to-dark');

    resolveFinished();
    await finished;
    await Promise.resolve();
    expect(document.documentElement.hasAttribute(THEME_FADE_ATTRIBUTE)).toBe(false);
  });

  it('applies immediately, with no fade, when Reduce Motion is on', () => {
    setReducedMotion(true);
    const start = vi.fn<StartViewTransition>();
    setViewTransitions(start);

    changeThemeWithFade('dark', applyDark);

    expect(start).not.toHaveBeenCalled();
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(document.documentElement.hasAttribute(THEME_FADE_ATTRIBUTE)).toBe(false);
  });

  it('applies immediately when the browser has no View Transitions', () => {
    setViewTransitions(undefined);
    changeThemeWithFade('dark', applyDark);
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(document.documentElement.hasAttribute(THEME_FADE_ATTRIBUTE)).toBe(false);
  });

  it("doesn't fade when the visible theme stays the same (e.g. System while the OS is light)", () => {
    const start = vi.fn<StartViewTransition>();
    setViewTransitions(start);
    const apply = vi.fn();

    changeThemeWithFade('light', apply);

    expect(start).not.toHaveBeenCalled();
    expect(apply).toHaveBeenCalledTimes(1);
  });

  it('still applies the theme if starting the transition throws', () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    setViewTransitions(() => { throw new Error('InvalidStateError'); });

    changeThemeWithFade('dark', applyDark);

    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(document.documentElement.hasAttribute(THEME_FADE_ATTRIBUTE)).toBe(false);
    consoleError.mockRestore();
  });

  it('keeps the latest choice when a second tap lands before the first fade has applied', async () => {
    // Real browsers run the callback a frame later, after capturing the old screen.
    const pending: Array<() => void> = [];
    setViewTransitions((callback) => {
      pending.push(callback);
      return { finished: Promise.resolve() };
    });
    let chosen = 'light';
    const choose = (mode: 'light' | 'dark') => () => {
      chosen = mode;
      document.documentElement.classList.toggle('dark', mode === 'dark');
    };

    changeThemeWithFade('dark', choose('dark')); // deferred
    changeThemeWithFade('light', choose('light')); // <html> is still light: applies at once
    expect(chosen).toBe('light');

    pending.forEach((callback) => callback()); // the stale Dark callback runs late
    expect(chosen).toBe('light');
    expect(document.documentElement.classList.contains('dark')).toBe(false);
    await Promise.resolve();
    await Promise.resolve();
    expect(document.documentElement.hasAttribute(THEME_FADE_ATTRIBUTE)).toBe(false);
  });

  it('lets only the latest of two quick taps clear the attribute', async () => {
    const resolvers: Array<() => void> = [];
    setViewTransitions((callback) => {
      callback();
      return { finished: new Promise<void>((resolve) => resolvers.push(resolve)) };
    });

    changeThemeWithFade('dark', applyDark);
    changeThemeWithFade('light', () => document.documentElement.classList.remove('dark'));
    expect(document.documentElement.getAttribute(THEME_FADE_ATTRIBUTE)).toBe('to-light');

    resolvers[0]();
    await Promise.resolve();
    await Promise.resolve();
    expect(document.documentElement.getAttribute(THEME_FADE_ATTRIBUTE)).toBe('to-light');

    resolvers[1]();
    await Promise.resolve();
    await Promise.resolve();
    expect(document.documentElement.hasAttribute(THEME_FADE_ATTRIBUTE)).toBe(false);
  });

  describe('taps made during a fade', () => {
    const originalElementFromPoint = document.elementFromPoint;
    let finishFade: () => void = () => undefined;

    afterEach(async () => {
      finishFade();
      await Promise.resolve();
      await Promise.resolve();
      document.elementFromPoint = originalElementFromPoint;
      document.body.innerHTML = '';
    });

    /** Chromium sends a tap made during a View Transition to <html>; mimic that. */
    function tapOnOverlay(x: number, y: number, pointerId = 1, liftAt: { x: number; y: number } = { x, y }) {
      const make = (type: string, at: { x: number; y: number }) => {
        const event = new MouseEvent(type, { bubbles: true, cancelable: true, clientX: at.x, clientY: at.y });
        Object.defineProperty(event, 'pointerId', { value: pointerId });
        return event;
      };
      const down = make('pointerdown', { x, y });
      document.documentElement.dispatchEvent(down);
      document.documentElement.dispatchEvent(make('pointerup', liftAt));
      return down;
    }

    function startFade() {
      const skipTransition = vi.fn();
      setViewTransitions((callback) => {
        callback();
        return { finished: new Promise<void>((resolve) => { finishFade = resolve; }), skipTransition };
      });
      changeThemeWithFade('dark', applyDark);
      return skipTransition;
    }

    it('hides the tap from outside-click handlers, ends the fade and passes the tap to the button underneath', () => {
      const skipTransition = startFade();
      const button = document.createElement('button');
      const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      button.appendChild(icon);
      document.body.appendChild(button);
      const onClick = vi.fn();
      button.addEventListener('click', onClick);
      document.elementFromPoint = vi.fn(() => icon as unknown as Element);
      const outsideHandler = vi.fn();
      document.addEventListener('pointerdown', outsideHandler);

      const down = tapOnOverlay(40, 60);

      expect(outsideHandler).not.toHaveBeenCalled();
      expect(down.defaultPrevented).toBe(true);
      expect(skipTransition).toHaveBeenCalledTimes(1);
      expect(document.elementFromPoint).toHaveBeenCalledWith(40, 60);
      expect(onClick).toHaveBeenCalledTimes(1);
      document.removeEventListener('pointerdown', outsideHandler);
    });

    it('replays a press outside an open dialog, so a backdrop tap still closes the drawer', () => {
      startFade();
      const dialog = document.createElement('div');
      dialog.setAttribute('role', 'dialog');
      const backdrop = document.createElement('div');
      document.body.append(backdrop, dialog);
      document.elementFromPoint = vi.fn(() => backdrop);
      const outsidePresses: EventTarget[] = [];
      const onPress = (event: Event) => { if (event.target !== document.documentElement) outsidePresses.push(event.target!); };
      const onClick = vi.fn();
      document.addEventListener('pointerdown', onPress);
      backdrop.addEventListener('click', onClick);

      tapOnOverlay(5, 5, 4);

      expect(outsidePresses).toEqual([backdrop]);
      expect(onClick).not.toHaveBeenCalled();
      document.removeEventListener('pointerdown', onPress);
    });

    it("doesn't turn a swipe into a tap", () => {
      startFade();
      const button = document.createElement('button');
      document.body.appendChild(button);
      const onClick = vi.fn();
      button.addEventListener('click', onClick);
      document.elementFromPoint = vi.fn(() => button);

      tapOnOverlay(40, 60, 2, { x: 40, y: 160 });

      expect(onClick).not.toHaveBeenCalled();
    });

    it('leaves taps alone when no fade is running', () => {
      const outsideHandler = vi.fn();
      document.addEventListener('pointerdown', outsideHandler);
      document.elementFromPoint = vi.fn(() => null);

      tapOnOverlay(10, 10, 3);

      expect(outsideHandler).toHaveBeenCalledTimes(1);
      expect(document.elementFromPoint).not.toHaveBeenCalled();
      document.removeEventListener('pointerdown', outsideHandler);
    });
  });
});
