import { applyEquipmentRules } from '@/lib/equipmentRules';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { syncExerciseLibrary } from '@/features/exercise-library/service';
import {
  getCachedExerciseDatabase,
  loadExerciseDatabase,
  resetExerciseRepositoryForTests,
} from '@/lib/exerciseRepository';
import type { Exercise, MuscleGroup } from '@/types/fitness';
import { LEGACY_EXERCISES_FILE, WGER_SNAPSHOT_FILE } from '@/features/exercise-library/snapshotVersion';

const fetchMock = vi.fn<typeof fetch>();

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

function readExerciseAsset<T>(filename: string) {
  const assetPath = join(process.cwd(), 'public', 'exercise-data', filename);
  return JSON.parse(readFileSync(assetPath, 'utf8')) as T;
}

function countPlannerCandidates(exercises: Exercise[], muscle: MuscleGroup) {
  return exercises.filter(
    (exercise) =>
      exercise.primaryMuscles.includes(muscle) ||
      exercise.secondaryMuscles.includes(muscle)
  ).length;
}

describe('exerciseRepository', () => {
  beforeEach(() => {
    resetExerciseRepositoryForTests();
    window.localStorage.clear();
    fetchMock.mockReset();
    fetchMock.mockImplementation((input) => {
      const url = String(input);
      if (url.includes('wger.de')) {
        return Promise.reject(new Error('offline'));
      }

      if (url.includes(LEGACY_EXERCISES_FILE)) {
        return createJsonResponse([
          {
            id: 'legacy_push_up',
            name: 'Push-Up',
            primaryMuscles: ['chest'],
            secondaryMuscles: ['triceps'],
            equipment: ['bodyweight'],
            patterns: ['horizontal_push'],
            contraindications: [],
            cues: ['Brace'],
            category: 'strength',
            difficulty: 'Beginner',
          },
          {
            id: 'legacy_dumbbell_row',
            name: 'Dumbbell Row',
            primaryMuscles: ['upper_back'],
            secondaryMuscles: ['lats', 'biceps'],
            equipment: ['dumbbells', 'bench'],
            patterns: ['horizontal_pull'],
            contraindications: [],
            cues: ['Pull the elbow back'],
            category: 'strength',
            difficulty: 'Intermediate',
          },
        ]);
      }

      return createJsonResponse({
        generatedAt: '2026-05-17T00:00:00.000Z',
        records: [
          {
            id: 'wger:100',
            source: 'wger',
            sourceId: 100,
            sourceUuid: 'exercise-uuid',
            slug: 'push-up-100',
            name: 'Push-Up',
            description: 'Brace hard.',
            category: { id: '11', name: 'Chest', slug: 'chest' },
            primaryMuscles: ['Chest'],
            secondaryMuscles: ['Triceps'],
            equipment: ['Bodyweight'],
            imageUrl: null,
            imageUrls: [],
            licenseInfo: null,
            aliases: [],
            localizedContent: {},
            searchText: 'push up chest triceps',
            lastSyncedAt: '2026-05-17T00:00:00.000Z',
          },
        ],
      });
    });
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    resetExerciseRepositoryForTests();
    window.localStorage.clear();
    vi.unstubAllGlobals();
  });

  it('loads the asset once and reuses the in-memory cache', async () => {
    const firstLoad = await loadExerciseDatabase();
    const secondLoad = await loadExerciseDatabase();

    expect(firstLoad).toHaveLength(2);
    expect(secondLoad).toHaveLength(2);
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining(`/exercise-data/${WGER_SNAPSHOT_FILE}`),
      expect.objectContaining({ cache: 'force-cache' })
    );
    expect(getCachedExerciseDatabase()).toHaveLength(2);
    expect(firstLoad[0]).toMatchObject({
      id: 'wger:100',
      primaryMuscles: ['chest'],
      equipment: ['bodyweight'],
      patterns: ['horizontal_push'],
    });
  });

  it('backfills planner-only muscle coverage from legacy exercises without duplicating matching wger exercises', async () => {
    const exercises = await loadExerciseDatabase();

    expect(exercises.filter((exercise) => exercise.name === 'Push-Up')).toHaveLength(1);
    expect(exercises.some((exercise) => exercise.primaryMuscles.includes('upper_back'))).toBe(true);
    expect(exercises.find((exercise) => exercise.name === 'Dumbbell Row')).toMatchObject({
      source: 'legacy',
      primaryMuscles: ['upper_back'],
    });
  });

  it('does not persist a duplicate planner catalog into localStorage', async () => {
    await loadExerciseDatabase();

    const persisted = window.localStorage.getItem('fitwizard:exercise-catalog:v1');
    expect(persisted).toBeNull();
  });

  it('fills a wger exercise\'s missing safety and level data from its curated twin, without inventing any', async () => {
    const baseImplementation = fetchMock.getMockImplementation()!;
    fetchMock.mockImplementation((input, init) => {
      if (String(input).includes(LEGACY_EXERCISES_FILE)) {
        return createJsonResponse([
          {
            id: 'legacy_push_up',
            name: 'Push-Up',
            primaryMuscles: ['chest'],
            secondaryMuscles: ['triceps'],
            equipment: ['bodyweight'],
            patterns: ['horizontal_push'],
            contraindications: ['shoulder_injury'],
            cues: ['Brace'],
            steps: ['Hands under shoulders', 'Lower with control'],
            category: 'strength',
            difficulty: 'Beginner',
          },
        ]);
      }
      return baseImplementation(input, init);
    });

    const exercises = await loadExerciseDatabase();
    const pushUps = exercises.filter((exercise) => exercise.name === 'Push-Up');

    expect(pushUps).toHaveLength(1);
    expect(pushUps[0]).toMatchObject({
      id: 'wger:100', // still the wger record
      source: 'wger',
      description: 'Brace hard.', // its own text is kept
      contraindications: ['shoulder_injury'],
      difficulty: 'Beginner',
      steps: ['Hands under shoulders', 'Lower with control'],
    });
  });

  it('leaves exercises without a curated twin exactly as adapted', async () => {
    const exercises = await loadExerciseDatabase();
    const legacyOnly = exercises.find((exercise) => exercise.name === 'Dumbbell Row');

    expect(legacyOnly).toMatchObject({ source: 'legacy', difficulty: 'Intermediate', contraindications: [] });
  });

  it('does not rebuild the planner catalog when only the library status changes', async () => {
    await loadExerciseDatabase();
    const before = getCachedExerciseDatabase();

    // wger is offline in this fixture, so a forced sync fails: status and error change, records do not.
    await syncExerciseLibrary({ force: true });

    expect(getCachedExerciseDatabase()).toBe(before);
  });
});

