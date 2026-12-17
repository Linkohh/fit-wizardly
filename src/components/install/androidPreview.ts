import { App } from '@capacitor/app';
import { z } from 'zod';
import { devLog } from '@/lib/devLog';

const REPOSITORY = 'Linkohh/fit-wizardly';
const TAG = 'android-preview-b';
const APK = 'FitWizard-preview_b.apk';
const RELEASE_API = `https://api.github.com/repos/${REPOSITORY}/releases/tags/${TAG}`;
// Anonymous GitHub API calls are limited to 60 an hour per network address, shared by everyone on
// that Wi-Fi or carrier. Automatic checks are spaced out across app launches, not just resumes.
const CHECK_INTERVAL_MS = 30 * 60 * 1000;
const UNKNOWN_BLOCK_MS = 15 * 60 * 1000;
const MAX_BLOCK_MS = 60 * 60 * 1000;
const LAST_CHECK_KEY = 'fitwizard-android-update-last-check';
const RELEASE_CACHE_KEY = 'fitwizard-android-update-release';
const BLOCKED_UNTIL_KEY = 'fitwizard-android-update-blocked-until';
const NO_ETAG_KEY = 'fitwizard-android-update-no-etag';
const TIMEOUT_MS = 10_000;
const DISMISSED_BUILD_KEY = 'fitwizard-android-update-dismissed';

// Never navigate to a URL supplied by release metadata.
export const PREVIEW_APK_URL = `https://github.com/${REPOSITORY}/releases/download/${TAG}/${APK}`;

const releaseSchema = z.object({
  tag_name: z.literal(TAG),
  draft: z.literal(false),
  prerelease: z.literal(true),
  body: z.string(),
  assets: z.array(z.object({ name: z.string(), state: z.string() })),
});

/**
 * The newest build the user chose "Later" for. Saved on the device because swiping the app
 * away from the recent-apps screen ends the process, and the prompt would otherwise return
 * on every launch. A newer build prompts again. Unreadable or missing storage reads as null.
 */
export function readDismissedBuild(): number | null {
  try {
    const build = Number(localStorage.getItem(DISMISSED_BUILD_KEY));
    return Number.isSafeInteger(build) && build > 0 ? build : null;
  } catch {
    return null;
  }
}

export function rememberDismissedBuild(build: number): void {
  try {
    localStorage.setItem(DISMISSED_BUILD_KEY, String(build));
  } catch {
    // Storage is blocked or full: the prompt still stays hidden until the app restarts.
  }
}

export function parsePreviewBuild(data: unknown): number | null {
  const result = releaseSchema.safeParse(data);
  if (!result.success) return null;
  const { assets, body } = result.data;
  if (!assets.some(({ name, state }) => name === APK && state === 'uploaded')) return null;
  const match = /^Android build ([1-9]\d*)(?:\r?\n|$)/.exec(body);
  const build = Number(match?.[1]);
  return Number.isSafeInteger(build) ? build : null;
}

const releaseCacheSchema = z.object({
  etag: z.string().min(1),
  build: z.number().int().positive(),
});
type ReleaseCache = z.infer<typeof releaseCacheSchema>;

// Saved values are only a convenience. Blocked, full or corrupt storage reads as "nothing saved".
function readStored(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStored(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Not saving only means one more request later.
  }
}

function readTime(key: string): number | null {
  const value = readStored(key);
  if (value === null) return null;
  const time = Number(value);
  return Number.isFinite(time) && time >= 0 ? time : null;
}

/** The last release GitHub sent us and its ETag, so an unchanged release can be confirmed for free. */
function readReleaseCache(): ReleaseCache | null {
  try {
    const result = releaseCacheSchema.safeParse(JSON.parse(readStored(RELEASE_CACHE_KEY) ?? 'null'));
    return result.success ? result.data : null;
  } catch {
    return null;
  }
}

/** When GitHub said to stop: its own reset time if given, otherwise a short pause. Never over an hour. */
function pauseAfterRateLimit(response: Response, now: number): void {
  const retryAfter = Number(response.headers.get('retry-after'));
  const reset = Number(response.headers.get('x-ratelimit-reset'));
  let until = now + UNKNOWN_BLOCK_MS;
  if (Number.isFinite(retryAfter) && retryAfter > 0) {
    until = now + retryAfter * 1000;
  } else if (response.headers.get('x-ratelimit-remaining') === '0' && Number.isFinite(reset) && reset > 0) {
    until = reset * 1000;
  }
  writeStored(BLOCKED_UNTIL_KEY, String(Math.min(until, now + MAX_BLOCK_MS)));
}

