import { AnimatePresence, MotionConfig } from "framer-motion";
import { Suspense, lazy, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Analytics as VercelAnalytics } from "@vercel/analytics/react";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Routes, Route, useLocation, useNavigate } from "react-router-dom";
import { Header } from "@/components/Header";
import { AdaptiveNavigationShell } from '@/components/foldable/AdaptiveNavigationShell';
import { EdgeSwipeBack } from "@/components/navigation/EdgeSwipeBack";
import { useAndroidBackButton } from "@/hooks/useAndroidBackButton";
import { useAppLinks } from "@/hooks/useAppLinks";
import { useResumeScreen } from "@/hooks/useResumeScreen";
import { isSecondWindow } from "@/lib/desktop";
import { useStatusBarTheme } from "@/hooks/useStatusBarTheme";
import { useReminderSync } from "@/hooks/useReminderSync";
import { useThemeStore } from "@/stores/themeStore";
import { PageTransition } from "@/components/ui/page-transition";
import { ErrorBoundary, type ErrorFallbackProps } from "@/components/ErrorBoundary";
import { RouteErrorFallback } from "@/components/RouteErrorFallback";
import { OnboardingGuard } from "./components/OnboardingGuard";
import { useAuthStore } from "./stores/authStore";
import { useTrainerStore } from "./stores/trainerStore";
import { CommandPalette } from "@/components/CommandPalette";
import { KeyboardShortcuts } from "@/components/KeyboardShortcuts";
import { OpenedBackup } from "@/components/OpenedBackup";
import { PictureInPicture } from "@/components/PictureInPicture";
import { OfflineBanner } from "@/components/ui/offline-banner";
import { useGlobalClickFeedback } from "@/hooks/useGlobalClickFeedback";
import { Footer } from "@/components/Footer";
import { ConsentModal } from "@/components/legal/ConsentModal";
import { HealthConsentDialog } from '@/components/legal/HealthConsentDialog';
import { healthSyncConsent } from '@/lib/healthConsent';
import { InstallCoachHost } from "@/components/install/InstallCoachHost";
import { BrandLoadingScreen } from "@/components/brand/BrandLoadingScreen";
import { cn } from "@/lib/utils";
import { getNativePlatform, isNativeApp } from "@/lib/platform";
import { AuthModal } from "@/components/auth/AuthModal";
import { useAnalyticsConsent } from "@/lib/analytics/useAnalyticsConsent";
import { maskVercelAnalyticsEvent } from "@/lib/analytics/vercelAnalytics";
import { usePageViews } from "@/lib/analytics/usePageViews";
import { useScrollActivity } from "@/hooks/use-scroll-activity";
import { NavigationDirectionProvider } from "@/contexts/navigation-direction-context";
import { isFeatureEnabled } from "@/lib/featureFlags";
import { isSupabaseConfigured } from "@/lib/supabase";

const AndroidUpdatePrompt = lazy(() => import("./components/install/AndroidUpdatePrompt"));
const Index = lazy(() => import("./pages/Index"));
const WizardPage = lazy(() => import("./pages/Wizard"));
const PlanPage = lazy(() => import("./pages/Plan"));
const NotFound = lazy(() => import("./pages/NotFound"));
const ClientsPage = lazy(() => import("./pages/Clients"));
const ClientDetailsPage = lazy(() => import("./pages/ClientDetails"));
// Dev-only integration test page. Vite replaces import.meta.env.DEV with `false`
// in production builds, so this chunk is dropped from the bundle entirely.
const MCLIntegrationTest = import.meta.env.DEV
  ? lazy(() => import("./pages/MCLIntegrationTest"))
  : null;
const OnboardingPage = lazy(() => import("./pages/Onboarding"));
const NutritionPage = lazy(() => import("./pages/Nutrition"));
const HistoryPage = lazy(() => import("./pages/History"));
const CirclesPage = lazy(() => import("./pages/Circles"));
const UserGuide = lazy(() => import("./pages/UserGuide"));
const LegalPage = lazy(() => import("./pages/Legal"));
const ExerciseCreditsPage = lazy(() => import("./pages/ExerciseCredits"));
const Exercise3DBrowsePage = lazy(() => import("./pages/Exercise3DBrowse"));
const AboutPage = lazy(() => import("./pages/About"));
const TemplateLibrary = lazy(() => import("./pages/TemplateLibrary"));
const Revenue = lazy(() => import("./pages/Revenue"));
const Analytics = lazy(() => import("./pages/Analytics"));
const ProfilePage = lazy(() =>
  import("./pages/Profile").then((module) => ({
    default: module.Profile,
  }))
);

const LivingBackground = lazy(() =>
  import("@/components/ui/living-background").then((module) => ({
    default: module.LivingBackground,
  }))
);

