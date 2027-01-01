import { useEffect, useState } from 'react';
import { isNativeApp } from '@/lib/platform';
import { useStoresHydrated } from '@/hooks/useStoresHydrated';
import { useFoldableStore } from '@/stores/useFoldableStore';
import { useThemeStore } from '@/stores/themeStore';

/**
 * Native status bar and splash screen (contract #10, roadmap 2.4).
 *
 * - Keeps the status bar text readable for the current theme: light text on
 *   the dark theme, dark text on the light theme. On Android it also paints
 *   the bar to match the page (Android 14 and older; Android 15+ draws the app
 *   edge to edge and ignores the colour).
 * - Hides the splash screen once the persisted stores have loaded
 *   (`launchAutoHide: false` in capacitor.config.ts), so the first frame people
 *   see is the real app, not the loading screen. It also waits for the first
 *   fold reading, up to 250ms, so an unfolded launch does not shift layout.
 *
 * The plugins and the code that drives them (src/hooks/nativeChrome.ts) load
 * with a dynamic `import()` only on native, so none of it is in the web
 * startup bundle. On the web this hook does nothing.
 *
 * Also starts the rest-timer notification listener (restNotificationSync.ts)
 * once the stores have loaded.
 *
 * Mount once, in `src/App.tsx`.
 */

const FOLD_WAIT_MS = 250;

function loadNativeChrome() {
  return import('./nativeChrome').catch((error: unknown) => {
    console.error('[StatusBar] Failed to load native helpers:', error);
    return null;
  });
}

export function useStatusBarTheme(): void {
  const resolvedTheme = useThemeStore((state) => state.resolvedTheme);
  const storesHydrated = useStoresHydrated();
  const foldResolved = useFoldableStore((state) => state.hasResolvedInitialState);
  const [foldWaitOver, setFoldWaitOver] = useState(false);
  const readyToShow = storesHydrated && (foldResolved || foldWaitOver);

  useEffect(() => {
    if (!storesHydrated || !isNativeApp()) return;
    const timer = window.setTimeout(() => setFoldWaitOver(true), FOLD_WAIT_MS);
    return () => window.clearTimeout(timer);
  }, [storesHydrated]);

  useEffect(() => {
    if (!readyToShow || !isNativeApp()) return;
    void loadNativeChrome().then((chrome) => chrome?.hideSplashScreen());
  }, [readyToShow]);

  useEffect(() => {
    if (!isNativeApp()) return;
    void loadNativeChrome().then((chrome) => chrome?.applyStatusBarTheme(resolvedTheme));
  }, [resolvedTheme]);

  useEffect(() => {
    if (!storesHydrated || !isNativeApp()) return;
    // Rest-timer notification listener (Lane H Day 6). Started here because
    // this hook is the native app-start hook and runs once the stores have
    // loaded: it keeps the notification in step even when the workout is
    // changed without RestTimer on screen, including after a restart.
    void import('./restNotificationSync')
      .then((sync) => sync.startRestNotificationSync())
      .catch((error: unknown) => console.error('[Notifications] Rest sync unavailable:', error));
  }, [storesHydrated]);
}
