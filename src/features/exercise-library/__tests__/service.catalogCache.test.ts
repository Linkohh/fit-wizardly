import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  CATALOG_CACHE_SCHEMA_VERSION,
  CATALOG_CACHE_SNAPSHOT_VERSION,
  CATALOG_CACHE_TTL_MS,
  setCatalogCacheBackendForTests,
  type CatalogCacheBackend,
} from '../catalogCache';
import {
  getExerciseLibraryState,
  loadExerciseLibrary,
  resetExerciseCatalogCache,
  resetExerciseLibraryServiceForTests,
  syncExerciseLibrary,
} from '../service';
import type { ExerciseLibraryRecord, WgerExerciseInfoRecord } from '../types';

vi.mock('@/lib/platform', () => ({
  isNativeApp: vi.fn(() => false),
}));

const fetchMock = vi.fn<typeof fetch>();

function setNavigatorOnline(value: boolean) {
  Object.defineProperty(window.navigator, 'onLine', { configurable: true, value });
}

function buildRecord(index: number, name = `Cached Exercise ${index}`): ExerciseLibraryRecord {
  return {
    id: `wger:${index}`,
    source: 'wger',
    sourceId: index,
    sourceUuid: `uuid-${index}`,
    slug: `exercise-${index}`,
    name,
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
    searchText: name.toLowerCase(),
    lastSyncedAt: '2025-01-03T00:00:00.000Z',
  };
}

function buildWgerRecord(id: number): WgerExerciseInfoRecord {
  return {
    id,
    uuid: `uuid-${id}`,
    created: '2025-01-01T00:00:00.000Z',
    last_update: '2025-01-01T00:00:00.000Z',
    last_update_global: '2025-01-01T00:00:00.000Z',
    category: { id: 10, name: 'Strength' },
    muscles: [],
    muscles_secondary: [],
    equipment: [],
    license: null,
    license_author: null,
    images: [],
    translations: [
      {
        id,
        uuid: `translation-${id}`,
        name: `Live Exercise ${id}`,
        exercise: id,
        description: '',
        created: '2025-01-01T00:00:00.000Z',
        language: 2,
        aliases: [],
        notes: [],
        license: null,
        license_title: '',
        license_object_url: '',
        license_author: null,
        license_author_url: '',
        license_derivative_source_url: '',
        author_history: [],
      },
    ],
    variations: null,
    videos: [],
    author_history: [],
    total_authors_history: [],
  };
}

const json = (body: unknown) =>
  Promise.resolve(
    new Response(JSON.stringify(body), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    })
  );

function memoryBackend(initial?: unknown) {
  let stored: unknown = initial;
  const backend: CatalogCacheBackend = {
    get: async () => stored,
    set: async (entry) => {
      stored = entry;
    },
    clear: async () => {
      stored = undefined;
    },
  };
  return { backend, read: () => stored as { records: ExerciseLibraryRecord[] } | undefined };
}

function cacheEntry(ageMs: number, overrides: Record<string, unknown> = {}) {
  return {
    schemaVersion: CATALOG_CACHE_SCHEMA_VERSION,
    snapshotVersion: CATALOG_CACHE_SNAPSHOT_VERSION,
    storedAt: new Date(Date.now() - ageMs).toISOString(),
    lastSyncedAt: '2025-01-03T00:00:00.000Z',
    records: Array.from({ length: 250 }, (_, index) => buildRecord(index + 1)),
    ...overrides,
  };
}

const snapshotPayload = {
  generatedAt: '2025-01-03T00:00:00.000Z',
  records: Array.from({ length: 205 }, (_, index) => buildRecord(index + 1, `Snapshot Exercise ${index + 1}`)),
};

const urlOf = (input: Parameters<typeof fetch>[0]) =>
  input instanceof Request ? input.url : input.toString();
const calledUrls = () => fetchMock.mock.calls.map(([input]) => urlOf(input));

