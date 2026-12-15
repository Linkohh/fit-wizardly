/**
 * Crash reporting (contract #8, roadmap 3.1).
 *
 * Sentry is opt-in and lazy:
 * - Nothing happens unless VITE_SENTRY_DSN is set AND the user turned on "Send crash
 *   reports" (`fitwizard_crash_reports_consent` in src/lib/consent.ts, separate from
 *   analytics since Lane C Day 5).
 * - The SDK is loaded with a dynamic import, so it never sits in the startup bundle.
 * - Turning the toggle off calls Sentry.close() straight away, without a reload.
 *
 * captureError() is always safe to call. Before Sentry is ready (or when it never
 * starts) it falls back to console.error.
 */
import { hasCrashReportsConsent, onConsentChange } from '@/lib/consent';

type SentryModule = typeof import('@sentry/browser');
type SentryEvent = Parameters<NonNullable<Parameters<SentryModule['init']>[0]>['beforeSend'] & object>[0];
type SentryBreadcrumb = Parameters<
  NonNullable<NonNullable<Parameters<SentryModule['init']>[0]>['beforeBreadcrumb']>
>[0];

let sentryCapture: SentryModule['captureException'] | null = null;
let sentryClose: SentryModule['close'] | null = null;
let loading: Promise<void> | null = null;
let listening = false;

/**
 * `extra` keys that may carry health or body data. Matching keys are dropped
 * before an event leaves the device.
 */
const HEALTH_KEY_PATTERN =
  /weight|kg|lbs|bodyfat|body_fat|measure|waist|chest|hips?\b|bicep|thigh|neck|height|bmi|calorie|kcal|macro|protein|carb|fat|food|meal|nutrition|diet|heart|pulse|sleep|injur|pain|medical|health/i;

/** The `sendDefaultPii: false` equivalent for SDK v11, made strict. */
export const NO_PII_DATA_COLLECTION = {
  userInfo: false,
  cookies: false,
  httpHeaders: false,
  httpBodies: [],
  urlQueryParams: false,
  stackFrameVariables: false,
} as const satisfies NonNullable<NonNullable<Parameters<SentryModule['init']>[0]>['dataCollection']>;

function readDsn(): string {
  const value = import.meta.env.VITE_SENTRY_DSN;
  return typeof value === 'string' ? value.trim() : '';
}

/** Preview APKs share one version number, so the CI build number tells their reports apart. */
function releaseName(): string {
  const build: unknown = import.meta.env.VITE_ANDROID_PREVIEW_BUILD;
  return typeof build === 'string' && build ? `${__APP_VERSION__}-preview.${build}` : __APP_VERSION__;
}

/** Removes `?query` and `#hash` from a URL-like string. */
export function stripQueryString(url: string): string {
  const cut = url.search(/[?#]/);
  return cut === -1 ? url : url.slice(0, cut);
}

/** Returns a copy of `extra` without keys that look like health data. */
export function scrubExtra(extra: Record<string, unknown> | undefined): Record<string, unknown> | undefined {
  if (!extra) {
    return extra;
  }

  return Object.fromEntries(Object.entries(extra).filter(([key]) => !HEALTH_KEY_PATTERN.test(key)));
}

/**
 * Sentry `beforeSend`: drops the event if consent was withdrawn, otherwise strips
 * query strings and health-looking extras.
 */
export function scrubEvent(event: SentryEvent): SentryEvent | null {
  if (!hasCrashReportsConsent()) {
    return null;
  }

  const scrubbed: SentryEvent = { ...event };

  if (scrubbed.request) {
    const { query_string: _queryString, cookies: _cookies, ...request } = scrubbed.request;
    scrubbed.request = {
      ...request,
      url: request.url ? stripQueryString(request.url) : request.url,
    };
  }

  if (scrubbed.extra) {
    scrubbed.extra = scrubExtra(scrubbed.extra);
  }

  if (scrubbed.breadcrumbs) {
    scrubbed.breadcrumbs = scrubbed.breadcrumbs.map(scrubBreadcrumbData);
  }

  return scrubbed;
}

function scrubBreadcrumbData(breadcrumb: SentryBreadcrumb): SentryBreadcrumb {
  if (!breadcrumb.data) {
    return breadcrumb;
  }

  const data: Record<string, unknown> = { ...breadcrumb.data };
  for (const key of ['url', 'from', 'to']) {
    if (typeof data[key] === 'string') {
      data[key] = stripQueryString(data[key] as string);
    }
  }

  return { ...breadcrumb, data };
}

/**
 * Sentry `beforeBreadcrumb`: console breadcrumbs can echo app state (weights,
 * meals), so they are dropped. URL breadcrumbs lose their query strings.
 */
export function scrubBreadcrumb(breadcrumb: SentryBreadcrumb): SentryBreadcrumb | null {
  if (breadcrumb.category === 'console') {
    return null;
  }

  return scrubBreadcrumbData(breadcrumb);
}

function startSentry(): void {
  if (sentryCapture || loading || !readDsn() || !hasCrashReportsConsent()) {
    return;
  }

  // Destructured so the bundler keeps only what is used. Imported from @sentry/browser,
  // not @sentry/react: vite.config.ts's manualChunks sends any path containing "/react/"
  // to the preloaded vendor-react chunk, which would put the SDK in the startup bundle.
  loading = import('@sentry/browser')
    .then(({ init, captureException, close }) => {
      // Consent may have been withdrawn while the SDK was loading.
      if (!hasCrashReportsConsent()) {
        loading = null;
        return;
      }
      init({
        dsn: readDsn(),
        release: releaseName(),
        environment: import.meta.env.MODE,
        tracesSampleRate: 0,
        // SDK v11 replaced `sendDefaultPii` with `dataCollection`. Collect the minimum:
        // no user info, cookies, headers, bodies, query params or local variables.
        dataCollection: NO_PII_DATA_COLLECTION,
        beforeSend: (event) => scrubEvent(event),
        beforeBreadcrumb: (breadcrumb) => scrubBreadcrumb(breadcrumb),
      });
      sentryCapture = captureException;
      sentryClose = close;
    })
    .catch((error: unknown) => {
      // Allow a later consent event to try again (for example after a network blip).
      loading = null;
      console.error('[monitoring] Failed to load crash reporting:', error);
    });
}

/** Shuts Sentry down at once. A later opt-in starts a fresh client. */
function stopSentry(): void {
  const close = sentryClose;
  sentryCapture = null;
  sentryClose = null;
  // A load still in flight checks consent before init, so it bails by itself.
  if (close) {
    loading = null;
    close(2000).catch(() => undefined);
  }
}

function syncWithConsent(): void {
  if (hasCrashReportsConsent()) {
    startSentry();
  } else {
    stopSentry();
  }
}

/** No-op unless VITE_SENTRY_DSN is set AND the user opted in to crash reports. */
export function initMonitoring(): void {
  if (typeof window === 'undefined' || !readDsn()) {
    return;
  }

  if (!listening) {
    listening = true;
    onConsentChange(syncWithConsent);
  }

  startSentry();
}

/** Always safe to call. Forwards to Sentry once it is running, otherwise logs. */
export function captureError(error: unknown, context?: Record<string, string>): void {
  if (sentryCapture) {
    try {
      sentryCapture(error, context ? { extra: context } : undefined);
      return;
    } catch {
      // Fall through to the console so the error is never lost.
    }
  }

  console.error('[monitoring]', error, context ?? '');
}
