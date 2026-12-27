import type { QueuedAction } from '@/lib/preferences/preferencesSyncQueue';
import type { PreferencesCloudSnapshot } from '@/lib/preferences/preferencesRepo';
import type { ExerciseCollection, ExerciseSettings } from '@/types/supabase';

const RECENTLY_VIEWED_LIMIT = 20;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Puts this device's unsent changes back on top of the cloud copy.
 *
 * Favourites, collections and library settings are stored as one cloud row per
 * account, so neither copy can simply win: taking the cloud's drops changes made
 * offline, and taking the device's drops what another device saved. Applying the
 * queued changes one by one keeps both.
 *
 * `device` is the device's current copy. It fills in what a queued change doesn't
 * carry: a collection the cloud no longer has, and restored filter presets, which
 * have no queue type of their own.
 */
export function applyQueuedChanges(
  cloud: PreferencesCloudSnapshot,
  queue: QueuedAction[],
  device: PreferencesCloudSnapshot,
): PreferencesCloudSnapshot {
  // Viewing an exercise isn't queued, so the two lists are always joined.
  const recentlyViewed = [...new Set([...device.recentlyViewed, ...cloud.recentlyViewed])].slice(0, RECENTLY_VIEWED_LIMIT);
  if (queue.length === 0) return { ...cloud, recentlyViewed };

  let favorites = cloud.favorites;
  let settings = cloud.settings;
  const collections = { ...cloud.collections };

  // The queue is read back from device storage, so its payloads are checked, never trusted.
  for (const { type, payload } of queue) {
    if (type === 'favorite' && typeof payload === 'string') {
      if (!favorites.includes(payload)) favorites = [...favorites, payload];
    } else if (type === 'unfavorite' && typeof payload === 'string') {
      favorites = favorites.filter((id) => id !== payload);
    } else if (type === 'settings' && isRecord(payload)) {
      settings = { ...settings, ...(payload as Partial<ExerciseSettings>) };
    } else if (type === 'collection' && isRecord(payload)) {
      applyCollectionChange(collections, payload, device.collections);
    }
  }

  return {
    favorites,
    collections,
    filterPresets: { ...cloud.filterPresets, ...device.filterPresets },
    settings,
    recentlyViewed,
  };
}

function applyCollectionChange(
  collections: Record<string, ExerciseCollection>,
  change: Record<string, unknown>,
  onDevice: Record<string, ExerciseCollection>,
): void {
  if (change.action === 'create') {
    const created = change.collection as ExerciseCollection | undefined;
    if (created?.id && !collections[created.id]) collections[created.id] = created;
    return;
  }

  const id = change.collectionId;
  if (typeof id !== 'string') return;
  if (change.action === 'delete') {
    delete collections[id];
    return;
  }

  // Deleted on another device but changed here: keep it, rather than lose the change.
  const current = collections[id] ?? onDevice[id];
  if (!current) return;
  const { exerciseId, name } = change;
  if (change.action === 'rename' && typeof name === 'string') {
    collections[id] = { ...current, name };
  } else if (change.action === 'add' && typeof exerciseId === 'string') {
    collections[id] = { ...current, exerciseIds: [...new Set([...current.exerciseIds, exerciseId])] };
  } else if (change.action === 'remove' && typeof exerciseId === 'string') {
    collections[id] = { ...current, exerciseIds: current.exerciseIds.filter((other) => other !== exerciseId) };
  }
}
