import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import type {
  MouseEvent as ReactMouseEvent,
  PointerEvent as ReactPointerEvent,
  TouchEvent as ReactTouchEvent,
} from 'react';
import { motion } from 'framer-motion';
import { Download, Smartphone, Users, AppWindow } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Switch } from '@/components/ui/switch';
import { Sheet, SheetContent, SheetTrigger } from '@/components/ui/sheet';
import { ThemeModePill } from '@/components/theme/ThemeModePill';
import { AnimatedMenuIcon } from '@/components/ui/animated-menu-icon';
import { BrandTicker } from '@/components/brand/BrandTicker';
import { useNavigationSurface } from '@/components/foldable/useNavigationSurface';
import { LiquidGlassRim, LiquidGlassSurface } from '@/components/ui/LiquidGlassSurface';
import { DrawerQuickLinks } from '@/components/header/DrawerQuickLinks';
import { getNativePlatform, isNativeApp } from '@/lib/platform';
import { isFeatureEnabled } from '@/lib/featureFlags';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useAuthStore } from '@/stores/authStore';
import { useOnboardingStore } from '@/stores/onboardingStore';
import { useTrainerStore } from '@/stores/trainerStore';
import { useThemeStore } from '@/stores/themeStore';
import { usePreferencesStore } from '@/hooks/useUserPreferences';
import { useMotionPreferences } from '@/hooks/use-motion-preferences';
import { useMotionTiltStatus } from '@/hooks/use-motion-tilt-status';
import { useScrolledPastTop } from '@/hooks/use-scrolled-past-top';
import { cn, debounce } from '@/lib/utils';
import { useInstallCoachStore } from '@/stores/installCoachStore';
import { canOpenWindows, openNewWindow } from '@/lib/desktop';
import {
  buildDrawerProfileViewModel,
  buildMobileNavItems,
  isMobileNavPathActive,
  type MobileNavItem,
} from '@/components/header/mobile-drawer-model';

const mobileNavVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.022,
      delayChildren: 0.11,
    },
  },
};

const mobileNavItemVariants = {
  hidden: { opacity: 0, x: -12 },
  visible: {
    opacity: 1,
    x: 0,
    transition: { duration: 0.2, ease: [0.32, 0.72, 0, 1] },
  },
};

const reducedMotionMobileNavVariants = {
  hidden: { opacity: 1 },
  visible: { opacity: 1, transition: { duration: 0 } },
};

const reducedMotionMobileNavItemVariants = {
  hidden: { opacity: 1, x: 0 },
  visible: { opacity: 1, x: 0, transition: { duration: 0 } },
};

const MotionButton = motion.create(Button);
const MOBILE_DRAWER_DRAG_SELECT_DELAY_MS = 280;
const MOBILE_DRAWER_SUPPRESS_CLICK_MS = 350;
const DESKTOP_NAV_QUERY = '(min-width: 80rem)'; // Matches xl:hidden on the menu trigger.

const mobileDrawerCloseButtonClassName = [
  'aetheric-drawer__close-button',
  'border-white/70',
  'bg-white/75',
  'text-foreground/70',
  'shadow-[0_10px_28px_rgba(72,46,118,0.18),inset_0_1px_0_rgba(255,255,255,0.84)]',
  'backdrop-blur-xl',
  'hover:bg-white/90',
  'hover:text-foreground',
  'dark:border-white/10',
  'dark:bg-white/10',
  'dark:text-white/80',
  'dark:shadow-[0_12px_30px_rgba(0,0,0,0.34),inset_0_1px_0_rgba(255,255,255,0.08)]',
  'dark:hover:bg-white/20',
  'dark:hover:text-white',
].join(' ');

