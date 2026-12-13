import { App } from '@capacitor/app';
import { z } from 'zod';
import { devLog } from '@/lib/devLog';

const REPOSITORY = 'Linkohh/fit-wizardly';
const TAG = 'android-preview-b';
const APK = 'FitWizard-preview_b.apk';
const RELEASE_API = `https://api.github.com/repos/${REPOSITORY}/releases/tags/${TAG}`;
const CHECK_INTERVAL_MS = 15 * 60 * 1000;
const TIMEOUT_MS = 10_000;

// Never navigate to a URL supplied by release metadata.
export const PREVIEW_APK_URL = `https://github.com/${REPOSITORY}/releases/download/${TAG}/${APK}`;

const releaseSchema = z.object({
  tag_name: z.literal(TAG),
  draft: z.literal(false),
  prerelease: z.literal(true),
  body: z.string(),
  assets: z.array(z.object({ name: z.string(), state: z.string() })),
});

export function parsePreviewBuild(data: unknown): number | null {
  const result = releaseSchema.safeParse(data);
  if (!result.success) return null;
  const { assets, body } = result.data;
  if (!assets.some(({ name, state }) => name === APK && state === 'uploaded')) return null;
  const match = /^Android build ([1-9]\d*)(?:\r?\n|$)/.exec(body);
  const build = Number(match?.[1]);
  return Number.isSafeInteger(build) ? build : null;
}

async function checkForUpdate(signal: AbortSignal, onUpdate: (build: number) => void) {
  const installed = Number((await App.getInfo()).build);
  if (signal.aborted || !Number.isSafeInteger(installed) || installed < 1) return;
  const response = await fetch(RELEASE_API, {
    signal,
    cache: 'no-store',
    credentials: 'omit',
    redirect: 'error',
    referrerPolicy: 'no-referrer',
  });
  if (!response.ok) throw new Error(`Release check returned HTTP ${response.status}`);
  const available = parsePreviewBuild(await response.json());
  if (!signal.aborted && available !== null && available > installed) onUpdate(available);
}

export function watchAndroidPreview(onUpdate: (build: number) => void) {
  let lastCheck: number | undefined;
  let request: AbortController | undefined;
  let disposed = false;

  function check() {
    const now = Date.now();
    if (disposed || (lastCheck !== undefined && now - lastCheck < CHECK_INTERVAL_MS)) return;
    lastCheck = now;
    request?.abort();
    const controller = new AbortController();
    request = controller;
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    void checkForUpdate(controller.signal, onUpdate)
      .catch(() => {
        if (!disposed) devLog('Android update check unavailable. Will retry on resume.');
      })
      .finally(() => clearTimeout(timer));
  }

  check();
  const listener = App.addListener('appStateChange', ({ isActive }) => {
    if (isActive) check();
  });
  void listener.catch(() => devLog('Could not listen for Android app resumes.'));
  return () => {
    disposed = true;
    request?.abort();
    void listener
      .then((handle) => handle.remove())
      .catch(() => devLog('Unable to remove Android update listener.'));
  };
}