async function readInstalledBuild(signal: AbortSignal): Promise<number> {
  const installed = Number((await App.getInfo()).build);
  if (signal.aborted) throw new Error('Update check cancelled');
  if (!Number.isSafeInteger(installed) || installed < 1) throw new Error('Invalid installed build');
  return installed;
}

function fetchRelease(signal: AbortSignal, etag?: string) {
  return fetch(RELEASE_API, {
    signal,
    headers: etag ? { 'If-None-Match': etag } : undefined,
    cache: 'no-store',
    credentials: 'omit',
    redirect: 'error',
    referrerPolicy: 'no-referrer',
  });
}

async function findNewerBuild(signal: AbortSignal): Promise<number | null> {
  const installed = await readInstalledBuild(signal);
  const blockedUntil = readTime(BLOCKED_UNTIL_KEY);
  if (blockedUntil !== null && Date.now() < blockedUntil) {
    throw new Error('Update checks are paused while GitHub rate limits this network');
  }

  const cached = readStored(NO_ETAG_KEY) === null ? readReleaseCache() : null;
  let response: Response;
  try {
    response = await fetchRelease(signal, cached?.etag);
  } catch (error) {
    // A browser that refuses the conditional header fails the whole request. Retry once without it
    // and stop sending it, so a missing ETag can never stop updates from being found.
    if (!cached || signal.aborted) throw error;
    writeStored(NO_ETAG_KEY, '1');
    response = await fetchRelease(signal);
  }

  // 304 = unchanged since the saved copy. GitHub does not count these against the hourly limit.
  if (response.status === 304 && cached) return cached.build > installed ? cached.build : null;
  if (response.status === 403 || response.status === 429) pauseAfterRateLimit(response, Date.now());
  if (!response.ok) throw new Error(`Release check returned HTTP ${response.status}`);
  const available = parsePreviewBuild(await response.json());
  if (available === null) throw new Error('No valid Android preview release');
  const etag = response.headers.get('etag');
  if (etag) writeStored(RELEASE_CACHE_KEY, JSON.stringify({ etag, build: available }));
  return available > installed ? available : null;
}

/** A newer build already known from the last check, without asking GitHub. */
async function findCachedBuild(): Promise<number | null> {
  const cached = readReleaseCache();
  if (!cached) return null;
  const installed = Number((await App.getInfo()).build);
  return Number.isSafeInteger(installed) && cached.build > installed ? cached.build : null;
}

export function startPreviewCheck() {
  const controller = new AbortController();
  const { signal } = controller;
  const cancel = () => controller.abort();
  // Bound the native version lookup too. Only fetch accepts an AbortSignal.
  const cancelled = new Promise<never>((_, reject) => {
    signal.addEventListener('abort', () => reject(new Error('Update check aborted')), { once: true });
  });
  const timer = setTimeout(cancel, TIMEOUT_MS);
  const result = Promise.race([findNewerBuild(signal), cancelled]).finally(() => clearTimeout(timer));
  return { result, cancel };
}

export function watchAndroidPreview(onUpdate: (build: number) => void) {
  let request: ReturnType<typeof startPreviewCheck> | undefined;
  let disposed = false;

  function check() {
    if (disposed) return;
    const now = Date.now();
    const lastCheck = readTime(LAST_CHECK_KEY);
    // A saved time in the future (clock changed) counts as due, so checks can't stall.
    if (lastCheck !== null && lastCheck <= now && now - lastCheck < CHECK_INTERVAL_MS) {
      // Too soon to ask GitHub. Still offer a newer build we already know about.
      void findCachedBuild()
        .then((build) => {
          if (!disposed && build !== null) onUpdate(build);
        })
        .catch(() => undefined);
      return;
    }
    writeStored(LAST_CHECK_KEY, String(now));
    request?.cancel();
    const current = startPreviewCheck();
    request = current;
    void current.result
      .then((build) => {
        if (!disposed && current === request && build !== null) onUpdate(build);
      })
      .catch(() => {
        if (!disposed) devLog('Android update check unavailable. Will retry on resume.');
      });
  }

  check();
  const listener = App.addListener('appStateChange', ({ isActive }) => {
    if (isActive) check();
  });
  void listener.catch(() => devLog('Could not listen for Android app resumes.'));
  return () => {
    disposed = true;
    request?.cancel();
    void listener
      .then((handle) => handle.remove())
      .catch(() => devLog('Unable to remove Android update listener.'));
  };
}
