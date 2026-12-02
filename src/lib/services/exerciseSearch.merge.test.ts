import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  loadExerciseLibrary,
  resetExerciseLibraryServiceForTests,
} from '@/features/exercise-library/service';
import { WGER_SNAPSHOT_FILE } from '@/features/exercise-library/snapshotVersion';
import type { ExerciseLibraryRecord } from '@/features/exercise-library/types';
import { apiCache } from '@/lib/offlineSupport';
import { searchPrimary } from './exerciseSearch';

const fetchMock = vi.fn<typeof fetch>();

function record(id: number, name: string): ExerciseLibraryRecord {
  return {
    id: `wger:${id}`,
    source: 'wger',
    sourceId: id,
    sourceUuid: `uuid-${id}`,
    slug: `exercise-${id}`,
    name,
    description: '',
    category: { id: 'strength', name: 'Strength', slug: 'strength' },
    primaryMuscles: ['Chest'],
    secondaryMuscles: [],
    equipment: ['Barbell'],
    imageUrl: null,
    imageUrls: [],
    licenseInfo: null,
    aliases: [],
    localizedContent: {},
    searchText: name.toLowerCase(),
    lastSyncedAt: '2026-03-15T17:08:40.000Z',
  };
}

const json = (body: unknown) =>
  Promise.resolve(new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } }));

const wgerLive = (names: string[]) =>
  json({
    count: names.length,
    next: null,
    previous: null,
    results: names.map((name, index) => ({
      id: 900 + index,
      name,
      description: '',
      muscles: [],
      muscles_secondary: [],
      equipment: [],
      translations: [],
    })),
  });

const decoded = (input: unknown) => decodeURIComponent(String(input));
const liveCalls = () => fetchMock.mock.calls.filter(([input]) => decoded(input).includes('/exerciseinfo/?search='));

async function loadCatalog(records: ExerciseLibraryRecord[]) {
  fetchMock.mockImplementation((input) =>
    decoded(input).includes(WGER_SNAPSHOT_FILE)
      ? json({ generatedAt: '2026-03-15T17:08:40.000Z', records })
      : Promise.reject(new Error('Unexpected request'))
  );
  await loadExerciseLibrary();
}

describe('searchPrimary: catalog plus live results', () => {
  beforeEach(() => {
    resetExerciseLibraryServiceForTests();
    window.localStorage.clear();
    apiCache.clear();
    Object.defineProperty(window.navigator, 'onLine', { configurable: true, value: false });
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.useRealTimers();
    resetExerciseLibraryServiceForTests();
    window.localStorage.clear();
    vi.unstubAllGlobals();
  });

  it('makes no live request when the catalog has plenty of matches', async () => {
    await loadCatalog(Array.from({ length: 6 }, (_, i) => record(i + 1, `Press Variation ${i + 1}`)));
    fetchMock.mockClear();

    const result = await searchPrimary('press');

    expect(result.source).toBe('catalog');
    expect(result.results).toHaveLength(6);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('adds live results after a few catalog matches, without duplicating names', async () => {
    await loadCatalog([record(1, 'Leg Press'), record(2, 'Seated Leg Press')]);
    fetchMock.mockImplementation((input) =>
      decoded(input).includes('/exerciseinfo/?search=leg%20press')
        ? wgerLive(['Leg Press', 'Single Leg Press Machine'])
        : Promise.reject(new Error('Unexpected request'))
    );

    const result = await searchPrimary('leg press');

    expect(result.source).toBe('catalog');
    expect(result.results.map((item) => item.name)).toEqual([
      'Leg Press',
      'Seated Leg Press',
      'Single Leg Press Machine', // live extra; "Leg Press" was already listed
    ]);
    expect(result.results[2].source).toBe('wger');
  });

  it('shows catalog results when live top-up fails, with no warning', async () => {
    await loadCatalog([record(1, 'Leg Press')]);
    fetchMock.mockImplementation(() => Promise.reject(new Error('offline')));

    const result = await searchPrimary('leg press');

    expect(result.results.map((item) => item.name)).toEqual(['Leg Press']);
    expect(result.warning).toBeUndefined();
    expect(result.hasEmptyResults).toBe(false);
  });

  it('does not make the user wait long for a slow live top-up', async () => {
    await loadCatalog([record(1, 'Leg Press')]);
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    fetchMock.mockImplementation(() => new Promise<Response>(() => undefined)); // never answers

    const pending = searchPrimary('leg press');
    await vi.advanceTimersByTimeAsync(1200);
    const result = await pending;

    expect(result.results.map((item) => item.name)).toEqual(['Leg Press']);
  });

  it('skips the live top-up for very short queries', async () => {
    await loadCatalog([record(1, 'Row')]);
    fetchMock.mockClear();

    const result = await searchPrimary('ro');

    expect(result.results.map((item) => item.name)).toEqual(['Row']);
    expect(liveCalls()).toHaveLength(0);
  });

  it('finds an exercise despite a typo, using the ranked index', async () => {
    await loadCatalog([record(1, 'Barbell Row'), record(2, 'Bench Press')]);
    fetchMock.mockImplementation(() => Promise.reject(new Error('offline')));

    const result = await searchPrimary('benhc press');

    expect(result.results[0]).toEqual(expect.objectContaining({ name: 'Bench Press', source: 'catalog' }));
  });
});
