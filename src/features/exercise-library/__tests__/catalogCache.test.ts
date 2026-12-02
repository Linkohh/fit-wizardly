import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  CATALOG_CACHE_SCHEMA_VERSION,
  CATALOG_CACHE_SNAPSHOT_VERSION,
  CATALOG_CACHE_TTL_MS,
  clearCatalogCache,
  parseCatalogCacheEntry,
  readCatalogCache,
  setCatalogCacheBackendForTests,
  writeCatalogCache,
} from '../catalogCache';
import type { ExerciseLibraryRecord } from '../types';

function buildRecord(index: number): ExerciseLibraryRecord {
  return {
    id: `wger:${index}`,
    source: 'wger',
    sourceId: index,
    sourceUuid: `uuid-${index}`,
    slug: `exercise-${index}`,
    name: `Exercise ${index}`,
    description: 'Test exercise.',
    category: { id: 'strength', name: 'Strength', slug: 'strength' },
    primaryMuscles: ['Chest'],
    secondaryMuscles: [],
    equipment: ['Bodyweight'],
    imageUrl: null,
    imageUrls: [],
    licenseInfo: null,
    aliases: [],
    localizedContent: {},
    searchText: `exercise ${index}`,
    lastSyncedAt: '2025-01-03T00:00:00.000Z',
  };
}

const records = (count: number) => Array.from({ length: count }, (_, index) => buildRecord(index + 1));

function entry(overrides: Record<string, unknown> = {}) {
  return {
    schemaVersion: CATALOG_CACHE_SCHEMA_VERSION,
    snapshotVersion: CATALOG_CACHE_SNAPSHOT_VERSION,
    storedAt: new Date().toISOString(),
    lastSyncedAt: '2025-01-03T00:00:00.000Z',
    records: records(250),
    ...overrides,
  };
}

describe('catalogCache (IndexedDB)', () => {
  beforeEach(async () => {
    setCatalogCacheBackendForTests(undefined);
    await clearCatalogCache();
  });

  afterEach(() => {
    vi.useRealTimers();
    setCatalogCacheBackendForTests(undefined);
  });

  it('round-trips the catalog through IndexedDB as fresh data', async () => {
    expect(await readCatalogCache()).toBeNull();

    expect(await writeCatalogCache(records(250), '2025-01-03T00:00:00.000Z')).toBe(true);
    const cached = await readCatalogCache();

    expect(cached?.records).toHaveLength(250);
    expect(cached?.lastSyncedAt).toBe('2025-01-03T00:00:00.000Z');
    expect(cached?.isStale).toBe(false);
  });

  it('clears the cache on request', async () => {
    await writeCatalogCache(records(250), null);
    await clearCatalogCache();

    expect(await readCatalogCache()).toBeNull();
  });

  it('returns null, and removes the entry, when the stored value is corrupt', async () => {
    const stored = new Map<string, unknown>([['k', 'not an object']]);
    const clear = vi.fn(async () => {
      stored.clear();
    });
    setCatalogCacheBackendForTests({
      get: async () => stored.get('k'),
      set: async () => undefined,
      clear,
    });

    expect(await readCatalogCache()).toBeNull();
    expect(clear).toHaveBeenCalled();
  });

  it('never throws when the backend fails', async () => {
    setCatalogCacheBackendForTests({
      get: async () => {
        throw new Error('boom');
      },
      set: async () => {
        throw new Error('quota');
      },
      clear: async () => {
        throw new Error('boom');
      },
    });

    expect(await readCatalogCache()).toBeNull();
    expect(await writeCatalogCache(records(250), null)).toBe(false);
    await expect(clearCatalogCache()).resolves.toBeUndefined();
  });

  it('gives up on a hung IndexedDB instead of blocking boot', async () => {
    vi.useFakeTimers();
    setCatalogCacheBackendForTests({
      get: () => new Promise(() => undefined),
      set: async () => undefined,
      clear: async () => undefined,
    });

    const pending = readCatalogCache();
    await vi.advanceTimersByTimeAsync(2000);

    expect(await pending).toBeNull();
  });

  it('reports no cache when IndexedDB is unavailable', async () => {
    setCatalogCacheBackendForTests(null);

    expect(await readCatalogCache()).toBeNull();
    expect(await writeCatalogCache(records(250), null)).toBe(false);
  });
});

describe('parseCatalogCacheEntry', () => {
  const now = Date.parse('2025-02-01T00:00:00.000Z');

  it('accepts a valid entry and marks it stale only after the TTL', () => {
    const fresh = parseCatalogCacheEntry(
      entry({ storedAt: new Date(now - CATALOG_CACHE_TTL_MS + 60_000).toISOString() }),
      now
    );
    const old = parseCatalogCacheEntry(
      entry({ storedAt: new Date(now - CATALOG_CACHE_TTL_MS - 60_000).toISOString() }),
      now
    );

    expect(fresh?.isStale).toBe(false);
    expect(old?.isStale).toBe(true);
    expect(old?.records).toHaveLength(250);
  });

  it.each([
    ['an older schema version', { schemaVersion: 0 }],
    ['a different snapshot version', { snapshotVersion: 'v0' }],
    ['a missing storedAt', { storedAt: undefined }],
    ['an unparseable storedAt', { storedAt: 'yesterday-ish' }],
    ['a storedAt in the future (clock change)', { storedAt: new Date(now + 3_600_000).toISOString() }],
    ['records that are not an array', { records: 'nope' }],
    ['too few records', { records: records(50) }],
  ])('rejects %s', (_label, overrides) => {
    expect(parseCatalogCacheEntry(entry(overrides), now)).toBeNull();
  });

  it('rejects non-object values', () => {
    expect(parseCatalogCacheEntry(null, now)).toBeNull();
    expect(parseCatalogCacheEntry('x', now)).toBeNull();
    expect(parseCatalogCacheEntry([], now)).toBeNull();
  });

  it('drops malformed records but keeps the rest', () => {
    const mixed = [...records(250), { id: 5 }, null, 'junk', { ...buildRecord(999), primaryMuscles: 'Chest' }];
    const parsed = parseCatalogCacheEntry(entry({ records: mixed, storedAt: new Date(now).toISOString() }), now);

    expect(parsed?.records).toHaveLength(250);
  });

  it('rejects the entry when dropping malformed records leaves too few', () => {
    const mostlyBad = [...records(150), ...Array.from({ length: 150 }, () => ({ id: 1 }))];

    expect(parseCatalogCacheEntry(entry({ records: mostlyBad, storedAt: new Date(now).toISOString() }), now)).toBeNull();
  });
});
