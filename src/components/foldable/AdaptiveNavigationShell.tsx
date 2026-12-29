/**
 * The floating glass rail on an unfolded foldable, and the icon pill in iPhone
 * Duo's side strip. Everywhere else the header menu is the navigation. Makes
 * room through the `--app-shell-*` properties it publishes on <html>.
 */
import { Fragment, useCallback, useEffect, useRef, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { motion } from 'framer-motion';
import {
  buildMobileNavItems,
  isMobileNavPathActive,
  type MobileNavItem,
} from '@/components/header/mobile-drawer-model';
import { useMotionPreferences } from '@/hooks/use-motion-preferences';
import { isFeatureEnabled } from '@/lib/featureFlags';
import { cn } from '@/lib/utils';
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
  const { shouldReduceMotion } = useMotionPreferences();
  const isTrainerMode = useTrainerStore((state) => state.isTrainerMode);
  const isTrainerAuthorized = useAuthStore((state) => !state.user || state.profile?.is_trainer === true);
  const activeRef = useRef<HTMLAnchorElement>(null);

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

  // Coach Mode on a short screen scrolls the list; keep the current page in view.
  useEffect(() => {
    activeRef.current?.scrollIntoView?.({ block: 'nearest' });
  }, [pathname, placement]);

  const translate = useCallback(
    (key: string, fallback?: string) => t(key, fallback ?? key),
    [t],
  );
  const items = buildMobileNavItems({
    isTrainerMode: isFeatureEnabled('coach') && isTrainerAuthorized && isTrainerMode,
    t: translate,
  });

  const renderItem = ({ path, label, icon: Icon }: MobileNavItem) => {
    const current = isMobileNavPathActive(pathname, path);
    const short = SHORT_LABELS[path];
    const text = short && !strip ? t(...short) : label;

    return (
      <Link
        to={path}
        ref={current ? activeRef : undefined}
        aria-current={current ? 'page' : undefined}
        title={strip ? text : undefined}
        data-click-feedback-event="navigation"
        className={cn('aetheric-rail__item', current && 'is-active')}
      >
        {current && (
          <motion.span
            aria-hidden="true"
            layoutId="aetheric-rail-indicator"
            className="nav-indicator aetheric-rail__indicator"
            transition={shouldReduceMotion ? { duration: 0 } : { type: 'spring', stiffness: 500, damping: 30 }}
          />
        )}
        <span aria-hidden="true" className={cn('aetheric-drawer__nav-icon aetheric-rail__icon', current && 'is-active')}>
          <Icon className="h-5 w-5" />
        </span>
        <span className={cn('aetheric-rail__label', strip && 'sr-only')}>{text}</span>
      </Link>
    );
  };

  return (
    <motion.nav
      aria-label={t('nav.app_sections', 'App sections')}
      data-nav-rail={placement}
      className={cn(
        'aetheric-rail',
        strip && 'aetheric-rail--strip',
        placement === 'trailing' && 'aetheric-rail--trailing',
      )}
      initial={shouldReduceMotion ? false : { opacity: 0, x: placement === 'leading' ? -8 : 8 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: shouldReduceMotion ? 0 : 0.2 }}
    >
      <div className="aetheric-rail__list">
        {items.map((item, index) => (
          <Fragment key={item.path}>
            {item.section === 'trainer' && items[index - 1]?.section !== 'trainer' && (
              <span role="separator" className="aetheric-drawer__section-line aetheric-rail__divider" />
            )}
            {renderItem(item)}
          </Fragment>
        ))}
      </div>
    </motion.nav>
  );
}