describe('exercise library boot from the device catalog cache', () => {
  beforeEach(() => {
    resetExerciseLibraryServiceForTests();
    window.localStorage.clear();
    setNavigatorOnline(true);
    fetchMock.mockReset();
    fetchMock.mockImplementation((input) =>
      urlOf(input).includes('wger-snapshot') ? json(snapshotPayload) : json({ count: 0, next: null, previous: null, results: [] })
    );
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    resetExerciseLibraryServiceForTests();
    setCatalogCacheBackendForTests(undefined);
    window.localStorage.clear();
    vi.unstubAllGlobals();
  });

  it.each([{ records: [] }, { records: [{ id: 'broken' }] }])(
    'falls back to bundled curated exercises for a damaged snapshot %j',
    async (snapshot) => {
      setNavigatorOnline(false);
      setCatalogCacheBackendForTests(memoryBackend().backend);
      const curated = { ...buildRecord(1, 'Curated exercise'), category: 'strength' };
      fetchMock
        .mockImplementationOnce(() => json(snapshot))
        .mockImplementationOnce(() => json([curated]));

      const state = await loadExerciseLibrary();

      expect(state).toMatchObject({ source: 'legacy', syncStatus: 'ready' });
      expect(state.records.map((record) => record.name)).toEqual(['Curated exercise']);
      expect(fetchMock).toHaveBeenCalledTimes(2);
    }
  );

  it('reports both offline assets failing and retries the next load', async () => {
    setNavigatorOnline(false);
    setCatalogCacheBackendForTests(memoryBackend().backend);
    fetchMock
      .mockRejectedValueOnce(new Error('Snapshot unavailable'))
      .mockRejectedValueOnce(new Error('Legacy unavailable'));

    const failed = await loadExerciseLibrary();
    expect(failed).toMatchObject({ syncStatus: 'error', records: [] });
    expect(failed.error).toMatch(/snapshot unavailable.*legacy unavailable/i);

    const retry = await loadExerciseLibrary();
    expect(retry).toMatchObject({ source: 'snapshot', syncStatus: 'ready', error: null });
    expect(retry.records).toHaveLength(snapshotPayload.records.length);
  });

  it('retains the last working catalog if both bundled assets are empty', async () => {
    setNavigatorOnline(false);
    setCatalogCacheBackendForTests(memoryBackend().backend);
    const previous = await loadExerciseLibrary();
    fetchMock
      .mockImplementationOnce(() => json({ records: [] }))
      .mockImplementationOnce(() => json([]));

    const state = await loadExerciseLibrary();

    expect(state.syncStatus).toBe('error');
    expect(state.records).toBe(previous.records);
  });

  it('serves a fresh cache with no network at all', async () => {
    setCatalogCacheBackendForTests(memoryBackend(cacheEntry(60_000)).backend);

    const state = await loadExerciseLibrary();
    await new Promise((resolve) => setTimeout(resolve, 20));

    expect(state.source).toBe('live');
    expect(state.isStale).toBe(false);
    expect(state.records).toHaveLength(250);
    expect(state.records[0].name).toBe('Cached Exercise 1');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('shows a stale cache immediately, then refreshes in the background', async () => {
    setCatalogCacheBackendForTests(memoryBackend(cacheEntry(CATALOG_CACHE_TTL_MS + 60_000)).backend);

    const state = await loadExerciseLibrary();

    expect(state.source).toBe('live');
    expect(state.isStale).toBe(true);
    expect(state.records).toHaveLength(250);
    // The snapshot is not downloaded; only the background live sync runs.
    await vi.waitFor(() => expect(calledUrls().some((url) => url.includes('/api/proxy-wger'))).toBe(true));
    expect(calledUrls().some((url) => url.includes('wger-snapshot'))).toBe(false);
  });

  it('keeps the cached records when the background refresh fails', async () => {
    setCatalogCacheBackendForTests(memoryBackend(cacheEntry(CATALOG_CACHE_TTL_MS + 60_000)).backend);
    fetchMock.mockRejectedValue(new Error('offline'));

    await loadExerciseLibrary();
    await vi.waitFor(() => expect(getExerciseLibraryState().syncStatus).toBe('error'));

    expect(getExerciseLibraryState().records).toHaveLength(250);
    expect(getExerciseLibraryState().source).toBe('live');
  });

  it.each([
    ['an older schema version', { schemaVersion: 0 }],
    ['a different snapshot version', { snapshotVersion: 'v0' }],
    ['too few valid records', { records: [buildRecord(1)] }],
  ])('ignores a cache with %s and falls back to the snapshot', async (_label, overrides) => {
    const { backend, read } = memoryBackend(cacheEntry(60_000, overrides));
    setCatalogCacheBackendForTests(backend);
    setNavigatorOnline(false);

    const state = await loadExerciseLibrary();

    expect(state.source).toBe('snapshot');
    expect(state.records[0].name).toBe('Snapshot Exercise 1');
    expect(calledUrls().some((url) => url.includes('wger-snapshot'))).toBe(true);
    expect(read()).toBeUndefined(); // the unusable entry was removed
  });

  it('writes the catalog to the device cache after a successful live sync', async () => {
    const { backend, read } = memoryBackend();
    setCatalogCacheBackendForTests(backend);
    setNavigatorOnline(false);
    await loadExerciseLibrary();
    expect(read()).toBeUndefined();

    fetchMock.mockImplementation(() =>
      json({
        count: 210,
        next: null,
        previous: null,
        results: Array.from({ length: 210 }, (_, index) => buildWgerRecord(index + 1)),
      })
    );

    const result = await syncExerciseLibrary({ force: true });

    expect(result?.source).toBe('live');
    await vi.waitFor(() => expect(read()?.records).toHaveLength(210));
  });

  it('rebuilds from the snapshot and a live sync after the cache is reset', async () => {
    const { backend, read } = memoryBackend(cacheEntry(60_000));
    setCatalogCacheBackendForTests(backend);
    await loadExerciseLibrary();

    fetchMock.mockImplementation((input) =>
      urlOf(input).includes('wger-snapshot')
        ? json(snapshotPayload)
        : json({
            count: 210,
            next: null,
            previous: null,
            results: Array.from({ length: 210 }, (_, index) => buildWgerRecord(index + 1)),
          })
    );

    await resetExerciseCatalogCache();

    expect(getExerciseLibraryState().records[0].name).toBe('Live Exercise 1');
    await vi.waitFor(() => expect(read()?.records[0].name).toBe('Live Exercise 1'));
  });
});
