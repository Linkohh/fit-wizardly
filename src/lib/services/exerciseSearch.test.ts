import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  loadExerciseLibrary,
  resetExerciseLibraryServiceForTests,
} from '@/features/exercise-library/service';
import { searchPrimary } from './exerciseSearch';
import { apiCache } from '@/lib/offlineSupport';
import type { ExerciseLibraryRecord } from '@/features/exercise-library/types';
import { WGER_SNAPSHOT_FILE } from '@/features/exercise-library/snapshotVersion';

const fetchMock = vi.fn<typeof fetch>();

function setNavigatorOnline(value: boolean) {
  Object.defineProperty(window.navigator, 'onLine', {
    configurable: true,
    value,
  });
}

function buildRecord(overrides: Partial<ExerciseLibraryRecord> = {}): ExerciseLibraryRecord {
  return {
    id: 'wger:10',
    source: 'wger',
    sourceId: 10,
    sourceUuid: 'uuid-10',
    slug: 'leg-press-10',
    name: 'Leg Press',
    description: 'Press through the platform with control.',
    category: {
      id: 'strength',
      name: 'Strength',
      slug: 'strength',
    },
    primaryMuscles: ['Quadriceps'],
    secondaryMuscles: ['Glutes'],
    equipment: ['Machine'],
    imageUrl: null,
    imageUrls: [],
    licenseInfo: null,
    aliases: [],
    localizedContent: {},
    searchText: 'leg press strength quadriceps glutes machine',
    lastSyncedAt: '2026-03-15T17:08:40.000Z',
    ...overrides,
  };
}

function createJsonResponse(body: unknown) {
  return Promise.resolve(
    new Response(JSON.stringify(body), {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
      },
    })
  );
}

describe('exercise search', () => {
  beforeEach(() => {
    resetExerciseLibraryServiceForTests();
    window.localStorage.clear();
    apiCache.clear();
    setNavigatorOnline(false);
    fetchMock.mockReset();
    fetchMock.mockImplementation((input) => {
      const url = decodeURIComponent(String(input));
      if (url.includes(WGER_SNAPSHOT_FILE)) {
        return createJsonResponse({
          generatedAt: '2026-03-15T17:08:40.000Z',
          records: [buildRecord()],
        });
      }

      return Promise.reject(new Error('Load failed'));
    });
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    resetExerciseLibraryServiceForTests();
    window.localStorage.clear();
    vi.unstubAllGlobals();
  });

  it('returns matching local catalog exercises when live wger search fails', async () => {
    await loadExerciseLibrary();

    const result = await searchPrimary('Leg');

    expect(result.source).toBe('catalog');
    expect(result.warning).toBeUndefined();
    expect(result.hasEmptyResults).toBe(false);
    expect(result.results).toEqual([
      expect.objectContaining({
        id: 'wger:10',
        name: 'Leg Press',
        source: 'catalog',
      }),
    ]);
  });

  it('keeps short searches local even without catalog matches', async () => {
    await loadExerciseLibrary();
    fetchMock.mockClear();

    const result = await searchPrimary('zz');
    expect(result.hasEmptyResults).toBe(true);
    expect(result.warning).toBeUndefined();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('uses API Ninjas, and never wger, when the local catalog has no match', async () => {
    fetchMock.mockImplementation((input) => {
      const url = decodeURIComponent(String(input));
      if (url.includes(WGER_SNAPSHOT_FILE)) {
        return createJsonResponse({
          generatedAt: '2026-03-15T17:08:40.000Z',
          records: [],
        });
      }

      if (url.includes('proxy-wger') || url.includes('wger.de')) {
        throw new Error('wger cannot search by text; it must not be asked');
      }

      if (url.includes('/api/exercise-search-ninjas?name=press')) {
        return createJsonResponse({
          results: [
            {
              id: 'api-ninjas:dumbbell-press',
              name: 'Dumbbell Press',
              targetMuscles: ['shoulders'],
              equipment: ['dumbbell'],
              difficulty: 'intermediate',
              description: 'Press dumbbells overhead with control.',
              source: 'api-ninjas',
            },
          ],
        });
      }

      return Promise.reject(new Error(`Unexpected request: ${url}`));
    });

    const result = await searchPrimary('press');

    expect(result.source).toBe('api-ninjas');
    expect(result.hasEmptyResults).toBe(false);
    expect(result.results).toEqual([
      expect.objectContaining({
        id: 'api-ninjas:dumbbell-press',
        source: 'api-ninjas',
      }),
    ]);
  });

  it('returns the existing fallback warning when all live providers fail', async () => {
    fetchMock.mockImplementation((input) => {
      const url = decodeURIComponent(String(input));
      if (url.includes(WGER_SNAPSHOT_FILE)) {
        return createJsonResponse({
          generatedAt: '2026-03-15T17:08:40.000Z',
          records: [],
        });
      }

      return Promise.reject(new Error('Live provider failed'));
    });

    const result = await searchPrimary('unknown movement');

    expect(result.source).toBe('catalog-fallback');
    expect(result.hasEmptyResults).toBe(true);
    expect(result.warning).toMatch(/offline catalog remains available/i);
  });
});
