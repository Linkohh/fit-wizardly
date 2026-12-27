import { toast } from 'sonner';
import { confirmHealthSyncConsent } from '@/lib/healthConsent';
import { isSupabaseConfigured } from '@/lib/supabase';
import { clearLocalUserData } from '@/lib/storage/clearLocalUserData';
import { translate } from '@/lib/translate';
import { countNotBackedUp, waitForRunningSync } from '@/lib/sync/engine';
import { isFirstUploadPending, stopSync, syncAccount } from '@/lib/sync/triggers';
import { useAuthStore } from '@/stores/authStore';
import { usePreferencesStore } from '@/stores/preferencesStore';

/**
 * Safe sign-out (Lane E Day 7, DEBT-045). Two steps so the UI can warn in between:
 *
 * 1. prepareSignOut(): sync now, then report how many changes are still unsent
 *    (for example offline, or the server refused them).
 * 2. completeSignOut(): stop sync, sign out, then erase the training data from this
 *    device. The account keeps the synced copy; a shared phone or computer no
 *    longer shows it.
 */

function isOffline(): boolean {
  return typeof navigator !== 'undefined' && navigator.onLine === false;
}

/** Syncs one last time and returns how many local changes are still not backed up. */
export async function prepareSignOut(userId: string): Promise<{ pending: number }> {
  if (isSupabaseConfigured() && !isOffline()) {
    try {
      if (await confirmHealthSyncConsent()) await syncAccount(userId);
    } catch (error) {
      console.error('[FitWizard] Sync before sign-out failed.', error);
    }
    // Exercise favourites and library settings have their own cloud path
    // (user_exercise_preferences); send its queue too.
    try {
      await usePreferencesStore.getState().syncToCloud();
    } catch (error) {
      console.error('[FitWizard] Preferences sync before sign-out failed.', error);
    }
  }
  const unsent = await countNotBackedUp(userId, { firstUploadPending: await isFirstUploadPending(userId) });
  return { pending: unsent + usePreferencesStore.getState().offlineQueue.length };
}

/** Signs out and erases this device's copy of the training data. */
export async function completeSignOut(): Promise<void> {
  // Nothing may sync once erasing starts: the erase marks every record as deleted.
  stopSync();
  await waitForRunningSync();

  await useAuthStore.getState().signOut({ quiet: true });

  try {
    await clearLocalUserData();
  } catch (error) {
    console.error('[FitWizard] Signed out, but erasing this device failed.', error);
  }

  toast.success(
    translate(
      'sync.signed_out_erased',
      'Signed out. Your training is saved in your account and removed from this device.',
    ),
  );
}
