import { loadLegacyExerciseLibraryRecords } from './legacy';
import { validateNormalizedRecords } from './normalize';
import { WGER_SNAPSHOT_FILE } from './snapshotVersion';
import type { ExerciseLibrarySnapshotPayload, ExerciseLibraryState } from './types';

// Content-hashed file name: immutable, so HTTP and service-worker caches may keep it forever.
const SNAPSHOT_ASSET_PATH = `${import.meta.env.BASE_URL}exercise-data/${WGER_SNAPSHOT_FILE}`;

async function fetchSnapshotPayload() {
  const response = await fetch(SNAPSHOT_ASSET_PATH, {
    cache: 'force-cache',
    headers: {
      Accept: 'application/json',
    },
  });

  if (!response.ok) {
    throw new Error(`Failed to load exercise snapshot: HTTP ${response.status}`);
  }

  return (await response.json()) as ExerciseLibrarySnapshotPayload;
}

async function loadSnapshotRecords() {
  const snapshot = await fetchSnapshotPayload();
  if (!validateNormalizedRecords(snapshot.records, 1)) {
    throw new Error('Exercise snapshot did not pass validation');
  }

  return {
    records: snapshot.records,
    source: 'snapshot' as const,
    isStale: true,
    lastSyncedAt: snapshot.generatedAt ?? null,
  };
}

export async function loadBundledCatalog(
  previous: ExerciseLibraryState
): Promise<ExerciseLibraryState> {
  try {
    return { ...(await loadSnapshotRecords()), syncStatus: 'ready', error: null };
  } catch (snapshotError) {
    const reason = snapshotError instanceof Error ? snapshotError.message : 'Snapshot unavailable';
    try {
      const records = await loadLegacyExerciseLibraryRecords();
      if (!records.length) throw new Error('Legacy catalog is empty');
      return {
        records,
        source: 'legacy',
        isStale: true,
        lastSyncedAt: null,
        syncStatus: 'ready',
        error: reason,
      };
    } catch (legacyError) {
      const detail =
        legacyError instanceof Error ? legacyError.message : 'Legacy catalog unavailable';
      return { ...previous, syncStatus: 'error', error: `${reason}. ${detail}` };
    }
  }
}
