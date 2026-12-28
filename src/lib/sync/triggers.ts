import { toast } from 'sonner';
import { confirmHealthSyncConsent } from '@/lib/healthConsent';
import { appStorage } from '@/lib/storage/appStorage';
import { isNativeApp } from '@/lib/platform';
import { translate } from '@/lib/translate';
import { startSyncCollections } from '@/lib/sync/collections';
import { syncAll } from '@/lib/sync/engine';
import { subscribeToDirty } from '@/lib/sync/outbox';
import type { SyncClient, SyncResult } from '@/lib/sync/types';

/**
 * When cloud sync runs (roadmap 1.4 part 3, Lane E Day 6):
 * - on sign-in (startSync)
 * - when the device comes back online
 * - when the app comes back to the foreground (web: visibilitychange; native: appStateChange)
 * - 2 seconds after the last local change
 *
 * The first upload of this device's data happens on the first of these that gets
 * through, and is retried on the next ones until it has fully succeeded.
 *
 * Runs never overlap. A trigger that fires during a run queues one follow-up,
 * so a change made mid-run is still pushed.
 */

export const FIRST_UPLOAD_STORAGE_KEY = 'fitwizard-sync-first-upload';
export const SYNC_DEBOUNCE_MS = 2000;

export interface StartSyncOptions {
  /** Tests only. */
  client?: SyncClient;
  debounceMs?: number;
}

async function readUploadedUsers(): Promise<string[]> {
  try {
    const parsed: unknown = JSON.parse((await appStorage.getItem(FIRST_UPLOAD_STORAGE_KEY)) ?? '[]');
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

async function markUploaded(userId: string): Promise<void> {
  const users = await readUploadedUsers();
  if (!users.includes(userId)) {
    await appStorage.setItem(FIRST_UPLOAD_STORAGE_KEY, JSON.stringify([...users, userId]));
  }
}

function isOffline(): boolean {
  return typeof navigator !== 'undefined' && navigator.onLine === false;
}

/** Whether this device still has to do its first upload for the account. */
export async function isFirstUploadPending(userId: string): Promise<boolean> {
  return !(await readUploadedUsers()).includes(userId);
}

export interface SyncAccountOptions {
  /** Tests only. */
  client?: SyncClient;
  /** The caller already knows the first upload has succeeded, so the saved record isn't read again. */
  firstUploadDone?: boolean;
  /** Checked after the sync: once stopped, nothing more is recorded on the device. */
  isStopped?: () => boolean;
}

/**
 * Syncs the account. Every caller (triggers, Retry, sign-out) goes through
 * here, so the first upload is attempted again until it has fully succeeded once:
 *
 * First sign-in on this device for this account. Pull everything first, so
 * records the cloud already has keep the cloud copy, then upload only what
 * exists solely on this device (data saved as a guest or before sync).
 * Marking every local record dirty instead would let a fresh device's
 * defaults overwrite the account (review finding on #66).
 */
export async function syncAccount(
  userId: string,
  options: SyncAccountOptions = {},
): Promise<{ result: SyncResult; firstUpload: boolean }> {
  // An empty registry would "succeed" without uploading anything.
  await startSyncCollections();
  const firstUpload = !options.firstUploadDone && (await isFirstUploadPending(userId));
  if (options.isStopped?.()) return { result: { pulled: 0, pushed: 0, failed: 0 }, firstUpload: false };
  const result = await syncAll(userId, { client: options.client, ...(firstUpload ? { uploadLocalOnly: true } : {}) });
  if (firstUpload && result.failed === 0 && !options.isStopped?.()) await markUploaded(userId);
  return { result, firstUpload };
}

let stopCurrent: (() => void) | null = null;

/**
 * Starts syncing for a signed-in user. Calling it again (another account)
 * stops the previous one first. Returns a stop function.
 */
export function startSync(userId: string, options: StartSyncOptions = {}): () => void {
  stopCurrent?.();

  const debounceMs = options.debounceMs ?? SYNC_DEBOUNCE_MS;
  let stopped = false;
  let running = false;
  let followUp = false;
  let debounceTimer: ReturnType<typeof setTimeout> | null = null;
  // Kept here, not in the module: signing out erases the saved record, and the next startSync() must read it.
  let firstUploadDone = false;
  let firstUploadPushed = 0;
  let firstUploadFailureShown = false;
  const cleanups: Array<() => void> = [];

  const announceFirstUpload = (result: SyncResult) => {
    firstUploadPushed += result.pushed;
    if (result.failed === 0) {
      if (firstUploadPushed > 0) {
        toast.success(translate('sync.first_upload', 'Your training on this device is now backed up to your account.'));
      }
    } else if (!firstUploadFailureShown) {
      // It's retried on every trigger; say so once, not each time.
      firstUploadFailureShown = true;
      toast.error(
        translate('sync.first_upload_failed', "Some of your training couldn't be backed up yet. We'll keep trying."),
      );
    }
  };

  const runOnce = async (): Promise<void> => {
    if (stopped || isOffline() || !(await confirmHealthSyncConsent()) || stopped) return;
    const { result, firstUpload } = await syncAccount(userId, {
      client: options.client,
      firstUploadDone,
      isStopped: () => stopped,
    });
    if (!firstUpload || result.failed === 0) firstUploadDone = true;
    if (firstUpload && !stopped) announceFirstUpload(result);
  };

  const requestSync = async (): Promise<void> => {
    if (stopped) return;
    if (running) {
      followUp = true;
      return;
    }
    running = true;
    try {
      await runOnce();
    } finally {
      running = false;
    }
    if (followUp && !stopped) {
      followUp = false;
      await requestSync();
    }
  };

  // Debounced: 2 seconds after the last local change.
  cleanups.push(
    subscribeToDirty(() => {
      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        debounceTimer = null;
        void requestSync();
      }, debounceMs);
    }),
  );

  if (typeof window !== 'undefined') {
    const onOnline = () => void requestSync();
    window.addEventListener('online', onOnline);
    cleanups.push(() => window.removeEventListener('online', onOnline));
  }

  if (isNativeApp()) {
    let removeListener: (() => void) | null = null;
    void import('@capacitor/app')
      .then(({ App }) =>
        App.addListener('appStateChange', ({ isActive }) => {
          if (isActive) void requestSync();
        }),
      )
      .then((handle) => {
        if (stopped) void handle.remove();
        else removeListener = () => void handle.remove();
      })
      .catch(() => undefined);
    cleanups.push(() => removeListener?.());
  } else if (typeof document !== 'undefined') {
    const onVisible = () => {
      if (document.visibilityState === 'visible') void requestSync();
    };
    document.addEventListener('visibilitychange', onVisible);
    cleanups.push(() => document.removeEventListener('visibilitychange', onVisible));
  }

  void requestSync().catch((error) => console.error('[FitWizard] First sync failed.', error));

  const stop = () => {
    if (stopped) return;
    stopped = true;
    if (debounceTimer) clearTimeout(debounceTimer);
    cleanups.forEach((cleanup) => cleanup());
    if (stopCurrent === stop) stopCurrent = null;
  };
  stopCurrent = stop;
  return stop;
}

/** Stops the current account's sync triggers (sign-out, before the device is erased). */
export function stopSync(): void {
  stopCurrent?.();
}

/** Runs a sync now for the signed-in user, for the Profile Retry button. */
export async function retrySync(userId: string): Promise<SyncResult> {
  if (!(await confirmHealthSyncConsent())) return { pulled: 0, pushed: 0, failed: 0 };
  return (await syncAccount(userId)).result;
}
