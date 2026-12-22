import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { BarChart3, Bug, ShieldAlert } from 'lucide-react';
import { Trans, useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import {
  Sheet,
  SheetContent,
  SheetFooter,
  SheetHeader,
} from '@/components/ui/sheet';
import {
  ACCEPTED_VERSION_STORAGE_KEY,
  ANALYTICS_CONSENT_STORAGE_KEY,
  CONSENT_REQUEST_EVENT,
  CONSENT_RESOLVED_EVENT,
  CONSENT_STORAGE_KEY,
  CRASH_REPORTS_CONSENT_STORAGE_KEY,
  NUTRITION_LOOKUP_CONSENT_STORAGE_KEY,
} from '@/lib/consent';
import { OPERATOR, isPolicyPublished } from '@/lib/operator';
import { PolicyReader, type PolicyKind } from './PolicyReader';

/** Stores an opt-in as 'true', or removes the key for "no". */
function writeOptIn(key: string, optedIn: boolean): void {
  if (optedIn) {
    localStorage.setItem(key, 'true');
  } else {
    localStorage.removeItem(key);
  }
}

/** True until this person has accepted the documents that are now published. */
function needsReacceptance(): boolean {
  return isPolicyPublished() && localStorage.getItem(ACCEPTED_VERSION_STORAGE_KEY) !== OPERATOR.effectiveDate;
}

export function ConsentModal() {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [policy, setPolicy] = useState<PolicyKind | null>(null);
  const origin = useRef<HTMLAnchorElement | null>(null);
  const returnToConsent = useCallback(() => setPolicy(null), []);
  const titles = {
    terms: t('consent.reader_terms', 'Terms of Service'),
    privacy: t('consent.reader_privacy', 'Privacy Policy'),
  };

  useLayoutEffect(() => {
    if (!policy && origin.current) {
      origin.current.focus();
      origin.current = null;
    }
  }, [policy]);

  function policyLink(kind: PolicyKind) {
    return (
      <a
        href={`/legal?tab=${kind}`}
        className="inline-flex min-h-11 items-center font-semibold text-foreground underline decoration-primary decoration-2 underline-offset-4"
        onClick={event => {
          if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
          event.preventDefault();
          origin.current = event.currentTarget;
          setPolicy(kind);
        }}
      >
        {titles[kind]}
      </a>
    );
  }

  // Every opt-in starts off. Nothing is pre-ticked for new users.
  const [crashReportsOptIn, setCrashReportsOptIn] = useState(false);
  const [analyticsOptIn, setAnalyticsOptIn] = useState(false);
  const [nutritionLookupOptIn, setNutritionLookupOptIn] = useState(false);

  useEffect(() => {
    const hasConsented = localStorage.getItem(CONSENT_STORAGE_KEY);

    if (!hasConsented || needsReacceptance()) {
      // Returning users keep the choices they made before.
      setCrashReportsOptIn(localStorage.getItem(CRASH_REPORTS_CONSENT_STORAGE_KEY) === 'true');
      setAnalyticsOptIn(localStorage.getItem(ANALYTICS_CONSENT_STORAGE_KEY) === 'true');
      setNutritionLookupOptIn(localStorage.getItem(NUTRITION_LOOKUP_CONSENT_STORAGE_KEY) === 'true');
      const timer = setTimeout(() => setOpen(true), 500);
      return () => clearTimeout(timer);
    }

    return undefined;
  }, []);

  useEffect(() => {
    const openConsentTray = () => {
      const hasStoredConsent = localStorage.getItem(CONSENT_STORAGE_KEY);
      if (hasStoredConsent) {
        setCrashReportsOptIn(localStorage.getItem(CRASH_REPORTS_CONSENT_STORAGE_KEY) === 'true');
        setAnalyticsOptIn(localStorage.getItem(ANALYTICS_CONSENT_STORAGE_KEY) === 'true');
        setNutritionLookupOptIn(localStorage.getItem(NUTRITION_LOOKUP_CONSENT_STORAGE_KEY) === 'true');
      }

      setOpen(true);
    };

    window.addEventListener(CONSENT_REQUEST_EVENT, openConsentTray);
    return () => window.removeEventListener(CONSENT_REQUEST_EVENT, openConsentTray);
  }, []);

  const handleAgree = () => {
    // Write every consent key first. CONSENT_RESOLVED_EVENT listeners (crash reporting,
    // analytics, food lookup, install prompt) read storage when the event fires, so it
    // goes last. Turning a toggle off stops that tool at once: Sentry.close(),
    // posthog.opt_out_capturing() and unmounting Vercel Analytics all run from it.
    localStorage.setItem(CONSENT_STORAGE_KEY, new Date().toISOString());
    if (isPolicyPublished()) localStorage.setItem(ACCEPTED_VERSION_STORAGE_KEY, OPERATOR.effectiveDate);
    writeOptIn(CRASH_REPORTS_CONSENT_STORAGE_KEY, crashReportsOptIn);
    writeOptIn(ANALYTICS_CONSENT_STORAGE_KEY, analyticsOptIn);
    writeOptIn(NUTRITION_LOOKUP_CONSENT_STORAGE_KEY, nutritionLookupOptIn);

    window.dispatchEvent(new Event(CONSENT_RESOLVED_EVENT));

    setOpen(false);
  };

  const handleOpenChange = (nextOpen: boolean) => {
    if (nextOpen) {
      setOpen(true);
      return;
    }

    if (localStorage.getItem(CONSENT_STORAGE_KEY) && !needsReacceptance()) {
      setOpen(false);
    }
  };

  const preventDismiss = (event: Event) => {
    event.preventDefault();
  };

  return (
    <Sheet
      open={open}
      onOpenChange={handleOpenChange}
    >
      <SheetContent
        side="bottom"
        showCloseButton={false}
        enableBlur
        title={policy ? titles[policy] : t('consent.welcome_title', 'Welcome to FitWizard')}
        description={policy ? t('consent.reader_jump', 'Jump to a section') : t('consent.welcome_description', 'Before we begin, confirm these basics.')}
        onEscapeKeyDown={event => {
          preventDismiss(event);
          returnToConsent();
        }}
        onInteractOutside={preventDismiss}
        onPointerDownOutside={preventDismiss}
        data-testid="consent-tray"
        data-surface="consent-tray"

        className={policy
          ? 'mx-auto h-[calc(100dvh-env(safe-area-inset-top,0px)-0.75rem)] max-w-[46rem] overflow-hidden rounded-t-[1.75rem] border bg-background p-0 pb-[calc(env(safe-area-inset-bottom,0px)+0.5rem)] sm:bottom-5 sm:h-[calc(100dvh-env(safe-area-inset-top,0px)-2.5rem)] sm:w-[calc(100%-2rem)] sm:rounded-[2rem]'
          : "mx-auto max-h-[calc(100dvh-env(safe-area-inset-top,0px)-1rem)] sm:max-h-[calc(100dvh-env(safe-area-inset-top,0px)-2.5rem)] overflow-y-auto overscroll-contain w-[calc(100%-1rem)] max-w-[46rem] gap-0 overflow-x-hidden rounded-[2rem] border border-primary/15 bg-[radial-gradient(circle_at_top,rgba(236,72,153,0.16),transparent_38%),linear-gradient(180deg,rgba(255,255,255,0.97)_0%,rgba(246,239,255,0.96)_42%,rgba(236,244,255,0.97)_100%)] px-0 pb-[calc(env(safe-area-inset-bottom,0px)+1rem)] pt-0 shadow-[0_-16px_48px_rgba(77,38,129,0.22)] motion-reduce:duration-0 dark:border-white/10 dark:bg-[radial-gradient(circle_at_top,rgba(236,72,153,0.18),transparent_36%),linear-gradient(180deg,rgba(28,14,46,0.98)_0%,rgba(16,11,34,0.98)_46%,rgba(10,12,29,0.98)_100%)] dark:shadow-[0_-24px_72px_rgba(4,0,20,0.58)] sm:bottom-5 sm:w-[min(calc(100%-2rem),46rem)] sm:rounded-[2.15rem]"}
      >
        {policy && <PolicyReader kind={policy} title={titles[policy]} onBack={returnToConsent} />}
        <div hidden={!!policy} className="pointer-events-none absolute inset-x-16 top-0 h-px bg-gradient-to-r from-transparent via-white/60 to-transparent dark:via-white/20" />
        <div hidden={!!policy} className="pointer-events-none absolute inset-x-10 top-0 h-24 rounded-full bg-primary/10 blur-3xl dark:bg-primary/20" />

        <div hidden={!!policy} className="relative px-5 pb-1 pt-5 sm:px-7 sm:pt-6">
          <SheetHeader className="space-y-0 text-left">
            <div className="flex items-start gap-4">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-[1.35rem] border border-primary/18 bg-white/70 shadow-[0_18px_44px_rgba(173,65,255,0.14)] backdrop-blur dark:border-white/10 dark:bg-white/8 dark:shadow-[0_18px_48px_rgba(130,48,255,0.2)]">
                <ShieldAlert className="h-6 w-6 text-primary" />
              </div>

              <div className="min-w-0 space-y-2 pt-1">
                <div className="inline-flex w-fit items-center gap-2 rounded-full border border-primary/16 bg-primary/8 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.24em] text-primary">
                  {t('consent.welcome_badge', 'Welcome Flow')}
                </div>
                <h2 className="text-left text-[1.75rem] font-black leading-[1.02] tracking-[-0.045em] text-foreground sm:text-[1.95rem]">
                  {t('consent.welcome_title', 'Welcome to FitWizard')}
                </h2>
                <p className="max-w-[34rem] text-left text-sm leading-6 text-muted-foreground sm:text-[0.95rem]">
                  {t('consent.welcome_description', 'Your workout planner is ready. Before we begin, confirm these basics.')}
                </p>
              </div>
            </div>
          </SheetHeader>

          <div className="mt-5 space-y-3">
            <section className="rounded-[1.6rem] border border-primary/12 bg-white/58 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.65)] backdrop-blur dark:border-white/8 dark:bg-white/[0.055] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] sm:p-5">
              <p className="text-sm font-semibold tracking-[-0.01em] text-foreground">
                {t('consent.agree_heading', 'Before we start, please agree:')}
              </p>
              <ul className="mt-3 space-y-2.5 text-sm leading-6 text-muted-foreground">
                <li className="flex items-start gap-3">
                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-primary/80" />
                  <span>{t('consent.age', 'I am 18 or older.')}</span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-primary/80" />
                  <span>{t('consent.risk', 'I exercise at my own risk.')}</span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-primary/80" />
                  <span>
                    <Trans i18nKey="consent.medical" defaults="I understand this is <strong>not medical advice</strong>." components={{ strong: <strong className="font-semibold text-foreground" /> }} />
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-primary/80" />
                  <span>{t('consent.consult', 'I will consult a doctor before starting new exercises.')}</span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-primary/80" />
                  <span>
                    <Trans i18nKey="consent.local" defaults="My data stays <strong>on this device</strong> unless I sign in to sync it." components={{ strong: <strong className="font-semibold text-foreground" /> }} />
                  </span>
                </li>
              </ul>
            </section>

            <section
              aria-label={t('consent.diagnostics_heading', 'Optional data sharing')}
              className="space-y-3 rounded-[1.45rem] border border-primary/12 bg-gradient-to-r from-primary/[0.08] via-fuchsia-500/[0.07] to-secondary/[0.08] p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.4)] backdrop-blur dark:border-white/8 dark:from-primary/10 dark:via-fuchsia-500/[0.09] dark:to-secondary/10 dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]"
            >
              <p className="text-xs leading-5 text-muted-foreground sm:text-[0.82rem]">
                {t(
                  'consent.diagnostics_intro',
                  'Both are off unless you turn them on. Neither one ever sends your workouts, weights, body measurements or meals.',
                )}
              </p>

              <div className="flex items-start gap-3">
                <Checkbox
                  id="crash-reports-consent"
                  checked={crashReportsOptIn}
                  onCheckedChange={(checked) => setCrashReportsOptIn(checked === true)}
                  aria-describedby="crash-reports-consent-description"
                  className="mt-1 h-5 w-5 rounded-md border-primary/50 bg-white/85 dark:bg-black/20"
                />
                <div className="min-w-0">
                  <Label
                    htmlFor="crash-reports-consent"
                    className="flex cursor-pointer items-center gap-2 text-sm font-semibold text-foreground"
                  >
                    <Bug className="h-4 w-4 text-primary" aria-hidden="true" />
                    {t('consent.crash_reports_label', 'Send crash reports')}
                  </Label>
                  <p
                    id="crash-reports-consent-description"
                    className="mt-1 text-xs leading-5 text-muted-foreground sm:text-[0.82rem]"
                  >
                    {t(
                      'consent.crash_reports_description',
                      'When the app hits an error, send the error details, app version, browser and device type to Sentry so we can fix it.',
                    )}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Checkbox
                  id="analytics-consent"
                  checked={analyticsOptIn}
                  onCheckedChange={(checked) => setAnalyticsOptIn(checked === true)}
                  aria-describedby="analytics-consent-description"
                  className="mt-1 h-5 w-5 rounded-md border-primary/50 bg-white/85 dark:bg-black/20"
                />
                <div className="min-w-0">
                  <Label
                    htmlFor="analytics-consent"
                    className="flex cursor-pointer items-center gap-2 text-sm font-semibold text-foreground"
                  >
                    <BarChart3 className="h-4 w-4 text-primary" aria-hidden="true" />
                    {t('consent.analytics_label', 'Share anonymous usage statistics')}
                  </Label>
                  <p
                    id="analytics-consent-description"
                    className="mt-1 text-xs leading-5 text-muted-foreground sm:text-[0.82rem]"
                  >
                    {t(
                      'consent.analytics_description',
                      'Send which screens you open and which features you use (for example, that a plan was made) to PostHog (EU) and Vercel Web Analytics, with no name or email.',
                    )}
                  </p>
                </div>
              </div>

              <p className="text-xs leading-5 text-muted-foreground sm:text-[0.82rem]">
                {t('consent.change_later', 'Change these at any time in Profile → Details → Privacy Settings.')}
              </p>
            </section>

            <section className="rounded-[1.45rem] border border-primary/12 bg-white/58 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.65)] backdrop-blur dark:border-white/8 dark:bg-white/[0.055] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]">
              <div className="flex items-start gap-3">
                <Checkbox
                  id="nutrition-lookup-consent"
                  checked={nutritionLookupOptIn}
                  onCheckedChange={(checked) => setNutritionLookupOptIn(checked === true)}
                  className="mt-1 h-5 w-5 rounded-md border-primary/50 bg-white/85 dark:bg-black/20"
                />
                <div className="min-w-0">
                  <Label
                    htmlFor="nutrition-lookup-consent"
                    className="flex cursor-pointer items-center gap-2 text-sm font-semibold text-foreground"
                  >
                    {t('consent.food_label', 'Third-party food search')}
                  </Label>
                  <p className="mt-1 text-xs leading-5 text-muted-foreground sm:text-[0.82rem]">
                    {t(
                      'consent.food_description',
                      'Allow Open Food Facts lookups when you search foods. Your search text or barcode and your IP address are sent to their servers to fetch results.',
                    )}
                  </p>
                </div>
              </div>
            </section>
          </div>

          <SheetFooter className="mt-5 flex-col gap-3 border-t border-white/10 pt-4 dark:border-white/6 sm:flex-col sm:space-x-0">
            <p className="text-center text-sm leading-6 text-foreground">
              {t('consent.reader_intro', 'By selecting “I Agree & Continue,” you accept the')}{' '}
              {policyLink('terms')}{' '}{t('consent.reader_and', 'and acknowledge the')}{' '}{policyLink('privacy')}.
            </p>

            <Button
              type="button"
              variant="gradient"
              size="xl"
              onClick={handleAgree}
              className="h-auto min-h-14 w-full whitespace-normal rounded-[1.4rem] text-base font-semibold shadow-[0_18px_42px_rgba(190,63,255,0.26)] sm:min-h-[3.6rem]"
            >
              {t('consent.reader_agree', 'I Agree & Continue')}
            </Button>
          </SheetFooter>
        </div>
      </SheetContent>
    </Sheet>
  );
}
