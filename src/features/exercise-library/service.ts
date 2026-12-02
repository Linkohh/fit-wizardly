import { loadLegacyExerciseLibraryRecords } from './legacy';
import {
  clearCatalogCache,
  readCatalogCache,
  writeCatalogCache,
} from './catalogCache';
import { normalizeWgerExercise, validateNormalizedRecords } from './normalize';
import { WGER_SNAPSHOT_FILE } from './snapshotVersion';
import { mapWithConcurrency, reuseUnchangedRecords, whenIdle } from './syncHelpers';
import { apiUrl } from '@/lib/apiBase';
import type {
  ExerciseLibraryRecord,
  ExerciseLibrarySnapshotPayload,
  ExerciseLibrarySource,
  ExerciseLibraryState,
  WgerExerciseInfoPage,
  WgerExerciseInfoRecord,
} from './types';

const CACHE_KEY = 'fitwizard:exercise-library:last-known-good:v2';
const FAILURE_META_KEY = 'fitwizard:exercise-library:failure-meta:v1';
const CACHE_VERSION = 2;
const COOLDOWN_MS = 60 * 60 * 1000;
const MINIMUM_RECORD_COUNT = 200;
const DEFAULT_PAGE_SIZE = 100;
const MAX_PAGE_COUNT = 30;
/** Pages fetched at the same time after the first. Kind to wger and to our function limits. */
const PAGE_CONCURRENCY = 3;
const PAGE_RETRY_DELAY_MS = 500;
const REQUEST_TIMEOUT_MS = 12000;
const WGER_API_URL = 'https://wger.de/api/v2/exerciseinfo/';
const WGER_ALLOWED_ORIGINS = new Set(['https://wger.de', 'https://www.wger.de']);
// Content-hashed file name: immutable, so HTTP and service-worker caches may keep it forever.
const SNAPSHOT_ASSET_PATH = `${import.meta.env.BASE_URL}exercise-data/${WGER_SNAPSHOT_FILE}`;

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

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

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
    cooldownUntil: shouldCooldown
      ? new Date(now.getTime() + COOLDOWN_MS).toISOString()
      : null,
  });
}

function isInCooldown() {
  const meta = getFailureMeta();
  if (!meta.cooldownUntil) return false;
  const cooldownUntil = new Date(meta.cooldownUntil).getTime();
  if (Number.isNaN(cooldownUntil)) return false;
  return cooldownUntil > Date.now();
}

function normalizeNextPageUrl(nextUrl: string | null, currentUrl: string) {
  if (!nextUrl) {
    return '';
  }

  let parsed: URL;
  try {
    parsed = new URL(nextUrl, currentUrl);
  } catch {
    throw new Error('Invalid wger pagination URL');
  }

  if (parsed.protocol !== 'https:' || !WGER_ALLOWED_ORIGINS.has(parsed.origin)) {
    throw new Error(`Rejected wger pagination URL from untrusted origin: ${parsed.origin}`);
  }

  return parsed.toString();
}

