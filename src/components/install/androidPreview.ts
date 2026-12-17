import { App } from '@capacitor/app';
import { z } from 'zod';
import { devLog } from '@/lib/devLog';

const REPOSITORY = 'Linkohh/fit-wizardly';
const TAG = 'android-preview-b';
const APK = 'FitWizard-preview_b.apk';
const RELEASE_API = `https://api.github.com/repos/${REPOSITORY}/releases/tags/${TAG}`;
const CHECK_INTERVAL_MS = 15 * 60 * 1000;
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

async function findNewerBuild(signal: AbortSignal): Promise<number | null> {
  const installed = Number((await App.getInfo()).build);
  if (signal.aborted) throw new Error('Update check cancelled');
  if (!Number.isSafeInteger(installed) || installed < 1) throw new Error('Invalid installed build');
  const response = await fetch(RELEASE_API, {
    signal,
    cache: 'no-store',
    credentials: 'omit',
    redirect: 'error',
    referrerPolicy: 'no-referrer',
  });
  if (!response.ok) throw new Error(`Release check returned HTTP ${response.status}`);
  const available = parsePreviewBuild(await response.json());
  if (available === null) throw new Error('No valid Android preview release');
  return available > installed ? available : null;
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
  let lastCheck: number | undefined;
  let request: ReturnType<typeof startPreviewCheck> | undefined;
  let disposed = false;

  function check() {
    const now = Date.now();
    if (disposed || (lastCheck !== undefined && now - lastCheck < CHECK_INTERVAL_MS)) return;
    lastCheck = now;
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