describe('exerciseRepository production asset coverage', () => {
  afterEach(() => {
    resetExerciseRepositoryForTests();
    window.localStorage.clear();
    vi.unstubAllGlobals();
  });

  it('preserves core coverage after applying the same corrected muscle labels to both catalogs', async () => {
    const legacyExercises = readExerciseAsset<Exercise[]>(LEGACY_EXERCISES_FILE);
    const wgerSnapshot = readExerciseAsset<unknown>(WGER_SNAPSHOT_FILE);

    const assetFetchMock = vi.fn<typeof fetch>((input) => {
      const url = String(input);
      if (url.includes(LEGACY_EXERCISES_FILE)) {
        return createJsonResponse(legacyExercises);
      }

      if (url.includes(WGER_SNAPSHOT_FILE)) {
        return createJsonResponse(wgerSnapshot);
      }

      return Promise.reject(new Error('offline'));
    });

    vi.stubGlobal('fetch', assetFetchMock);

    const mergedExercises = await loadExerciseDatabase();
    const coreMuscles: MuscleGroup[] = [
      'chest',
      'upper_back',
      'lats',
      'quads',
      'hamstrings',
      'glutes',
      'biceps',
      'triceps',
      'abs',
    ];

    const reviewedLegacy = legacyExercises.map(applyEquipmentRules);
    coreMuscles.forEach((muscle) => {
      expect(
        countPlannerCandidates(mergedExercises, muscle),
        `${muscle} planner coverage`
      ).toBeGreaterThanOrEqual(countPlannerCandidates(reviewedLegacy, muscle));
    });

    expect(mergedExercises.some((exercise) => exercise.primaryMuscles.includes('upper_back'))).toBe(true);
  });

});