function readPersistedCacheMetadata() {
  const parsed = parseJson<PersistedExerciseLibraryCache>(CACHE_KEY);
  if (
    !parsed ||
    parsed.version !== CACHE_VERSION ||
    typeof parsed.recordCount !== 'number'
  ) {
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
  const records = Array.isArray(snapshot.records) ? snapshot.records : [];
  const safeRecords = validateNormalizedRecords(records, 1) ? records : [];

  return {
    records: safeRecords,
    source: 'snapshot' as const,
    isStale: true,
    lastSyncedAt: snapshot.generatedAt ?? null,
  };
}

async function loadLegacyRecords() {
  return {
    records: await loadLegacyExerciseLibraryRecords(),
    source: 'legacy' as const,
    isStale: true,
    lastSyncedAt: null,
  };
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

async function fetchWithTimeout(url: string) {
  const controller = new AbortController();
  const timeoutId = globalThis.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  // Web and native both go through our proxy (DEBT-054). On native, apiUrl()
  // points it at the deployed origin, since native has no /api of its own.
  const fetchUrl = apiUrl(`/api/proxy-wger?url=${encodeURIComponent(url)}`);

  try {
    const response = await fetch(fetchUrl, {
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
      },
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    return (await response.json()) as WgerExerciseInfoPage;
  } finally {
    globalThis.clearTimeout(timeoutId);
  }
}

function assertPageShape(page: unknown): WgerExerciseInfoPage {
  if (!isRecord(page) || !Array.isArray(page.results) || typeof page.count !== 'number') {
    throw new Error('Unexpected wger response shape');
  }
  return page as unknown as WgerExerciseInfoPage;
}

/** One retry for a page that failed: a single network blip should not sink the whole sync. */
async function fetchPageWithRetry(url: string) {
  try {
    return assertPageShape(await fetchWithTimeout(url));
  } catch {
    await new Promise((resolve) => globalThis.setTimeout(resolve, PAGE_RETRY_DELAY_MS));
    return assertPageShape(await fetchWithTimeout(url));
  }
}

/**
 * The whole wger catalog. The first page tells us the total, then the remaining
 * pages are fetched a few at a time (instead of one after another) and put back in
 * order. Any page that still fails after one retry fails the sync, so a partial
 * catalog is never used.
 */
export async function fetchAllWgerExercises() {
  const firstUrl = `${WGER_API_URL}?limit=${DEFAULT_PAGE_SIZE}`;
  const firstPage = assertPageShape(await fetchWithTimeout(firstUrl));

  // Pages are requested by offset below, but a pagination link pointing anywhere
  // other than wger still means the response cannot be trusted.
  const nextUrl = normalizeNextPageUrl(firstPage.next, firstUrl);

  const expectedCount = firstPage.count;
  // No next link means wger says this was the last page; if records are missing the
  // check below rejects it. Otherwise step by the offset wger put in its own next
  // link (it may cap the page size below what was asked), else by the size we asked for.
  const offsets: number[] = [];
  if (nextUrl) {
    const nextOffset = Number(new URL(nextUrl).searchParams.get('offset'));
    const step = Number.isInteger(nextOffset) && nextOffset > 0 ? nextOffset : DEFAULT_PAGE_SIZE;
    for (let offset = step; offset < expectedCount; offset += step) offsets.push(offset);
  }

  if (offsets.length + 1 > MAX_PAGE_COUNT) {
    throw new Error('wger pagination did not complete before the page limit');
  }

  const otherPages = await mapWithConcurrency(offsets, PAGE_CONCURRENCY, (offset) =>
    fetchPageWithRetry(`${WGER_API_URL}?limit=${DEFAULT_PAGE_SIZE}&offset=${offset}`)
  );

  const results: WgerExerciseInfoRecord[] = [firstPage, ...otherPages].flatMap((page) => page.results);

  if (results.length < expectedCount) {
    throw new Error('wger pagination completed with fewer records than expected');
  }

  return results;
}

function normalizeLivePayload(records: WgerExerciseInfoRecord[]) {
  const syncedAt = new Date().toISOString();
  return records.map((record) => normalizeWgerExercise(record, syncedAt));
}

export async function loadExerciseLibrary(): Promise<ExerciseLibraryState> {
  if (loadPromise) return loadPromise;

  loadPromise = Promise.resolve().then(async () => {
    const metadataState = resolveBootExerciseLibraryState();
    // Device cache of the last live sync: skips the snapshot download, and the
    // live crawl too while it is fresh. Null on any problem (never throws).
    const cachedCatalog = await readCatalogCache();
    const bootState = cachedCatalog
      ? {
          records: cachedCatalog.records,
          source: 'live' as const,
          isStale: cachedCatalog.isStale,
          lastSyncedAt: cachedCatalog.lastSyncedAt,
        }
      : metadataState;

    setState({
      records: bootState.records,
      source: bootState.source,
      isStale: bootState.isStale,
      lastSyncedAt: bootState.lastSyncedAt,
      syncStatus: bootState.records.length > 0 ? 'ready' : 'loading',
      error: null,
    });

    let resolvedState: ExerciseLibraryState = currentState;

    if (bootState.records.length === 0) {
      try {
        const snapshotState = await loadSnapshotRecords();
        resolvedState = {
          records: snapshotState.records,
          source: snapshotState.source,
          isStale: snapshotState.isStale,
          lastSyncedAt: snapshotState.lastSyncedAt,
          syncStatus: 'ready',
          error: null,
        };
      } catch (snapshotError) {
        const legacyState = await loadLegacyRecords();
        resolvedState = {
          records: legacyState.records,
          source: legacyState.source,
          isStale: legacyState.isStale,
          lastSyncedAt: legacyState.lastSyncedAt,
          syncStatus: 'ready',
          error:
            snapshotError instanceof Error
              ? snapshotError.message
              : 'Failed to load snapshot asset',
        };
      }

      setState(resolvedState);

      if (resolvedState.records.length > 0) {
        persistLastKnownGood(
          resolvedState.records,
          resolvedState.source,
          resolvedState.lastSyncedAt
        );
      }
    }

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
      const results = await fetchAllWgerExercises();
      const normalizedRecords = normalizeLivePayload(results);

      if (!validateNormalizedRecords(normalizedRecords, MINIMUM_RECORD_COUNT)) {
        throw new Error('Live exercise catalog did not pass validation');
      }

      const syncedAt = normalizedRecords[0]?.lastSyncedAt ?? new Date().toISOString();
      // Unchanged exercises keep their existing objects, so nothing on screen
      // re-renders or jumps because a background refresh landed.
      const records = reuseUnchangedRecords(currentState.records, normalizedRecords) as ExerciseLibraryRecord[];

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
