import { validateNormalizedRecords } from './normalize';
import { WGER_SNAPSHOT_HASH } from './snapshotVersion';
import type { ExerciseLibraryRecord } from './types';

/**
 * Device cache for the live-synced exercise catalog.
 *
 * Why it exists: the live sync downloads the whole wger catalog (several
 * sequential proxy calls). Without this, every page load repeated that work
 * because only metadata was persisted.
 *
 * This is a disposable cache, not user data. It lives in its own IndexedDB
 * database, apart from the user-data store, and can always be rebuilt from the
 * bundled snapshot plus a live sync. Every failure path degrades to "no cache"
 * and never throws (same stance as planStore.persistence.ts, ADR 11).
 *
 * Safety rules:
 * - Entries are versioned (schema and bundled-snapshot version). A mismatch
 *   discards the entry, so a format change can never read old data wrongly.
 * - Records are validated one by one on read. Bad ones are dropped, and if too
 *   few good ones remain the whole entry is discarded.
 * - A hung or missing IndexedDB cannot block boot: reads give up after a short
 *   timeout and the app falls back to the bundled snapshot.
 */

export const CATALOG_CACHE_SCHEMA_VERSION = 1;
/** The bundled snapshot's content hash: a new snapshot invalidates old caches by itself. */
export const CATALOG_CACHE_SNAPSHOT_VERSION: string = WGER_SNAPSHOT_HASH;
/** Younger than this: serve from cache and skip the network. Older: serve, then refresh. */
export const CATALOG_CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000;

const DATABASE_NAME = 'fitwizard-cache';
const STORE_NAME = 'exercise-catalog';
const ENTRY_KEY = 'live-catalog';
const READ_TIMEOUT_MS = 1500;
const MINIMUM_VALID_RECORDS = 200;

interface CatalogCacheEntry {
  schemaVersion: number;
  snapshotVersion: string;
  storedAt: string;
  lastSyncedAt: string | null;
  records: ExerciseLibraryRecord[];
}

export interface CachedCatalog {
  records: ExerciseLibraryRecord[];
  lastSyncedAt: string | null;
  storedAt: string;
  /** True when older than the TTL: show it now, refresh in the background. */
  isStale: boolean;
}

/** Minimal key-value backend, so tests can swap in memory. */
export interface CatalogCacheBackend {
  get(): Promise<unknown>;
  set(entry: CatalogCacheEntry): Promise<void>;
  clear(): Promise<void>;
}

function createIndexedDbBackend(): CatalogCacheBackend | null {
  if (typeof indexedDB === 'undefined') return null;

  let storePromise: Promise<ReturnType<typeof import('idb-keyval').createStore>> | null = null;
  const getStore = () => {
    storePromise ??= import('idb-keyval').then(({ createStore }) =>
      createStore(DATABASE_NAME, STORE_NAME)
    );
    return storePromise;
  };

  return {
    async get() {
      const [{ get }, store] = await Promise.all([import('idb-keyval'), getStore()]);
      return get(ENTRY_KEY, store);
    },
    async set(entry) {
      const [{ set }, store] = await Promise.all([import('idb-keyval'), getStore()]);
      await set(ENTRY_KEY, entry, store);
    },
    async clear() {
      const [{ del }, store] = await Promise.all([import('idb-keyval'), getStore()]);
      await del(ENTRY_KEY, store);
    },
  };
}

let backendOverride: CatalogCacheBackend | null | undefined;
let defaultBackend: CatalogCacheBackend | null | undefined;

function getBackend(): CatalogCacheBackend | null {
  if (backendOverride !== undefined) return backendOverride;
  defaultBackend ??= createIndexedDbBackend();
  return defaultBackend;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Pure check of a stored value. Returns a usable catalog or null. Never throws. */
export function parseCatalogCacheEntry(value: unknown, now = Date.now()): CachedCatalog | null {
  try {
    if (!isObject(value)) return null;
    if (value.schemaVersion !== CATALOG_CACHE_SCHEMA_VERSION) return null;
    if (value.snapshotVersion !== CATALOG_CACHE_SNAPSHOT_VERSION) return null;
    if (typeof value.storedAt !== 'string' || !Array.isArray(value.records)) return null;

    const storedAtMs = Date.parse(value.storedAt);
    // A timestamp in the future means the device clock moved. Don't trust the entry.
    if (Number.isNaN(storedAtMs) || storedAtMs > now + 60_000) return null;

    const records = (value.records as ExerciseLibraryRecord[]).filter(
      (record) => isObject(record) && validateNormalizedRecords([record], 1)
    );
    if (records.length < MINIMUM_VALID_RECORDS) return null;

    return {
      records,
      lastSyncedAt: typeof value.lastSyncedAt === 'string' ? value.lastSyncedAt : null,
      storedAt: value.storedAt,
      isStale: now - storedAtMs >= CATALOG_CACHE_TTL_MS,
    };
  } catch {
    return null;
  }
}

/** Reads the cached live catalog, or null when absent, invalid, slow or unavailable. */
export async function readCatalogCache(): Promise<CachedCatalog | null> {
  const backend = getBackend();
  if (!backend) return null;

  try {
    const value = await Promise.race([
      backend.get(),
      new Promise<null>((resolve) => globalThis.setTimeout(() => resolve(null), READ_TIMEOUT_MS)),
    ]);
    if (value === null || value === undefined) return null;

    const parsed = parseCatalogCacheEntry(value);
    if (!parsed) {
      // Unusable entry (old version, corrupt, too few records): remove it.
      void backend.clear().catch(() => undefined);
    }
    return parsed;
  } catch {
    return null;
  }
}

/** Stores the live catalog. Fire-and-forget safe: resolves false on any failure. */
export async function writeCatalogCache(
  records: ExerciseLibraryRecord[],
  lastSyncedAt: string | null
): Promise<boolean> {
  const backend = getBackend();
  if (!backend) return false;

  try {
    await backend.set({
      schemaVersion: CATALOG_CACHE_SCHEMA_VERSION,
      snapshotVersion: CATALOG_CACHE_SNAPSHOT_VERSION,
      storedAt: new Date().toISOString(),
      lastSyncedAt,
      records,
    });
    return true;
  } catch {
    // Quota or private-mode failure: keep working from memory.
    return false;
  }
}

/** Removes the cached catalog, so the next load rebuilds from snapshot and a live sync. */
export async function clearCatalogCache(): Promise<void> {
  try {
    await getBackend()?.clear();
  } catch {
    // Nothing to clear, or storage unavailable.
  }
}

export function setCatalogCacheBackendForTests(backend: CatalogCacheBackend | null | undefined) {
  backendOverride = backend;
  defaultBackend = undefined;
}
