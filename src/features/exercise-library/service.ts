import { loadBundledCatalog } from './bundledCatalog';
import { clearCatalogCache, readCatalogCache, writeCatalogCache } from './catalogCache';
import { normalizeWgerExercise, validateNormalizedRecords } from './normalize';
import { reuseUnchangedRecords, whenIdle } from './syncHelpers';
import { fetchAllWgerExercises } from './wgerCatalogClient';
import type {
  ExerciseLibraryRecord,
  ExerciseLibrarySource,
  ExerciseLibraryState,
  WgerExerciseInfoRecord,
} from './types';

export { fetchAllWgerExercises };

const CACHE_KEY = 'fitwizard:exercise-library:last-known-good:v2';
const FAILURE_META_KEY = 'fitwizard:exercise-library:failure-meta:v1';
const CACHE_VERSION = 2;
const COOLDOWN_MS = 60 * 60 * 1000;
const MINIMUM_RECORD_COUNT = 200;
interface PersistedExerciseLibraryCache {
  version: number;
  storedAt: string;
  source: ExerciseLibrarySource;
  lastSyncedAt: string | null;
  recordCount: number;
}

interface FailureMeta {
  count: number;
  lastFailureAt: string | null;
  cooldownUntil: string | null;
}

const EMPTY_STATE: ExerciseLibraryState = {
  records: [],
  source: 'snapshot',
  isStale: true,
  lastSyncedAt: null,
  syncStatus: 'loading',
  error: null,
};

let currentState: ExerciseLibraryState = EMPTY_STATE;
let loadPromise: Promise<ExerciseLibraryState> | null = null;
let syncPromise: Promise<ExerciseLibraryState | null> | null = null;
const listeners = new Set<() => void>();

function getStorage() {
  if (typeof window === 'undefined') return null;
  return window.localStorage;
}

function emitChange() {
  listeners.forEach((listener) => listener());
}

function setState(nextState: ExerciseLibraryState) {
  currentState = nextState;
  emitChange();
}

