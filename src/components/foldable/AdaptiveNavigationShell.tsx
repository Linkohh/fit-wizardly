/**
 * Bottom tabs on compact windows, a side rail on wider ones or where the system
 * puts its bars at the side. The rest of the app makes room through the
 * `--app-shell-*` properties it publishes on <html>.
 */
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Link, matchPath, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Ellipsis } from 'lucide-react';
import {
  buildMobileNavItems,
  isMobileNavPathActive,
  type MobileNavItem,
} from '@/components/header/mobile-drawer-model';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { isFeatureEnabled } from '@/lib/featureFlags';
import { cn } from '@/lib/utils';
import { useAuthStore } from '@/stores/authStore';
import { useFoldableStore } from '@/stores/useFoldableStore';
import { useTrainerStore } from '@/stores/trainerStore';
import { useFoldableLayout } from './useFoldableLayout';

/** Full-screen flows that own the bottom of the screen. */
const FOCUSED_ROUTES = ['/onboarding', '/wizard', '/workout/:planId/:dayIndex'];
const TAB_PATHS = ['/', '/plan', '/exercises', '/history'];

const OFFSET_PROPERTIES = {
  bottom: ['--app-shell-bottom-nav-offset', 'calc(4rem + env(safe-area-inset-bottom, 0px))'],
  leading: ['--app-shell-nav-leading', 'calc(5rem + env(safe-area-inset-left, 0px))'],
  trailing: ['--app-shell-nav-trailing', 'calc(5rem + env(safe-area-inset-right, 0px))'],
} as const;

type Placement = keyof typeof OFFSET_PROPERTIES;

/** Where the system bars are at the side, its strip already is the safe area. */
const SYSTEM_STRIP = {
  leading: 'max(5rem, env(safe-area-inset-left, 0px))',
  trailing: 'max(5rem, env(safe-area-inset-right, 0px))',
};

const ITEM_CLASS =
  'flex min-h-12 flex-col items-center justify-center gap-1 rounded-md px-1 py-2 text-center text-[11px] leading-tight';

export function AdaptiveNavigationShell({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const foldable = useFoldableLayout();
  const compact = useFoldableStore((state) => state.windowSizeClass === 'compact');
  const barPlacement = useFoldableStore((state) => state.barPlacement);
  const isTrainerMode = useTrainerStore((state) => state.isTrainerMode);
  const isTrainerAuthorized = useAuthStore((state) => !state.user || state.profile?.is_trainer === true);
  const [moreOpen, setMoreOpen] = useState(false);

  const active = foldable && !FOCUSED_ROUTES.some((route) => matchPath(route, pathname));
  let placement: Placement = compact ? 'bottom' : 'leading';
  if (barPlacement !== 'bottom') placement = barPlacement;
  // Icons only, inside the strip the system reserved (iPhone Duo).
  const strip = barPlacement !== 'bottom';

  useEffect(() => {
    if (!active) return;
    const [property, added] = OFFSET_PROPERTIES[placement];
    const value = strip && placement !== 'bottom' ? SYSTEM_STRIP[placement] : added;
    const root = document.documentElement;
    root.style.setProperty(property, value);
    // Lets the header drop its own links while this is on screen.
    root.dataset.appRail = placement;
    return () => {
      root.style.removeProperty(property);
      delete root.dataset.appRail;
    };
  }, [active, placement, strip]);

  const translate = useCallback(
    (key: string, fallback?: string) => t(key, fallback ?? key),
    [t],
  );
  const items = buildMobileNavItems({
    isTrainerMode: isFeatureEnabled('coach') && isTrainerAuthorized && isTrainerMode,
    t: translate,
  });
  const bottom = placement === 'bottom';
  const tabs = bottom ? items.filter((item) => TAB_PATHS.includes(item.path)) : items;
  const overflow = bottom ? items.filter((item) => !TAB_PATHS.includes(item.path)) : [];
  const moreLabel = t('nav.more', 'More');

  const renderItem = ({ path, label, icon: Icon }: MobileNavItem) => {
    const current = isMobileNavPathActive(pathname, path);
    return (
      <Link
        key={path}
        to={path}
        onClick={() => setMoreOpen(false)}
        aria-current={current ? 'page' : undefined}
        title={strip ? label : undefined}
        className={cn(ITEM_CLASS, current ? 'font-medium text-primary' : 'text-muted-foreground')}
      >
        <Icon aria-hidden="true" className="h-5 w-5" />
        <span className={cn(strip && 'sr-only')}>{label}</span>
      </Link>
    );
  };

  return (
    <>
      {children}
      {active && (
        <nav
          aria-label={t('nav.app_sections', 'App sections')}
          data-nav-rail={bottom ? undefined : placement}
          className={cn(
            'fixed z-40 border-border/50 bg-background/95 backdrop-blur print:hidden',
            bottom && 'inset-x-0 bottom-0 grid grid-cols-5 border-t pb-[env(safe-area-inset-bottom,0px)]',
            !bottom && 'inset-y-0 flex flex-col gap-1 overflow-y-auto pt-[env(safe-area-inset-top,0px)]',
            !bottom && !strip && 'pb-[env(safe-area-inset-bottom,0px)]',
            // Clears the corner camera; the plugin measures it.
            strip && '[&>:first-child]:mt-auto pb-[var(--vertical-tab-bar-bottom,24px)]',
            placement === 'leading' && 'left-0 w-[var(--app-shell-nav-leading)] border-r',
            placement === 'leading' && !strip && 'pl-[env(safe-area-inset-left,0px)]',
            placement === 'trailing' && 'right-0 w-[var(--app-shell-nav-trailing)] border-l',
            placement === 'trailing' && !strip && 'pr-[env(safe-area-inset-right,0px)]',
          )}
        >
          {tabs.map(renderItem)}
          {bottom && (
            <button type="button" onClick={() => setMoreOpen(true)} className={cn(ITEM_CLASS, 'text-muted-foreground')}>
              <Ellipsis aria-hidden="true" className="h-5 w-5" />
              <span>{moreLabel}</span>
            </button>
          )}
        </nav>
      )}
      <Sheet open={active && bottom && moreOpen} onOpenChange={setMoreOpen}>
        <SheetContent side="bottom" className="max-h-[80dvh] overflow-y-auto rounded-t-3xl sm:mx-auto sm:max-w-lg">
          <SheetHeader>
            <SheetTitle>{moreLabel}</SheetTitle>
          </SheetHeader>
          <div className="mt-4 grid grid-cols-4 gap-2">{overflow.map(renderItem)}</div>
        </SheetContent>
      </Sheet>
    </>
  );
}