export function Header() {
  const location = useLocation();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [isDragSelecting, setIsDragSelecting] = useState(false);
  const [dragPreviewPath, setDragPreviewPath] = useState<string | null>(null);
  const [dragOriginPath, setDragOriginPath] = useState<string | null>(null);
  const isWizardRoute = location.pathname.startsWith('/wizard');
  const isScrolledPastTop = useScrolledPastTop();
  // With a rail or pill on screen, the menu keeps only the account controls.
  const controlsOnly = useNavigationSurface() !== null;

  const user = useAuthStore((state) => state.user);
  const profile = useAuthStore((state) => state.profile);
  const onboardingUserData = useOnboardingStore((state) => state.userData);
  const isTrainerMode = useTrainerStore((state) => state.isTrainerMode);
  const setTrainerMode = useTrainerStore((state) => state.setTrainerMode);
  const mode = useThemeStore((state) => state.mode);
  const resolvedTheme = useThemeStore((state) => state.resolvedTheme);
  const setMode = useThemeStore((state) => state.setMode);
  const { shouldReduceMotion } = useMotionPreferences();
  const platform = getNativePlatform();
  const showDrawerImmediately = platform === 'android' || shouldReduceMotion;
  const motionTiltEnabled = usePreferencesStore((state) => state.settings.motionTilt !== false);
  const installCoachPlatform = useInstallCoachStore((state) => state.platform);
  const installCoachInstalled = useInstallCoachStore((state) => state.installed);
  const installCoachStandalone = useInstallCoachStore((state) => state.isStandalone);
  const installCoachOpen = useInstallCoachStore((state) => state.isOpen);
  const installCoachHydrated = useInstallCoachStore((state) => state.hasHydrated);
  const {
    status: motionTiltStatus,
    isRefreshing: isRefreshingMotionTiltStatus,
    isRequestingPermission: isRequestingMotionTiltPermission,
    requestPermission: requestMotionTiltPermission,
  } = useMotionTiltStatus();

  const navRef = useRef<HTMLElement>(null);
  const navItemRefs = useRef<Map<string, HTMLAnchorElement>>(new Map());
  const dragSelectTimerRef = useRef<number | null>(null);
  const dragSelectPointerIdRef = useRef<number | null>(null);
  const dragPreviewPathRef = useRef<string | null>(null);
  const dragSuppressNextClickRef = useRef(false);
  const [indicatorStyle, setIndicatorStyle] = useState({ left: 0, width: 0 });
  // Build-time flag; read on render so tests can stub the env per case.
  const coachFeatureEnabled = isFeatureEnabled('coach');
  const isTrainerAuthorized = !user || profile?.is_trainer === true;
  const isTrainerEnabled = coachFeatureEnabled && isTrainerAuthorized && isTrainerMode;
  const translate = useCallback(
    (key: string, fallback?: string) => (fallback === undefined ? t(key) : t(key, fallback)),
    [t],
  );
  const drawerUser = useMemo(
    () =>
      user
        ? {
            ...user,
            email: user.email ?? null,
          }
        : null,
    [user],
  );

  const navItems = useMemo(
    () => buildMobileNavItems({ isTrainerMode: isTrainerEnabled, t: translate }),
    [isTrainerEnabled, translate],
  );

  const drawerProfile = useMemo(
    () =>
      buildDrawerProfileViewModel({
        isTrainerMode: isTrainerEnabled,
        onboarding: onboardingUserData,
        profile,
        t: translate,
        user: drawerUser,
      }),
    [drawerUser, isTrainerEnabled, onboardingUserData, profile, translate],
  );

  const activeNavPath = useMemo(
    () => navItems.find((item) => isMobileNavPathActive(location.pathname, item.path))?.path ?? null,
    [location.pathname, navItems],
  );

  const primaryNavItems = useMemo(
    () => navItems.filter((item) => item.section === 'primary'),
    [navItems],
  );

  const trainerNavItems = useMemo(
    () => navItems.filter((item) => item.section === 'trainer'),
    [navItems],
  );

  const motionTiltStatusLabel = useMemo(() => {
    if (shouldReduceMotion) {
      return t('profile.motion_tilt_status_reduced', 'Reduced motion is on');
    }

    if (!motionTiltEnabled) {
      return t('profile.motion_tilt_status_off', 'Off');
    }

    if (motionTiltStatus.available && motionTiltStatus.permission === 'granted') {
      return t('profile.motion_tilt_status_active', 'Active');
    }

    if (motionTiltStatus.permission === 'prompt') {
      return t('profile.motion_tilt_status_prompt', 'Tap to enable motion tilt');
    }

    if (motionTiltStatus.permission === 'denied' && motionTiltStatus.available) {
      return t('profile.motion_tilt_status_denied', 'Access blocked');
    }

    return t('profile.motion_tilt_status_unavailable', 'Unavailable on this device');
  }, [
    motionTiltEnabled,
    motionTiltStatus.available,
    motionTiltStatus.permission,
    shouldReduceMotion,
    t,
  ]);

  const canRequestMotionTilt =
    motionTiltStatus.available &&
    (motionTiltStatus.permission === 'prompt' || motionTiltStatus.permission === 'denied');

  const showMotionTiltAction =
    motionTiltEnabled &&
    !shouldReduceMotion &&
    !isRefreshingMotionTiltStatus &&
    canRequestMotionTilt;

  const motionTiltActionLabel =
    motionTiltStatus.permission === 'denied'
      ? t('profile.motion_tilt_retry', 'Retry')
      : t('profile.motion_tilt_enable', 'Enable');

  const showInstallCoachEntry =
    installCoachHydrated &&
    installCoachPlatform !== 'unsupported' &&
    !installCoachInstalled &&
    !installCoachStandalone &&
    !installCoachOpen;

  const installCoachEntryLabel =
    installCoachPlatform === 'android-chrome'
      ? t('install_coach.drawer_cta_android', 'Install FitWizard')
      : t('install_coach.drawer_cta_ios', 'Add to Home Screen');

  const isActive = useCallback(
    (path: string) => isMobileNavPathActive(location.pathname, path),
    [location.pathname],
  );

  const setDragPreviewPathValue = useCallback((path: string | null) => {
    dragPreviewPathRef.current = path;
    setDragPreviewPath(path);
  }, []);

  const clearDragSelectTimer = useCallback(() => {
    if (dragSelectTimerRef.current === null) {
      return;
    }

    window.clearTimeout(dragSelectTimerRef.current);
    dragSelectTimerRef.current = null;
  }, []);

  const resetDragSelection = useCallback(() => {
    clearDragSelectTimer();
    dragSelectPointerIdRef.current = null;
    setIsDragSelecting(false);
    setDragPreviewPathValue(null);
    setDragOriginPath(null);
  }, [clearDragSelectTimer, setDragPreviewPathValue]);

  const getMobileNavPathFromPoint = useCallback((clientX: number, clientY: number) => {
    const target = document.elementFromPoint?.(clientX, clientY);

    if (!(target instanceof Element)) {
      return null;
    }

    return target.closest<HTMLElement>('[data-mobile-drawer-nav-path]')?.dataset.mobileDrawerNavPath ?? null;
  }, []);

  const handleMobileNavPointerDown = useCallback(
    (path: string, event: ReactPointerEvent<HTMLAnchorElement>) => {
      if (event.pointerType === 'mouse' && event.button !== 0) {
        return;
      }

      clearDragSelectTimer();
      dragSelectPointerIdRef.current = event.pointerId;
      dragPreviewPathRef.current = path;
      setDragOriginPath(path);
      dragSelectTimerRef.current = window.setTimeout(() => {
        dragSelectTimerRef.current = null;
        setIsDragSelecting(true);
        setDragPreviewPathValue(path);
      }, MOBILE_DRAWER_DRAG_SELECT_DELAY_MS);
    },
    [clearDragSelectTimer, setDragPreviewPathValue],
  );

  const handleMobileNavPointerMove = useCallback(
    (event: ReactPointerEvent<HTMLElement>) => {
      if (!isDragSelecting || dragSelectPointerIdRef.current !== event.pointerId) {
        return;
      }

      event.preventDefault();
      setDragPreviewPathValue(getMobileNavPathFromPoint(event.clientX, event.clientY));
    },
    [getMobileNavPathFromPoint, isDragSelecting, setDragPreviewPathValue],
  );

  const handleMobileNavPointerUp = useCallback(
    (event: ReactPointerEvent<HTMLElement>) => {
      if (dragSelectPointerIdRef.current !== event.pointerId) {
        return;
      }

      clearDragSelectTimer();

      if (!isDragSelecting) {
        dragSelectPointerIdRef.current = null;
        return;
      }

      event.preventDefault();
      dragSuppressNextClickRef.current = true;
      window.setTimeout(() => {
        dragSuppressNextClickRef.current = false;
      }, MOBILE_DRAWER_SUPPRESS_CLICK_MS);
      const targetPath = dragPreviewPathRef.current;
      resetDragSelection();

      if (!targetPath) {
        return;
      }

      navigate(targetPath);
      setMobileOpen(false);
    },
    [clearDragSelectTimer, isDragSelecting, navigate, resetDragSelection],
  );

  const handleMobileNavTouchMove = useCallback(
    (event: ReactTouchEvent<HTMLElement>) => {
      if (!isDragSelecting) {
        return;
      }

      const touch = event.touches[0];

      if (!touch) {
        return;
      }

      event.preventDefault();
      setDragPreviewPathValue(getMobileNavPathFromPoint(touch.clientX, touch.clientY));
    },
    [getMobileNavPathFromPoint, isDragSelecting, setDragPreviewPathValue],
  );

  const handleMobileNavTouchEnd = useCallback(
    (event: ReactTouchEvent<HTMLElement>) => {
      if (!isDragSelecting) {
        return;
      }

      event.preventDefault();
      dragSuppressNextClickRef.current = true;
      window.setTimeout(() => {
        dragSuppressNextClickRef.current = false;
      }, MOBILE_DRAWER_SUPPRESS_CLICK_MS);
      const targetPath = dragPreviewPathRef.current;
      resetDragSelection();

      if (!targetPath) {
        return;
      }

      navigate(targetPath);
      setMobileOpen(false);
    },
    [isDragSelecting, navigate, resetDragSelection],
  );

  const handleMobileNavPointerCancel = useCallback(() => {
    resetDragSelection();
  }, [resetDragSelection]);

  const handleMobileNavClick = useCallback(
    (event: ReactMouseEvent<HTMLAnchorElement>) => {
      if (!dragSuppressNextClickRef.current && !isDragSelecting) {
        setMobileOpen(false);
        return;
      }

      event.preventDefault();
      dragSuppressNextClickRef.current = false;
    },
    [isDragSelecting],
  );

  useEffect(() => {
    const updateIndicator = () => {
      if (!activeNavPath) {
        setIndicatorStyle({ left: 0, width: 0 });
        return;
      }

      const activeItem = navItemRefs.current.get(activeNavPath);
      const navElement = navRef.current;

      if (!activeItem || !navElement) {
        setIndicatorStyle({ left: 0, width: 0 });
        return;
      }

      const navRect = navElement.getBoundingClientRect();
      const itemRect = activeItem.getBoundingClientRect();

      setIndicatorStyle({
        left: itemRect.left - navRect.left,
        width: itemRect.width,
      });
    };

    const timeoutId = setTimeout(updateIndicator, 10);
    const handleResize = debounce(updateIndicator, 100);
    window.addEventListener('resize', handleResize);

    return () => {
      clearTimeout(timeoutId);
      window.removeEventListener('resize', handleResize);
    };
  }, [activeNavPath, controlsOnly]);

  useEffect(() => () => clearDragSelectTimer(), [clearDragSelectTimer]);

  useEffect(() => {
    // The account panel has no desktop twin to hand over to, so it stays open.
    if (!mobileOpen || controlsOnly || !window.matchMedia) return;
    const desktop = window.matchMedia(DESKTOP_NAV_QUERY);
    const dismissAtDesktopWidth = () => {
      if (desktop.matches) setMobileOpen(false);
    };
    dismissAtDesktopWidth();
    desktop.addEventListener('change', dismissAtDesktopWidth);
    return () => desktop.removeEventListener('change', dismissAtDesktopWidth);
  }, [mobileOpen, controlsOnly]);

  // Lets CSS pause the living background while the menu is open (see living-background.module.css).
  useEffect(() => {
    const root = document.documentElement;
    if (mobileOpen) root.setAttribute('data-menu-open', '');
    else root.removeAttribute('data-menu-open');
    return () => root.removeAttribute('data-menu-open');
  }, [mobileOpen]);

  useEffect(() => {
    if (!mobileOpen) {
      resetDragSelection();
    }
  }, [mobileOpen, resetDragSelection]);

  const handleMotionTiltRequest = () => {
    usePreferencesStore.getState().setMotionTiltActivatedThisSession(false);

    void requestMotionTiltPermission().then((status) => {
      if (status.permission === 'granted') {
        usePreferencesStore.getState().setMotionTiltActivatedThisSession(true);
      }
    });
  };

  const renderAvatar = (sizeClassName: string, fallbackClassName: string) => {
    if (drawerProfile.avatarUrl) {
      return (
        <img
          src={drawerProfile.avatarUrl}
          alt={`${drawerProfile.displayName} avatar`}
          className={cn(sizeClassName, 'h-full w-full object-cover')}
        />
      );
    }

    if (drawerProfile.avatarEmoji) {
      return <span className={fallbackClassName}>{drawerProfile.avatarEmoji}</span>;
    }

    return <span className={fallbackClassName}>{drawerProfile.initials}</span>;
  };

  const renderMobileNavItem = (item: MobileNavItem) => {
    const active = isActive(item.path);
    const isDragPreview = dragPreviewPath === item.path;
    const isDragOrigin = isDragSelecting && dragOriginPath === item.path && !active && !isDragPreview;
    const Icon = item.icon;

    return (
      <motion.div
        key={item.path}
        variants={shouldReduceMotion ? reducedMotionMobileNavItemVariants : mobileNavItemVariants}
        whileTap={shouldReduceMotion || isDragSelecting ? undefined : { scale: 0.99, x: -1 }}
        whileHover={shouldReduceMotion || isDragSelecting ? undefined : { x: 2 }}
        className="relative"
      >
        {active ? (
          <motion.div
            layoutId="mobile-nav-indicator"
            className="nav-indicator absolute left-0 top-1/2 z-10 h-11 w-1 -translate-y-1/2 rounded-full"
            transition={shouldReduceMotion ? { duration: 0 } : { type: 'spring', stiffness: 500, damping: 30 }}
          />
        ) : null}
        {isDragPreview && !active ? (
          <motion.div
            className="aetheric-drawer__drag-indicator absolute left-0 top-1/2 z-10 h-9 w-1 -translate-y-1/2 rounded-full"
            initial={shouldReduceMotion ? false : { opacity: 0, scaleY: 0.8 }}
            animate={{ opacity: 1, scaleY: 1 }}
            transition={shouldReduceMotion ? { duration: 0 } : { type: 'spring', stiffness: 520, damping: 34 }}
          />
        ) : null}
        <Link
          to={item.path}
          aria-current={active ? 'page' : undefined}
          className={cn(
            'aetheric-drawer__nav-link',
            active && 'is-active',
            isDragPreview && 'is-drag-preview',
            isDragOrigin && 'is-drag-origin',
          )}
          data-click-feedback-event="navigation"
          data-drag-origin={isDragOrigin ? 'true' : undefined}
          data-drag-preview={isDragPreview ? 'true' : undefined}
          data-mobile-drawer-nav-path={item.path}
          onClick={handleMobileNavClick}
          onPointerDown={(event) => handleMobileNavPointerDown(item.path, event)}
        >
          <span className={cn('aetheric-drawer__nav-icon', active && 'is-active')}>
            <Icon className="h-5 w-5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="aetheric-drawer__nav-label">{item.label}</span>
          </span>
        </Link>
      </motion.div>
    );
  };

  return (
    <header className="header-capsule-wrapper">
      {/* Notch-safe top-fade overlay strictly behind status bar */}
      <div className="fixed top-0 left-0 right-0 z-30 pointer-events-none h-[calc(env(safe-area-inset-top,0px)+1.5rem)] bg-gradient-to-b from-background via-background/70 to-transparent" />
      {/* Fades in on scroll so content dissolves around the capsule's edges instead of peeking past them */}
      <div aria-hidden="true" data-scrolled={isScrolledPastTop} className="header-capsule-scrim" />

      <LiquidGlassSurface
        variant="bar"
        data-scrolled={isScrolledPastTop}
        className="header-capsule-inner flex items-center justify-between px-4 relative z-40"
      >
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:absolute focus:top-[calc(env(safe-area-inset-top,0px)+0.5rem)] focus:left-4 z-[100] px-4 py-2 bg-background border border-primary text-primary rounded-md shadow-lg pointer-events-auto"
        >
          {t('a11y.skip_to_content', 'Skip to content')}
        </a>
        <Link
          to="/"
          className="flex items-center gap-3 touch-target group"
          data-click-feedback-event="brandHome"
        >
          <motion.div
            className="app-shell-header-square flex shrink-0 items-center justify-center overflow-visible"
            whileHover={{ scale: 1.1, rotate: 0 }}
            whileTap={{ scale: 0.95 }}
            transition={{ type: 'spring', stiffness: 400, damping: 15 }}
          >
            <img
              alt="FitWizard Logo"
              fetchPriority="high"
              width="64"
              height="64"
              className="h-full w-full object-contain scale-[1.22] origin-center"
              src="/brand/logo-header.webp"
            />
          </motion.div>
          {isWizardRoute && (
            <span className="hidden sm:inline text-xs font-semibold uppercase tracking-[0.32em] text-muted-foreground">
              {t('header.intake_mode', 'Guided setup')}
            </span>
          )}
        </Link>

        {isWizardRoute ? (
          <div className="flex items-center gap-2">
            <div className="hidden sm:flex">
              <ThemeModePill
                mode={mode}
                onChange={setMode}
                containerClassName="header-theme-toggle"
                buttonClassName="header-theme-button"
                testId="desktop-header-theme-toggle"
              />
            </div>
            <Link to="/plan" data-click-feedback-event="navigation">
              <Button variant="ghost" size="sm" className="touch-target px-3 text-sm text-muted-foreground hover:text-foreground">
                {t('header.leave_intake', 'Leave intake')}
              </Button>
            </Link>
          </div>
        ) : (
          <>
            <BrandTicker className="mx-2 sm:mx-4" paused={mobileOpen} />
            {!controlsOnly && (
            <nav
              ref={navRef}
              className="header-inline-nav hidden xl:flex items-center gap-1 relative"
              role="navigation"
              aria-label="Main navigation"
            >
              <motion.div
                className="absolute h-full bg-primary/10 rounded-md pointer-events-none"
                initial={false}
                animate={{
                  left: indicatorStyle.left,
                  width: indicatorStyle.width,
                  opacity: indicatorStyle.width > 0 ? 1 : 0,
                }}
                transition={{
                  type: 'spring',
                  stiffness: 350,
                  damping: 30,
                }}
              />

              {navItems.map((item) => {
                const active = isActive(item.path);

                return (
                  <Link
                    key={item.path}
                    to={item.path}
                    aria-current={active ? 'page' : undefined}
                    data-click-feedback-event="navigation"
                    ref={(element) => {
                      if (element) {
                        navItemRefs.current.set(item.path, element);
                      } else {
                        navItemRefs.current.delete(item.path);
                      }
                    }}
                    className="relative"
                  >
                    <Button
                      variant="ghost"
                      size="sm"
                      className={cn(
                        'relative z-10 touch-target transition-colors duration-200 text-sm xl:text-base xl:px-3 xl:py-2',
                        active ? 'text-primary font-medium' : 'text-muted-foreground hover:text-foreground',
                      )}
                    >
                      {item.label}
                    </Button>
                  </Link>
                );
              })}
            </nav>
            )}

            {!controlsOnly && (
            <div className="hidden xl:flex items-center gap-2 ml-4">
              <ThemeModePill
                mode={mode}
                onChange={setMode}
                containerClassName="header-theme-toggle"
                buttonClassName="header-theme-button"
                testId="desktop-header-theme-toggle"
              />

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon" className="touch-target" aria-label="Profile">
                    <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center ring-2 ring-primary/20 overflow-hidden">
                      {renderAvatar('h-full w-full', 'text-xs font-semibold text-primary')}
                    </div>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
                  {coachFeatureEnabled ? (
                    <div className="flex items-center justify-between px-2 py-2">
                      <span className="text-sm font-medium">{t('header.trainer_mode', 'Coach Mode')}</span>
                      <Switch
                        checked={isTrainerEnabled}
                        aria-label={t('header.trainer_mode', 'Coach Mode')}
                        disabled={!isTrainerAuthorized}
                        onCheckedChange={setTrainerMode}
                      />
                    </div>
                  ) : null}
                  <DropdownMenuItem asChild>
                    <Link
                      to="/profile"
                      className="cursor-pointer w-full"
                      data-click-feedback-event="navigation"
                    >
                      {t('profile.title', 'Settings & Profile')}
                    </Link>
                  </DropdownMenuItem>
                  {canOpenWindows() && (
                    <DropdownMenuItem onSelect={openNewWindow}>{t('nav.new_window')}</DropdownMenuItem>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
            )}

            <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
              <SheetTrigger asChild>
                <MotionButton
                  variant="ghost"
                  size="icon"
                  className={cn('touch-target transition-colors active:scale-100 hover:brightness-110', !controlsOnly && 'xl:hidden')}
                  data-click-feedback-event="navigation"
                  aria-label={
                    controlsOnly
                      ? t('header.account_menu', 'Account and settings')
                      : mobileOpen ? 'Close menu' : 'Open menu'
                  }
                  aria-expanded={mobileOpen}
                  whileTap={shouldReduceMotion ? undefined : { scale: 0.97 }}
                  whileHover={shouldReduceMotion ? undefined : { scale: 1.03 }}
                  transition={
                    shouldReduceMotion
                      ? { duration: 0 }
                      : { type: 'spring', stiffness: 420, damping: 32, mass: 0.85 }
                  }
                >
                  {controlsOnly ? (
                    <span className="flex h-8 w-8 items-center justify-center overflow-hidden rounded-full bg-primary/10 ring-2 ring-primary/20">
                      {renderAvatar('h-full w-full', 'text-xs font-semibold text-primary')}
                    </span>
                  ) : (
                    <AnimatedMenuIcon isOpen={mobileOpen} size={24} strokeWidth={2} />
                  )}
                </MotionButton>
              </SheetTrigger>
              <SheetContent
                side="right"
                className={
                  controlsOnly
                    ? 'aetheric-drawer aetheric-drawer--panel liquid-glass liquid-glass-panel w-[20rem] max-w-[92vw] h-auto flex flex-col overflow-hidden p-0 pb-3'
                    : 'aetheric-drawer aetheric-drawer--scooped w-[20rem] max-w-[92vw] h-[100svh] supports-[height:100dvh]:h-[100dvh] max-h-[100dvh] flex flex-col overflow-hidden overflow-x-hidden p-0 pb-[calc(env(safe-area-inset-bottom,0px)+0.75rem)]'
                }
                data-theme-mode={mode}
                data-resolved-theme={resolvedTheme}
                data-platform={platform}
                glassEffect
                enableGestures
                gestureMode="full-panel"
                motionPreset="mobileDrawer"
                showDragHandle={!controlsOnly}
                closeButtonClassName={mobileDrawerCloseButtonClassName}
                title={
                  controlsOnly
                    ? t('header.account_menu', 'Account and settings')
                    : t('header.mobile_drawer.title', 'FitWizard menu')
                }
                description={
                  controlsOnly
                    ? t('header.account_menu_description', 'Profile and quick controls')
                    : t('header.mobile_drawer.description', 'Navigation and quick controls')
                }
                onGestureClose={() => setMobileOpen(false)}
              >
            <div
              className={cn(
                'aetheric-drawer__inner flex min-h-0 flex-col px-4 pb-2',
                controlsOnly ? 'overflow-y-auto pt-4' : 'flex-1 pt-[calc(env(safe-area-inset-top,0px)+1rem)]',
              )}
            >
              <motion.section
                data-testid="mobile-drawer-profile"
                className="aetheric-drawer__profile shrink-0"
                initial={showDrawerImmediately ? false : { opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={shouldReduceMotion ? { duration: 0 } : { delay: 0.08, duration: 0.2, ease: [0.32, 0.72, 0, 1] }}
              >
                <div className="aetheric-drawer__profile-layout flex items-start gap-3.5">
                  <div className="aetheric-drawer__avatar-shell shrink-0">
                    <div className="aetheric-drawer__avatar-core">
                      {renderAvatar('h-full w-full', 'aetheric-drawer__avatar-fallback text-xl font-semibold')}
                    </div>
                  </div>
                  <div className="aetheric-drawer__profile-body min-w-0 flex-1">
                    <p className="aetheric-drawer__eyebrow">FitWizard</p>
                    <h2 className="aetheric-drawer__title">{drawerProfile.displayName}</h2>
                    <div
                      data-testid="mobile-drawer-profile-chips"
                      className="aetheric-drawer__chip-row"
                    >
                      <span className="aetheric-drawer__profile-chip aetheric-drawer__profile-chip--accent">
                        <span className="aetheric-drawer__badge">{drawerProfile.modeChipLabel}</span>
                      </span>
                    </div>
                    <p className="aetheric-drawer__subtitle">{drawerProfile.subtitle}</p>
                  </div>
                </div>
              </motion.section>

              {!controlsOnly && (
              <ScrollArea
                data-testid="mobile-drawer-scroll-area"
                className="aetheric-drawer__scroll-area mt-1.5 flex-1 min-h-0 overflow-hidden"
                type="scroll"
                scrollHideDelay={3000}
              >
                <motion.nav
                  data-testid="mobile-drawer-nav"
                  className={cn(
                    'aetheric-drawer__nav-region flex min-h-full flex-col overflow-x-hidden overscroll-contain pr-1.5',
                    isDragSelecting && 'is-drag-selecting',
                  )}
                  role="navigation"
                  aria-label="Mobile navigation"
                  onPointerMove={handleMobileNavPointerMove}
                  onPointerUp={handleMobileNavPointerUp}
                  onPointerCancel={handleMobileNavPointerCancel}
                  onTouchMove={handleMobileNavTouchMove}
                  onTouchEnd={handleMobileNavTouchEnd}
                  onTouchCancel={handleMobileNavPointerCancel}
                  initial={showDrawerImmediately ? false : 'hidden'}
                  animate="visible"
                  variants={shouldReduceMotion ? reducedMotionMobileNavVariants : mobileNavVariants}
                >
                  <div className="aetheric-drawer__nav-grid space-y-1.5 pb-3">
                    {primaryNavItems.map(renderMobileNavItem)}

                    {trainerNavItems.length > 0 ? (
                      <motion.section className="pt-3" variants={shouldReduceMotion ? reducedMotionMobileNavItemVariants : mobileNavItemVariants}>
                        <div className="aetheric-drawer__section-label">
                          <span className="aetheric-drawer__section-line" />
                          <span>{t('header.mobile_drawer.trainer_section', 'Coach Tools')}</span>
                        </div>
                        <div className="aetheric-drawer__nav-grid mt-2.5 space-y-1.5">
                          {trainerNavItems.map(renderMobileNavItem)}
                        </div>
                      </motion.section>
                    ) : null}
                  </div>
                </motion.nav>
              </ScrollArea>
              )}

              <motion.div
                data-testid="mobile-drawer-footer"
                className={cn('aetheric-drawer__footer shrink-0', !controlsOnly && 'sticky bottom-0 mt-auto')}
                initial={showDrawerImmediately ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={shouldReduceMotion ? { duration: 0 } : { delay: 0.12, duration: 0.2, ease: [0.32, 0.72, 0, 1] }}
              >
                <div className="aetheric-drawer__utility-card" data-testid="mobile-drawer-utility-card">
                  <div className="aetheric-drawer__utility-top-row" data-testid="mobile-drawer-utility-top-row">
                    <div className="aetheric-drawer__utility-copy space-y-0.5">
                      <p className="aetheric-drawer__eyebrow aetheric-drawer__footer-brand text-xs">
                        {t('header.mobile_drawer.footer_brand', 'FitWizard')}
                      </p>
                      <p className="aetheric-drawer__eyebrow aetheric-drawer__eyebrow--body text-xs">
                        {t('header.mobile_drawer.footer_caption', 'Quick Controls')}
                      </p>
                    </div>
                    <div className="aetheric-drawer__utility-actions" data-testid="mobile-drawer-utility-actions">
                      <ThemeModePill
                        mode={mode}
                        onChange={setMode}
                        containerClassName="aetheric-drawer__theme-toggle"
                        buttonClassName="aetheric-drawer__theme-button"
                        testId="mobile-drawer-theme-toggle"
                      />
                      {coachFeatureEnabled ? (
                        <div
                          className="aetheric-drawer__trainer-switch-cluster"
                          data-testid="mobile-drawer-trainer-cluster"
                        >
                          <Label className="aetheric-drawer__trainer-switch-label">
                            {t('header.mobile_drawer.trainer_toggle_label', 'Coach Mode')}
                          </Label>
                          <Switch
                            className="aetheric-drawer__trainer-switch"
                            checked={isTrainerEnabled}
                            aria-label={t('header.mobile_drawer.trainer_toggle_label', 'Coach Mode')}
                            disabled={!isTrainerAuthorized}
                            onCheckedChange={setTrainerMode}
                          />
                        </div>
                      ) : null}
                    </div>
                  </div>

                  <div className="aetheric-drawer__status-card">
                    <div className="flex items-start gap-3">
                      <span className="aetheric-drawer__status-icon">
                        <Smartphone className="h-4 w-4" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="aetheric-drawer__status-title">
                          {t('profile.motion_tilt', 'Motion Tilt')}
                        </p>
                        <p className="aetheric-drawer__status-copy">{motionTiltStatusLabel}</p>
                      </div>
                    </div>

                    {showMotionTiltAction ? (
                      <Button
                        variant="outline"
                        size="sm"
                        aria-label={`${motionTiltActionLabel} motion tilt`}
                        className="aetheric-drawer__motion-button"
                        disabled={isRequestingMotionTiltPermission}
                        onClick={handleMotionTiltRequest}
                      >
                        {isRequestingMotionTiltPermission
                          ? t('profile.motion_tilt_enabling', 'Enabling...')
                          : motionTiltActionLabel}
                      </Button>
                    ) : null}
                  </div>

                  {showInstallCoachEntry ? (
                    <Button
                      type="button"
                      variant="outline"
                      className="aetheric-drawer__motion-button border-primary/25 bg-primary/10 text-foreground hover:bg-primary/15"
                      onClick={() => {
                        useInstallCoachStore.getState().openCoach();
                        setMobileOpen(false);
                      }}
                    >
                      <Download className="h-4 w-4" />
                      {installCoachEntryLabel}
                    </Button>
                  ) : null}

                  <Button asChild variant="gradient" className="aetheric-drawer__profile-cta">
                    <Link
                      to="/profile"
                      data-click-feedback-event="navigation"
                      onClick={() => setMobileOpen(false)}
                    >
                      <Users className="h-4 w-4" />
                      {t('profile.title', 'Settings & Profile')}
                    </Link>
                  </Button>

                  {canOpenWindows() && (
                    <Button
                      type="button"
                      variant="outline"
                      className="border-primary/25 bg-primary/10 text-foreground hover:bg-primary/15"
                      onClick={() => {
                        openNewWindow();
                        setMobileOpen(false);
                      }}
                    >
                      <AppWindow className="h-4 w-4" />
                      {t('nav.new_window')}
                    </Button>
                  )}

                  {/* Native only: the web footer already carries these links. */}
                  {isNativeApp() && <DrawerQuickLinks onNavigate={() => setMobileOpen(false)} />}
                </div>
              </motion.div>
            </div>
            <LiquidGlassRim />
              </SheetContent>
            </Sheet>
          </>
        )}
      </LiquidGlassSurface>
    </header>
  );
}
