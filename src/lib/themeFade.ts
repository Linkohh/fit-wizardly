import { flushSync } from 'react-dom';

/**
 * Crossfade for theme changes the user taps (Light / System / Dark).
 *
 * History: until May 2026 a theme switch faded over 920 ms. Commit 32a89e8
 * ("Fix theme sync regression") removed that, so switches now snap. This
 * brings the fade back without the old problem:
 *
 * - The theme change itself still happens in one synchronous step. `flushSync`
 *   runs the store update and ThemeProvider's layout effect (which sets the
 *   `dark` class on <html>) inside the View Transition callback, so the store,
 *   the class and the screen never disagree.
 * - The fade is a View Transition snapshot crossfade, so gradients (the drawer
 *   and the living background) fade too; CSS transitions can't interpolate them.
 * - It uses its own `data-theme-fade` attribute, not the old
 *   `data-theme-transition` one, so none of the legacy transition rules fire.
 * - Taps during a fade still work. Chromium sends every tap made while a View
 *   Transition runs to <html>, even with `pointer-events: none` on the overlay,
 *   so a quick Light→Dark→Light tap used to land "outside" the menu drawer,
 *   close it, and lose the tap. `guardTapsDuringFade` catches such a tap before
 *   anything else sees it, ends the fade, and passes the tap on to whatever is
 *   really under the finger.
 * - No fade when Reduce Motion is on, when the browser has no View Transitions
 *   (older iOS Safari, for example), or when the visible theme won't change.
 *   In those cases the change applies immediately, exactly as before.
 * - OS theme changes in System mode are not faded (they don't come through here).
 */

export const THEME_FADE_ATTRIBUTE = 'data-theme-fade';

/**
 * Set while a theme change is applied so no element runs its own colour
 * transition underneath the crossfade (see the matching rule in index.css).
 */
export const THEME_SWITCHING_ATTRIBUTE = 'data-theme-switching';

/** Turns element transitions back on after the theme change has painted. */
function endSwitching(root: HTMLElement): void {
  requestAnimationFrame(() => {
    requestAnimationFrame(() => root.removeAttribute(THEME_SWITCHING_ATTRIBUTE));
  });
}

type ResolvedTheme = 'light' | 'dark';

interface ViewTransitionLike {
  finished: Promise<void>;
  skipTransition?: () => void;
}

type DocumentWithViewTransitions = Document & {
  startViewTransition?: (callback: () => void) => ViewTransitionLike;
};

/**
 * Every selection gets a number. A fade's change runs a frame late (the browser
 * captures the old screen first), so a newer tap can land in between; the late
 * change then does nothing, and the newest choice wins.
 */
let latestSelection = 0;

/** The fade on screen right now, if any. */
let activeTransition: ViewTransitionLike | null = null;

/** A tap that hit the fade overlay, waiting to be passed on when the finger lifts. */
let pendingTap: { pointerId: number; x: number; y: number } | null = null;

let tapGuardInstalled = false;

/** Finger movement (px) beyond which a press is a scroll or swipe, not a tap. */
const TAP_SLOP_PX = 10;

/** Frames to wait for the overlay to go away before giving up on a tap. */
const TAP_FORWARD_FRAMES = 4;

const DIALOG_SELECTOR = '[role="dialog"]';

const INTERACTIVE_SELECTOR = 'button, a[href], input, select, textarea, label, [role="button"], [role="switch"], [tabindex]';

function forwardTap(x: number, y: number, framesLeft: number): void {
  const target = document.elementFromPoint(x, y);
  if (!target || target === document.documentElement) {
    if (framesLeft > 0) requestAnimationFrame(() => forwardTap(x, y, framesLeft - 1));
    return;
  }
  // Outside an open dialog (the menu drawer's dimmed backdrop, say): replay the
  // press, not a click, because that is what closes a Radix dialog.
  if (document.querySelector(DIALOG_SELECTOR) && !target.closest(DIALOG_SELECTOR)) {
    const init = { bubbles: true, cancelable: true, clientX: x, clientY: y };
    target.dispatchEvent(
      typeof PointerEvent === 'function'
        ? new PointerEvent('pointerdown', { ...init, pointerType: 'mouse', isPrimary: true })
        : new MouseEvent('pointerdown', init),
    );
    return;
  }
  const interactive = target.closest(INTERACTIVE_SELECTOR);
  if (interactive instanceof HTMLElement) {
    interactive.click();
    return;
  }
  target.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, clientX: x, clientY: y }));
}

function handleFadePointerDown(event: PointerEvent): void {
  if (!activeTransition || event.target !== document.documentElement) return;
  // Hide this tap from everything else (Radix would treat it as "outside" and close the drawer).
  event.preventDefault();
  event.stopImmediatePropagation();
  pendingTap = { pointerId: event.pointerId, x: event.clientX, y: event.clientY };
  // End the fade now so the real page is under the finger again by the time it lifts.
  activeTransition.skipTransition?.();
}