const ExerciseLibraryPage = lazy(() =>
  import("./features/exercise-library").then((module) => ({
    default: module.ExerciseLibraryPage,
  }))
);

const WorkoutLogger = lazy(() =>
  import("./components/logging/WorkoutLogger").then((module) => ({
    default: module.WorkoutLogger,
  }))
);
// Coach and circle routes only exist while their feature flag is on (both default off),
// so their guards are lazy too: they stay out of the startup bundle for the v1 release.
const RequireAuth = lazy(() =>
  import("@/components/RequireAuth").then((module) => ({
    default: module.RequireAuth,
  }))
);
const TrainerGuard = lazy(() =>
  import("./components/TrainerGuard").then((module) => ({
    default: module.TrainerGuard,
  }))
);
const CircleLayout = lazy(() =>
  import("./components/circles/CircleLayout").then((module) => ({
    default: module.CircleLayout,
  }))
);
const JoinCircleHandler = lazy(() =>
  import("./components/circles/JoinCircleHandler").then((module) => ({
    default: module.JoinCircleHandler,
  }))
);
const CircleFeedTab = lazy(() =>
  import("./components/circles/tabs").then((module) => ({
    default: module.CircleFeedTab,
  }))
);
const CircleLeaderboardTab = lazy(() =>
  import("./components/circles/tabs").then((module) => ({
    default: module.CircleLeaderboardTab,
  }))
);
const CircleChallengesTab = lazy(() =>
  import("./components/circles/tabs").then((module) => ({
    default: module.CircleChallengesTab,
  }))
);
const CircleMembersTab = lazy(() =>
  import("./components/circles/tabs").then((module) => ({
    default: module.CircleMembersTab,
  }))
);
const CircleSettingsTab = lazy(() =>
  import("./components/circles/tabs").then((module) => ({
    default: module.CircleSettingsTab,
  }))
);
const CircleDashboardTab = lazy(() =>
  import("./components/circles/tabs").then((module) => ({
    default: module.CircleDashboardTab,
  }))
);

const queryClient = new QueryClient();

// Theme sync wrapper
function ThemeProvider({ children }: { children: React.ReactNode }) {
  const resolvedTheme = useThemeStore((state) => state.resolvedTheme);
  const syncSystemTheme = useThemeStore((state) => state.syncSystemTheme);

  useLayoutEffect(() => {
    document.documentElement.classList.toggle('dark', resolvedTheme === 'dark');
  }, [resolvedTheme]);

  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    syncSystemTheme(mediaQuery.matches);

    const handleChange = (event: MediaQueryListEvent) => {
      syncSystemTheme(event.matches);
    };

    mediaQuery.addEventListener('change', handleChange);

    return () => {
      mediaQuery.removeEventListener('change', handleChange);
    };
  }, [syncSystemTheme]);

  return <>{children}</>;
}

// Auth initialization wrapper
function AuthProvider({ children }: { children: React.ReactNode }) {
  const initialize = useAuthStore((state) => state.initialize);
  const user = useAuthStore((state) => state.user);
  const profile = useAuthStore((state) => state.profile);
  const isTrainerMode = useTrainerStore((state) => state.isTrainerMode);
  const setTrainerMode = useTrainerStore((state) => state.setTrainerMode);
  const clearTrainerSession = useTrainerStore((state) => state.clearTrainerSession);
  const previousUserIdRef = useRef<string | null>(null);

  useEffect(() => {
    initialize();
  }, [initialize]);

  useEffect(() => {
    const userId = user?.id ?? null;
    const previousUserId = previousUserIdRef.current;
    const didClearAuthenticatedSession = previousUserId !== null && userId === null;
    const didSwitchAuthenticatedSession =
      previousUserId !== null && userId !== null && previousUserId !== userId;

    if (didClearAuthenticatedSession || didSwitchAuthenticatedSession) {
      clearTrainerSession();
      previousUserIdRef.current = userId;
      return;
    }

    if (!isTrainerMode) {
      previousUserIdRef.current = userId;
      return;
    }

    if (user && profile?.is_trainer !== true) {
      setTrainerMode(false);
    }

    previousUserIdRef.current = userId;
  }, [clearTrainerSession, isTrainerMode, profile?.is_trainer, setTrainerMode, user]);

  return <>{children}</>;
}

const renderRouteFallback = (props: ErrorFallbackProps) => <RouteErrorFallback {...props} />;

