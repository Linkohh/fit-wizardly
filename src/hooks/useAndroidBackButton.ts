import { ANDROID_BACK_EVENT } from '@/lib/androidBack';
import { useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { getNativePlatform } from '@/lib/platform';

/** Menus, pop-up windows and sheets that are open over the screen. */
const OVERLAYS = [
  '[role="menu"][data-state="open"]',
  '[role="listbox"][data-state="open"]',
  '[role="dialog"][data-state="open"]',
  '[role="alertdialog"][data-state="open"]',
  '[aria-modal="true"]:not([data-state])',
].join(', ');

/**
 * Routes the Android system back gesture/button through in-app history.
 * On the first in-app page (or Home) it minimizes the app, matching platform convention,
 * instead of closing it.
 */
export function useAndroidBackButton(): void {
  const navigate = useNavigate();
  const location = useLocation();
  const stateRef = useRef({ canGoBack: false, isHome: true });

  useEffect(() => {
    stateRef.current = {
      canGoBack: location.key !== 'default',
      isHome: location.pathname === '/',
    };
  }, [location.key, location.pathname]);

  useEffect(() => {
    if (getNativePlatform() !== 'android') return;

    let removeListener: (() => void) | undefined;
    let isCancelled = false;

    void import('@capacitor/app')
      .then(({ App }) =>
        App.addListener('backButton', () => {
          if (!window.dispatchEvent(new Event(ANDROID_BACK_EVENT, { cancelable: true }))) return;
          const route = () => {
            const { canGoBack, isHome } = stateRef.current;
            if (canGoBack) {
              navigate(-1);
            } else if (!isHome) {
              navigate('/', { replace: true });
            } else {
              void App.minimizeApp();
            }
          };
          // Back closes whatever is open on top, as Esc does.
          const open = [...document.querySelectorAll<HTMLElement>(OVERLAYS)].at(-1);
          if (!open) return route();
          open.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
          // One that refuses to close, like the terms, must not trap the person in the app.
          setTimeout(() => {
            if (open.isConnected && open.dataset.state === 'open') route();
          }, 0);
        })
      )
      .then((handle) => {
        if (isCancelled) {
          void handle.remove();
        } else {
          removeListener = () => void handle.remove();
        }
      })
      .catch((error: unknown) => {
        console.error('[AndroidBack] Failed to register back button listener:', error);
      });

    return () => {
      isCancelled = true;
      removeListener?.();
    };
  }, [navigate]);
}
