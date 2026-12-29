/**
 * The one place that decides whether destinations live in a side surface or in
 * the header menu, so the two never list them at the same time.
 */
import { matchPath, useLocation } from 'react-router-dom';
import { useFoldableStore } from '@/stores/useFoldableStore';

/** Full-screen flows that keep the whole width to themselves. */
const FOCUSED_ROUTES = ['/onboarding', '/wizard', '/workout/:planId/:dayIndex'];

export interface NavigationSurface {
  placement: 'leading' | 'trailing';
  /** Icons only, inside the strip the system reserved for side bars (iPhone Duo). */
  strip: boolean;
}

export function useNavigationSurface(): NavigationSurface | null {
  const { pathname } = useLocation();
  const barPlacement = useFoldableStore((state) => state.barPlacement);
  // The open inner screen, flat or bent. Keyed to the fold rather than the
  // hinge angle, so bending the device does not swap the navigation.
  const uprightFold = useFoldableStore(
    (state) =>
      state.windowSizeClass !== 'compact' &&
      state.hingeRect !== null &&
      state.hingeRect.height > state.hingeRect.width,
  );

  if (FOCUSED_ROUTES.some((route) => matchPath(route, pathname))) return null;
  if (barPlacement !== 'bottom') return { placement: barPlacement, strip: true };
  return uprightFold ? { placement: 'leading', strip: false } : null;
}
