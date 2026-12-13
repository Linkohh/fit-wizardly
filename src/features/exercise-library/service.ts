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
import {
  isWgerCatalogUrl,
  WGER_API_URL,
  WGER_MAX_PAGES,
  WGER_PAGE_SIZE,
} from '@/lib/services/api/wgerCatalog';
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
/** Pages fetched at the same time after the first. Kind to wger and to our function limits. */
const PAGE_CONCURRENCY = 3;
const PAGE_RETRY_DELAY_MS = 500;
const REQUEST_TIMEOUT_MS = 12000;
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

  if (!isWgerCatalogUrl(parsed)) {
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

async function loadBundledCatalog(previous: ExerciseLibraryState): Promise<ExerciseLibraryState> {
  try {
    return { ...(await loadSnapshotRecords()), syncStatus: 'ready', error: null };
  } catch (snapshotError) {
    const reason = snapshotError instanceof Error ? snapshotError.message : 'Snapshot unavailable';
    try {
      const records = await loadLegacyExerciseLibraryRecords();
      if (!records.length) throw new Error('Legacy catalog is empty');
      return { ...EMPTY_STATE, records, source: 'legacy', syncStatus: 'ready', error: reason };
    } catch (legacyError) {
      const detail = legacyError instanceof Error ? legacyError.message : 'Legacy catalog unavailable';
      return { ...previous, syncStatus: 'error', error: `${reason}. ${detail}` };
    }
  }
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
  if (
    !isRecord(page) ||
    !Array.isArray(page.results) ||
    typeof page.count !== 'number' ||
    !Number.isSafeInteger(page.count) ||
    page.count < 0 ||
    page.results.length > page.count ||
    (page.next !== null && typeof page.next !== 'string')
  ) {
    throw new Error('Unexpected wger response shape');
  }
  if (page.count > WGER_MAX_PAGES * WGER_PAGE_SIZE) {
    throw new Error('wger pagination did not complete before the page limit');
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

function getPageOffsets(firstPage: WgerExerciseInfoPage, firstUrl: string) {
  const nextUrl = normalizeNextPageUrl(firstPage.next, firstUrl);
  if (!nextUrl) return [];

  // wger may cap the requested page size. Check its effective page count before allocation.
  const offset = Number(new URL(nextUrl).searchParams.get('offset'));
  const step = Number.isSafeInteger(offset) && offset > 0 ? offset : WGER_PAGE_SIZE;
  const pageCount = Math.ceil(firstPage.count / step);
  if (pageCount > WGER_MAX_PAGES) {
    throw new Error('wger pagination did not complete before the page limit');
  }
  return Array.from({ length: pageCount - 1 }, (_, index) => (index + 1) * step);
}

/** Fetch bounded batches in order. Never replace a good catalog with a partial or shifting one. */
export async function fetchAllWgerExercises() {
  const firstUrl = `${WGER_API_URL}?limit=${WGER_PAGE_SIZE}`;
  const firstPage = assertPageShape(await fetchWithTimeout(firstUrl));
  const offsets = getPageOffsets(firstPage, firstUrl);
  const otherPages = await mapWithConcurrency(offsets, PAGE_CONCURRENCY, (offset) =>
    fetchPageWithRetry(`${WGER_API_URL}?limit=${WGER_PAGE_SIZE}&offset=${offset}`)
  );

  const results = [firstPage, ...otherPages].flatMap((page) => page.results);
  if (results.length < firstPage.count) {
    throw new Error('wger pagination completed with fewer records than expected');
  }
  const changedCount = otherPages.some((page) => page.count !== firstPage.count);
  if (results.length !== firstPage.count || changedCount) {
    throw new Error('wger catalog count changed during pagination');
  }
  const ids = results.map((record) => record?.id);
  if (ids.some((id) => !Number.isSafeInteger(id) || id <= 0) || new Set(ids).size !== ids.length) {
    throw new Error('wger catalog contains invalid or duplicate exercise IDs');
  }

  return results;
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