function AnimatedRoutes() {
  const location = useLocation();
  // Feature flags are build-time values. They are read on render (a cheap env lookup)
  // rather than at module load so tests can stub them per case with vi.stubEnv.
  // When a flag is off its routes are not registered, so the "*" route shows NotFound.
  const coachEnabled = isFeatureEnabled("coach");
  const circlesEnabled = isFeatureEnabled("circles");

  // Onboarding keeps the shared shell but manages its own page content layout.
  if (location.pathname === '/onboarding') {
    return (
      <NavigationDirectionProvider>
        <AnimatePresence mode="wait" initial={false}>
          <PageTransition key={location.pathname}>
            <ErrorBoundary key={location.pathname} renderFallback={renderRouteFallback}>
              <Suspense fallback={<BrandLoadingScreen />}>
                <Routes location={location}>
                  <Route path="/onboarding" element={<OnboardingPage />} />
                </Routes>
              </Suspense>
            </ErrorBoundary>
          </PageTransition>
        </AnimatePresence>
      </NavigationDirectionProvider>
    );
  }

  return (
    <NavigationDirectionProvider>
      <OnboardingGuard>
        <AnimatePresence mode="wait" initial={false}>
          <PageTransition key={location.pathname}>
            {/* Per-route boundary: a crash in one page leaves the header and shell working.
                Keyed by pathname so navigating away clears the error. */}
            <ErrorBoundary key={location.pathname} renderFallback={renderRouteFallback}>
              <Suspense fallback={<BrandLoadingScreen />}>
                <Routes location={location}>
                  <Route path="/" element={<Index />} />
                  <Route path="/wizard" element={<WizardPage />} />

                  <Route path="/plan" element={<PlanPage />} />
                  <Route path="/workout/:planId/:dayIndex" element={<WorkoutLogger />} />
                  <Route path="/nutrition" element={<NutritionPage />} />
                  <Route path="/history" element={<HistoryPage />} />
                  <Route path="/analytics" element={<Analytics />} />
                  <Route path="/profile" element={<ProfilePage />} />
                  <Route path="/exercises" element={<ExerciseLibraryPage />} />
                  <Route path="/exercises/3d" element={<Exercise3DBrowsePage />} />
  
                  {/* Auth-backed trainer routes (coach feature flag) */}
                  {coachEnabled && (
                    <>
                      <Route path="/clients">
                        <Route index element={
                          <RequireAuth>
                            <TrainerGuard>
                              <ClientsPage />
                            </TrainerGuard>
                          </RequireAuth>
                        } />
                        <Route path=":clientId" element={
                          <RequireAuth>
                            <TrainerGuard>
                              <ClientDetailsPage />
                            </TrainerGuard>
                          </RequireAuth>
                        } />
                      </Route>
                      <Route path="/templates" element={
                        <RequireAuth>
                          <TrainerGuard>
                            <TemplateLibrary />
                          </TrainerGuard>
                        </RequireAuth>
                      } />
                      <Route path="/revenue" element={
                        <RequireAuth>
                          <TrainerGuard>
                            <Revenue />
                          </TrainerGuard>
                        </RequireAuth>
                      } />
                    </>
                  )}
  
                  {/* Demo landing + auth-backed circle membership routes (circles feature flag) */}
                  {circlesEnabled && (
                    <Route path="/circles">
                      <Route index element={<CirclesPage />} />
  
                      <Route path="join/:inviteCode" element={
                        <JoinCircleHandler />
                      } />
  
                      <Route path=":circleId" element={
                        <RequireAuth>
                          <CircleLayout />
                        </RequireAuth>
                      }>
                        <Route index element={<CircleDashboardTab />} />
                        <Route path="feed" element={<CircleFeedTab />} />
                        <Route path="leaderboard" element={<CircleLeaderboardTab />} />
                        <Route path="challenges" element={<CircleChallengesTab />} />
                        <Route path="members" element={<CircleMembersTab />} />
                        <Route path="settings" element={<CircleSettingsTab />} />
                      </Route>
                    </Route>
                  )}
  
                  {MCLIntegrationTest && (
                    <Route path="/mcl" element={<MCLIntegrationTest />} />
                  )}
  
                  <Route path="/legal" element={<LegalPage />} />
                  <Route path="/legal/credits" element={<ExerciseCreditsPage />} />
                  <Route path="/guide" element={<UserGuide />} />
                  <Route path="/about" element={<AboutPage />} />
                  <Route path="*" element={<NotFound />} />
                </Routes>
              </Suspense>
            </ErrorBoundary>
          </PageTransition>
        </AnimatePresence>
      </OnboardingGuard>
    </NavigationDirectionProvider>
  );
}