function handleFadePointerUp(event: PointerEvent): void {
  if (!pendingTap || event.pointerId !== pendingTap.pointerId) return;
  const tap = pendingTap;
  pendingTap = null;
  event.preventDefault();
  event.stopImmediatePropagation();
  const moved = Math.hypot(event.clientX - tap.x, event.clientY - tap.y);
  if (moved <= TAP_SLOP_PX) forwardTap(tap.x, tap.y, TAP_FORWARD_FRAMES);
}

function handleFadePointerCancel(event: PointerEvent): void {
  if (pendingTap && event.pointerId === pendingTap.pointerId) pendingTap = null;
}

/** Installs, once, the capture-phase listeners that rescue taps made during a fade. */
function guardTapsDuringFade(): void {
  if (tapGuardInstalled) return;
  tapGuardInstalled = true;
  window.addEventListener('pointerdown', handleFadePointerDown, true);
  window.addEventListener('pointerup', handleFadePointerUp, true);
  window.addEventListener('pointercancel', handleFadePointerCancel, true);
}

function prefersReducedMotion(): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** The theme a mode shows right now ('system' follows the OS), as themeStore resolves it. */
export function themeShownBy(mode: 'light' | 'dark' | 'system'): ResolvedTheme {
  if (mode !== 'system') return mode;
  return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-color-scheme: dark)').matches
    ? 'dark'
    : 'light';
}

function currentTheme(): ResolvedTheme {
  return document.documentElement.classList.contains('dark') ? 'dark' : 'light';
}

/** TEMPORARY: instant theme change under a plain overlay (old background colour) that fades out. */
function overlayFade(applyChange: () => void): void {
  const root = document.documentElement;
  const overlay = document.createElement('div');
  overlay.style.cssText = `position:fixed;inset:0;z-index:2147483647;pointer-events:none;opacity:1;background:${getComputedStyle(document.body).backgroundColor};transition:opacity 350ms ease-out`;
  document.body.appendChild(overlay);
  root.setAttribute(THEME_SWITCHING_ATTRIBUTE, '');
  applyChange();
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      overlay.style.opacity = '0';
      root.removeAttribute(THEME_SWITCHING_ATTRIBUTE);
    });
  });
  window.setTimeout(() => overlay.remove(), 600);
}

/**
 * Runs `applyChange` (which must update the theme store) with a crossfade when
 * the visible theme goes from one to the other. Never throws; falls back to an
 * immediate change.
 */
export function changeThemeWithFade(nextTheme: ResolvedTheme, applyChange: () => void): void {
  const doc = document as DocumentWithViewTransitions;
  const root = document.documentElement;
  const selectionId = ++latestSelection;
  // TEMPORARY test switch (?themefx=none|overlay) to find which fade is flicker-free on real phones.
  const effect = new URLSearchParams(window.location.search).get('themefx');
  if (effect === 'overlay' && !prefersReducedMotion() && nextTheme !== currentTheme()) {
    overlayFade(applyChange);
    return;
  }
  const canFade =
    effect !== 'none' &&
    typeof doc.startViewTransition === 'function' &&
    !prefersReducedMotion() &&
    nextTheme !== currentTheme();

  if (!canFade) {
    // Also ends any earlier fade's attribute: that fade's own clear() no longer matches.
    root.removeAttribute(THEME_FADE_ATTRIBUTE);
    root.setAttribute(THEME_SWITCHING_ATTRIBUTE, '');
    applyChange();
    endSwitching(root);
    return;
  }

  root.setAttribute(THEME_FADE_ATTRIBUTE, nextTheme === 'dark' ? 'to-dark' : 'to-light');
  root.setAttribute(THEME_SWITCHING_ATTRIBUTE, '');

  let transition: ViewTransitionLike | null = null;
  const clear = () => {
    if (activeTransition === transition) activeTransition = null;
    // A newer tap may have started its own fade; only the latest one clears.
    if (selectionId === latestSelection) {
      root.removeAttribute(THEME_FADE_ATTRIBUTE);
      endSwitching(root);
    }
  };

  guardTapsDuringFade();


  try {
    transition = doc.startViewTransition!(() => {
      // Stale: a newer tap has already chosen. Skip, so it can't be overwritten.
      if (selectionId !== latestSelection) return;
      flushSync(applyChange);
    });
    activeTransition = transition;
    transition.finished.then(clear, clear);
  } catch (error) {
    console.error('[FitWizard] Theme fade failed; applying the theme directly.', error);
    clear();
    applyChange();
  }
}
