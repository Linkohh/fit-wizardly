/**
 * The floating glass rail on an unfolded foldable or a large Android screen, and
 * the icon pill in iPhone Duo's side strip. Everywhere else the header menu is the navigation. Makes
 * room through the `--app-shell-*` properties it publishes on <html>.
 */
import { useCallback, useEffect, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { buildMobileNavItems, isMobileNavPathActive } from '@/components/header/mobile-drawer-model';
import { LiquidGlassNav } from '@/components/ui/LiquidGlassNav';
import { isFeatureEnabled } from '@/lib/featureFlags';
import { useAuthStore } from '@/stores/authStore';
import { useTrainerStore } from '@/stores/trainerStore';
import { useNavigationSurface, type NavigationSurface } from './useNavigationSurface';

/** Names short enough for a 72px rail. Other destinations keep their menu label. */
const SHORT_LABELS: Record<string, [key: string, fallback: string]> = {
  '/': ['nav.short.home', 'Home'],
  '/wizard': ['nav.short.create', 'Create'],
  '/plan': ['nav.short.plan', 'Plan'],
};

export function AdaptiveNavigationShell({ children }: { children: ReactNode }) {
  const surface = useNavigationSurface();

  return (
    <>
      {children}
      {surface && <NavigationRail key={surface.placement} {...surface} />}
    </>
  );
}

function NavigationRail({ placement, strip }: NavigationSurface) {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const isTrainerMode = useTrainerStore((state) => state.isTrainerMode);
  const isTrainerAuthorized = useAuthStore((state) => !state.user || state.profile?.is_trainer === true);

  useEffect(() => {
    const { style } = document.documentElement;
    // The system's strip already is the safe area, so it is not added to it.
    const width = strip
      ? `max(5rem, env(safe-area-inset-${placement === 'leading' ? 'left' : 'right'}, 0px))`
      : 'calc(var(--app-shell-gutter) + 4.5rem)';
    // The header only has to move for the strip; the floating rail sits below it.
    const properties = [`--app-shell-nav-${placement}`, ...(strip ? [`--app-shell-strip-${placement}`] : [])];
    properties.forEach((property) => style.setProperty(property, width));
    return () => properties.forEach((property) => style.removeProperty(property));
  }, [placement, strip]);

  const translate = useCallback(
    (key: string, fallback?: string) => t(key, fallback ?? key),
    [t],
  );
  const items = buildMobileNavItems({
    isTrainerMode: isFeatureEnabled('coach') && isTrainerAuthorized && isTrainerMode,
    t: translate,
  });

  return (
    <LiquidGlassNav
      aria-label={t('nav.app_sections', 'App sections')}
      placement={placement}
      strip={strip}
      isCurrent={(path) => isMobileNavPathActive(pathname, path)}
      items={items.map((item) => {
        const short = strip ? undefined : SHORT_LABELS[item.path];
        return short ? { ...item, label: t(...short) } : item;
      })}
    />
  );
}