const App = () => {
  // Network status handled by OfflineBanner component
  useGlobalClickFeedback();
  useScrollActivity();
  useAndroidBackButton();
  useResumeScreen();
  // After it, so a tapped link wins over the screen left open.
  useAppLinks();
  useStatusBarTheme();
  useReminderSync();
  const nativeApp = isNativeApp();
  const isAndroid = nativeApp && getNativePlatform() === 'android';
  usePageViews();
  // Usage statistics consent (fitwizard_analytics_consent) covers PostHog and Vercel Web Analytics.
  const hasAnalyticsConsent = useAnalyticsConsent();
  const [shouldRenderLivingBackground, setShouldRenderLivingBackground] = useState(false);

  // Handle post-login redirects for invites
  const { user, isLoading } = useAuthStore();
  const navigate = useNavigate();

  useEffect(() => {
    if (typeof window === 'undefined') {
      return;
    }

    const frame = window.requestAnimationFrame(() => {
      setShouldRenderLivingBackground(true);
    });

    return () => window.cancelAnimationFrame(frame);
  }, []);

  const circlesEnabled = isFeatureEnabled("circles");

  useEffect(() => {
    // Invite links only exist while Circles is on; leave any stored code untouched otherwise.
    if (!circlesEnabled) {
      return;
    }

    if (!isLoading && user) {
      const pendingInvite = sessionStorage.getItem('pendingInviteCode');
      if (pendingInvite) {
        sessionStorage.removeItem('pendingInviteCode');
        navigate(`/circles/join/${pendingInvite}`);
      }
    }
  }, [circlesEnabled, user, isLoading, navigate]);

  // Track local changes from app start, signed in or not, so edits made while
  // signed out are still sent after the next sign-in (review finding on #66).
  // Only the network sync below waits for a signed-in user.
  useEffect(() => {
    if (!isSupabaseConfigured()) {
      return;
    }
    // The second Android window leaves tracking and sync to the first, which sees its changes.
    void isSecondWindow()
      .then(async (second) => {
        if (second) return;
        const { startSyncCollections } = await import('@/lib/sync/collections');
        await startSyncCollections();
      })
      .catch((error) => console.error('[FitWizard] Could not start change tracking.', error));
  }, []);

  // Cloud sync for training data (Lane E Day 6): runs on sign-in, coming back
  // online, returning to the app, and 2 s after a change. Loaded lazily so the
  // sync engine and collections stay out of the startup bundle.
  // Health data uploads only after explicit consent (HealthConsentDialog).
  const signedInUserId = !isLoading && user && healthSyncConsent(user) ? user.id : null;
  useEffect(() => {
    if (!signedInUserId || !isSupabaseConfigured()) {
      return;
    }
    let cancelled = false;
    let stopSync: (() => void) | null = null;
    void isSecondWindow()
      .then(async (second) => {
        if (second) return;
        const { startSync } = await import('@/lib/sync/triggers');
        if (!cancelled) stopSync = startSync(signedInUserId);
      })
      .catch((error) => console.error('[FitWizard] Could not start sync.', error));
    return () => {
      cancelled = true;
      stopSync?.();
    };
  }, [signedInUserId]);

  return (
    // reducedMotion="user": every Framer Motion animation honours the OS "reduce motion" setting (roadmap 3.4).
    <MotionConfig reducedMotion="user">
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <ThemeProvider>
            <AuthProvider>
              <Toaster />
              <Sonner />
              <OfflineBanner />
              <AuthModal />
              <CommandPalette />
              <KeyboardShortcuts />
              <OpenedBackup />
              <PictureInPicture />
              <div
                data-testid="app-shell"
                className={cn(
                  "theme-transition-shell min-h-dvh flex flex-col transition-colors duration-300 relative app-shell-main-offset app-shell-nav-insets",
                  nativeApp ? "app-shell-native" : "app-shell-web",
                )}
              >
                <Suspense fallback={null}>
                  {shouldRenderLivingBackground && <LivingBackground />}
                </Suspense>
                <Header />
                <EdgeSwipeBack />
                <ConsentModal />
                <HealthConsentDialog />
                <InstallCoachHost />
                {import.meta.env.VITE_ANDROID_PREVIEW_UPDATES === 'true' && isAndroid && (
                  <Suspense fallback={null}>
                    <AndroidUpdatePrompt />
                  </Suspense>
                )}
                <AdaptiveNavigationShell>
                  <div id="main-content" className="flex-1 overflow-x-clip">
                    <AnimatedRoutes />
                  </div>
                </AdaptiveNavigationShell>
                {!nativeApp && <Footer />}
              </div>
              {/* Web only (DEBT-127): Vercel Analytics has no place inside the native apps. */}
              {!nativeApp && hasAnalyticsConsent && <VercelAnalytics beforeSend={maskVercelAnalyticsEvent} />}
            </AuthProvider>
          </ThemeProvider>
        </TooltipProvider>
      </QueryClientProvider>
    </ErrorBoundary>
    </MotionConfig>
  );
};

export default App;