function parseJson<T>(key: string): T | null {
  const storage = getStorage();
  if (!storage) return null;

  try {
    const raw = storage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function writeJson(key: string, value: unknown) {
  const storage = getStorage();
  if (!storage) return;

  try {
    storage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota failures and continue with in-memory state.
  }
}

function getFailureMeta(): FailureMeta {
  const parsed = parseJson<FailureMeta>(FAILURE_META_KEY);
  if (!parsed) {
    return {
      count: 0,
      lastFailureAt: null,
      cooldownUntil: null,
    };
  }

  return {
    count: typeof parsed.count === 'number' ? parsed.count : 0,
    lastFailureAt: parsed.lastFailureAt ?? null,
    cooldownUntil: parsed.cooldownUntil ?? null,
  };
}

function writeFailureMeta(meta: FailureMeta) {
  writeJson(FAILURE_META_KEY, meta);
}

function resetFailureMeta() {
  writeFailureMeta({
    count: 0,
    lastFailureAt: null,
    cooldownUntil: null,
  });
}

function clearFailureMetaBeforeManualRetry() {
  const meta = getFailureMeta();
  if (meta.cooldownUntil) {
    resetFailureMeta();
  }
}

function recordSyncFailure() {
  const now = new Date();
  const current = getFailureMeta();
  const count = current.count + 1;
  const shouldCooldown = count >= 3;

  writeFailureMeta({
    count,
    lastFailureAt: now.toISOString(),
    cooldownUntil: shouldCooldown ? new Date(now.getTime() + COOLDOWN_MS).toISOString() : null,
  });
}

function isInCooldown() {
  const meta = getFailureMeta();
  if (!meta.cooldownUntil) return false;
  const cooldownUntil = new Date(meta.cooldownUntil).getTime();
  if (Number.isNaN(cooldownUntil)) return false;
  return cooldownUntil > Date.now();
}

function readPersistedCacheMetadata() {
  const parsed = parseJson<PersistedExerciseLibraryCache>(CACHE_KEY);
  if (!parsed || parsed.version !== CACHE_VERSION || typeof parsed.recordCount !== 'number') {
    return null;
  }

  return parsed;
}

function persistLastKnownGood(
  records: ExerciseLibraryRecord[],
  source: ExerciseLibrarySource,
  lastSyncedAt: string | null
) {
  const payload: PersistedExerciseLibraryCache = {
    version: CACHE_VERSION,
    storedAt: new Date().toISOString(),
    source,
    lastSyncedAt,
    recordCount: records.length,
  };

  writeJson(CACHE_KEY, payload);
}

export function resolveBootExerciseLibraryState() {
  const metadata = readPersistedCacheMetadata();

  return {
    records: [],
    source: 'snapshot' as const,
    isStale: true,
    lastSyncedAt: metadata?.lastSyncedAt ?? null,
  };
}

function shouldAttemptSync(force = false) {
  if (force) return true;
  if (typeof navigator !== 'undefined' && !navigator.onLine) return false;
  if (isInCooldown()) return false;

  if (currentState.source === 'live' && !currentState.isStale) {
    return false;
  }

  return true;
}

function normalizeLivePayload(records: WgerExerciseInfoRecord[]) {
  const syncedAt = new Date().toISOString();
  return records.map((record) => normalizeWgerExercise(record, syncedAt));
}

async function loadLocalCatalog(): Promise<ExerciseLibraryState> {
  const cached = await readCatalogCache();
  if (cached) {
    return {
      records: cached.records,
      source: 'live',
      isStale: cached.isStale,
      lastSyncedAt: cached.lastSyncedAt,
      syncStatus: 'ready',
      error: null,
    };
  }

  // Keep a working in-memory catalog visible while the bundled assets are loading.
  if (!currentState.records.length) {
    setState({ ...EMPTY_STATE, ...resolveBootExerciseLibraryState() });
  }
  const bundled = await loadBundledCatalog(currentState);
  if (bundled.syncStatus === 'ready') {
    persistLastKnownGood(bundled.records, bundled.source, bundled.lastSyncedAt);
  }
  return bundled;
}

export async function loadExerciseLibrary(): Promise<ExerciseLibraryState> {
  if (loadPromise) return loadPromise;

  loadPromise = loadLocalCatalog().then((resolvedState) => {
    setState(resolvedState);

    if (shouldAttemptSync()) {
      globalThis.setTimeout(() => {
        void syncExerciseLibrary().finally(() => {
          loadPromise = null;
        });
      }, 0);
    } else {
      loadPromise = null;
    }

    return resolvedState;
  });

  return loadPromise;
}

let lastWarnedSyncFailure: string | null = null;

/** The technical reason goes to the console (once per distinct message), not onto the page. */
function warnOnceAboutSyncFailure(message: string) {
  if (message === lastWarnedSyncFailure) return;
  lastWarnedSyncFailure = message;
  console.warn(`[exercise-library] live refresh failed: ${message}`);
}

async function downloadCatalog(): Promise<ExerciseLibraryState> {
  const results = await fetchAllWgerExercises();
  const normalizedRecords = normalizeLivePayload(results);

  if (!validateNormalizedRecords(normalizedRecords, MINIMUM_RECORD_COUNT)) {
    throw new Error('Live exercise catalog did not pass validation');
  }

  const syncedAt = normalizedRecords[0]?.lastSyncedAt ?? new Date().toISOString();
  // Unchanged exercises keep their existing objects, so nothing on screen
  // re-renders or jumps because a background refresh landed.
  const records = reuseUnchangedRecords(
    currentState.records,
    normalizedRecords
  ) as ExerciseLibraryRecord[];

  const nextState: ExerciseLibraryState = {
    records,
    source: 'live',
    isStale: false,
    lastSyncedAt: syncedAt,
    syncStatus: 'ready',
    error: null,
  };

  persistLastKnownGood(nextState.records, 'live', nextState.lastSyncedAt);
  void writeCatalogCache(nextState.records, nextState.lastSyncedAt);
  resetFailureMeta();
  return nextState;
}

export async function syncExerciseLibrary(options?: { force?: boolean }) {
  if (syncPromise) return syncPromise;
  if (!shouldAttemptSync(options?.force)) {
    const status = isInCooldown() ? 'cooldown' : currentState.syncStatus;
    setState({
      ...currentState,
      syncStatus: status,
    });
    return null;
  }

  if (options?.force) {
    clearFailureMetaBeforeManualRetry();
  }

  setState({
    ...currentState,
    syncStatus: currentState.records.length > 0 ? 'refreshing' : 'loading',
    error: null,
  });

  syncPromise = (async () => {
    try {
      const nextState = await downloadCatalog();
      // Swap it in when the browser is idle, not in the middle of a scroll or a keystroke.
      await whenIdle();
      setState(nextState);
      return nextState;
    } catch (error) {
      recordSyncFailure();
      const message = error instanceof Error ? error.message : 'Failed to sync exercise library';
      warnOnceAboutSyncFailure(message);
      setState({
        ...currentState,
        syncStatus: isInCooldown() ? 'cooldown' : 'error',
        error: message,
      });
      return null;
    } finally {
      syncPromise = null;
    }
  })();

  return syncPromise;
}

/**
 * Clears the device catalog cache and rebuilds it from the snapshot and a live
 * sync. The support fix if the cache ever misbehaves ("Refresh exercise data").
 */
export async function resetExerciseCatalogCache() {
  await clearCatalogCache();
  loadPromise = null;
  setState(EMPTY_STATE);
  await loadExerciseLibrary();
  return syncExerciseLibrary({ force: true });
}

export function getExerciseLibraryState() {
  return currentState;
}

export function subscribeToExerciseLibrary(listener: () => void) {
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
}

export function resetExerciseLibraryServiceForTests() {
  currentState = EMPTY_STATE;
  loadPromise = null;
  syncPromise = null;
  lastWarnedSyncFailure = null;
  listeners.clear();
  const storage = getStorage();
  storage?.removeItem(CACHE_KEY);
  storage?.removeItem(FAILURE_META_KEY);
}
