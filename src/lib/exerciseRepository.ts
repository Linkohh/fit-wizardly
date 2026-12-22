import { applyEquipmentRules } from './equipmentRules';
import { useEffect, useSyncExternalStore } from 'react';
import type { Exercise } from '@/types/fitness';
import {
  adaptExerciseLibraryRecordsToExercises,
} from '@/features/exercise-library/exerciseAdapter';
import {
  getExerciseLibraryState,
  loadExerciseLibrary,
  subscribeToExerciseLibrary,
} from '@/features/exercise-library/service';
import { loadLegacyExercises } from '@/features/exercise-library/legacy';
import {
  createExerciseCatalogIndex,
  type ExerciseCatalogIndex,
} from '@/lib/exerciseCatalogIndex';

interface ExerciseRepositoryState {
  catalog: ExerciseCatalogIndex | null;
  error: string | null;
  exercises: Exercise[];
  isLoading: boolean;
  source: 'empty' | 'library' | 'memory';
}

const EMPTY_STATE: ExerciseRepositoryState = {
  catalog: null,
  error: null,
  exercises: [],
  isLoading: false,
  source: 'empty',
};

let currentState = hydrateState(
  adaptExerciseLibraryRecordsToExercises(getExerciseLibraryState().records).map(applyEquipmentRules),
  'library'
);
let loadPromise: Promise<ExerciseCatalogIndex> | null = null;
let legacyExercisesCache: Exercise[] | null = null;
/** What the current planner catalog was built from, so unchanged inputs are not rebuilt. */
let lastAdaptedInputs: { records: unknown; legacy: unknown } | null = null;
let unsubscribeLibrary: (() => void) | null = null;
const listeners = new Set<() => void>();

function emitChange() {
  listeners.forEach((listener) => listener());
}

function setState(state: ExerciseRepositoryState) {
  currentState = state;
  emitChange();
}

function hydrateState(
  exercises: Exercise[],
  source: ExerciseRepositoryState['source'],
  error: string | null = null
): ExerciseRepositoryState {
  if (exercises.length === 0) {
    return {
      ...EMPTY_STATE,
      error,
      source,
    };
  }

  return {
    catalog: createExerciseCatalogIndex(exercises),
    error,
    exercises,
    isLoading: false,
    source,
  };
}

function normalizeSignaturePart(value: string) {
  return value.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-');
}

function buildExerciseSignature(exercise: Exercise) {
  const muscles = [...exercise.primaryMuscles, ...exercise.secondaryMuscles]
    .sort()
    .join(',');
  const equipment = [...exercise.equipment].sort().join(',');

  return [
    normalizeSignaturePart(exercise.name),
    muscles,
    equipment,
  ].join('|');
}

function withLegacySource(exercises: Exercise[]) {
  return exercises.map((exercise) => ({
    ...exercise,
    source: 'legacy' as const,
  }));
}

function buildNameKey(exercise: Exercise) {
  return normalizeSignaturePart(exercise.name);
}

/**
 * The wger records carry no difficulty or safety data, but the curated list does
 * for the exercises both lists contain. Where the same exercise (by name) is in
 * both, keep the wger record and fill its gaps from the curated one. Nothing is
 * invented: contraindications are only ever added, never guessed.
 */
function enrichFromCuratedTwin(exercise: Exercise, twin: Exercise): Exercise {
  const hasOwnDifficulty = exercise.difficulty && exercise.difficulty !== 'All Levels';

  return {
    ...exercise,
    contraindications: Array.from(
      new Set([...exercise.contraindications, ...(twin.contraindications ?? [])])
    ),
    difficulty: hasOwnDifficulty ? exercise.difficulty : twin.difficulty ?? exercise.difficulty,
    stabilityLevel: exercise.stabilityLevel ?? twin.stabilityLevel,
    steps: exercise.steps?.length ? exercise.steps : twin.steps,
    variations: exercise.variations?.length ? exercise.variations : twin.variations,
    metabolic: exercise.metabolic ?? twin.metabolic,
  };
}

function mergePlannerExercises(primaryExercises: Exercise[], legacyExercises: Exercise[]) {
  const curatedByName = new Map<string, Exercise>();
  legacyExercises.forEach((exercise) => {
    const key = buildNameKey(exercise);
    if (!curatedByName.has(key)) curatedByName.set(key, exercise);
  });

  const merged = primaryExercises.map((exercise) => {
    const twin = curatedByName.get(buildNameKey(exercise));
    return twin ? enrichFromCuratedTwin(exercise, twin) : exercise;
  });
  const signatures = new Set(primaryExercises.map(buildExerciseSignature));

  withLegacySource(legacyExercises).forEach((exercise) => {
    const signature = buildExerciseSignature(exercise);
    if (signatures.has(signature) && applyEquipmentRules(exercise).needsReview) {
      return;
    }

    signatures.add(signature);
    merged.push(exercise);
  });

  // Keep source IDs available for history. Only reviewed setups enter recommendations.
  return merged.map(applyEquipmentRules);
}

async function loadLegacyPlannerExercises() {
  if (legacyExercisesCache) {
    return legacyExercisesCache;
  }

  try {
    legacyExercisesCache = await loadLegacyExercises();
    return legacyExercisesCache;
  } catch {
    legacyExercisesCache = [];
    return legacyExercisesCache;
  }
}

function syncFromExerciseLibraryState() {
  const libraryState = getExerciseLibraryState();
  const isLoading = libraryState.syncStatus === 'loading';

  // The library also emits for status changes (refreshing, ready, error). When the
  // records themselves are the same, re-adapting about 900 exercises and rebuilding
  // the index would be wasted work and would reset memoized lists downstream.
  if (
    lastAdaptedInputs &&
    lastAdaptedInputs.records === libraryState.records &&
    lastAdaptedInputs.legacy === legacyExercisesCache &&
    currentState.exercises.length > 0
  ) {
    if (currentState.error !== libraryState.error || currentState.isLoading !== isLoading) {
      setState({ ...currentState, error: libraryState.error, isLoading });
    }
    return;
  }

  lastAdaptedInputs = { records: libraryState.records, legacy: legacyExercisesCache };
  const exercises = mergePlannerExercises(
    adaptExerciseLibraryRecordsToExercises(libraryState.records),
    legacyExercisesCache ?? []
  );

  if (exercises.length === 0 && currentState.exercises.length > 0) {
    setState({
      ...currentState,
      error: libraryState.error,
      isLoading: libraryState.syncStatus === 'loading',
    });
    return;
  }

  setState({
    ...hydrateState(exercises, 'library', libraryState.error),
    isLoading: libraryState.syncStatus === 'loading',
  });
}

function ensureLibrarySubscription() {
  if (unsubscribeLibrary) return;

  unsubscribeLibrary = subscribeToExerciseLibrary(syncFromExerciseLibraryState);
}

export async function loadExerciseCatalog(): Promise<ExerciseCatalogIndex> {
  if (currentState.catalog) {
    return currentState.catalog;
  }

  if (loadPromise) {
    return loadPromise;
  }

  ensureLibrarySubscription();

  setState({
    ...currentState,
    error: null,
    isLoading: true,
  });

  loadPromise = Promise.all([
    loadExerciseLibrary(),
    loadLegacyPlannerExercises(),
  ])
    .then(([libraryState, legacyExercises]) => {
      lastAdaptedInputs = { records: libraryState.records, legacy: legacyExercises };
      const exercises = mergePlannerExercises(
        adaptExerciseLibraryRecordsToExercises(libraryState.records),
        legacyExercises
      );
      const nextState = hydrateState(exercises, 'library', libraryState.error);
      setState(nextState);

      if (!nextState.catalog) {
        throw new Error('Exercise library did not provide any planner-compatible exercises');
      }

      return nextState.catalog;
    })
    .catch((error) => {
      const message =
        error instanceof Error
          ? error.message
          : 'Failed to load the exercise catalog';

      setState({
        ...EMPTY_STATE,
        error: message,
      });

      throw error;
    })
    .finally(() => {
      loadPromise = null;
    });

  return loadPromise;
}

export async function preloadExerciseDatabase() {
  const catalog = await loadExerciseCatalog();
  return catalog.exercises;
}

export async function loadExerciseDatabase(): Promise<Exercise[]> {
  return preloadExerciseDatabase();
}

export function getCachedExerciseCatalog() {
  return currentState.catalog;
}

export function getCachedExerciseDatabase(): Exercise[] {
  return currentState.exercises;
}

export function getExerciseRepositoryState() {
  return currentState;
}

export function subscribeToExerciseRepository(listener: () => void) {
  ensureLibrarySubscription();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useExerciseDatabase() {
  const state = useSyncExternalStore(
    subscribeToExerciseRepository,
    getExerciseRepositoryState,
    getExerciseRepositoryState
  );

  useEffect(() => {
    if (state.catalog || state.isLoading) {
      return;
    }

    void loadExerciseCatalog().catch(() => {
      // The hook surfaces the error through state; callers decide how to render.
    });
  }, [state.catalog, state.isLoading]);

  return {
    exercises: state.exercises,
    isLoading: state.isLoading,
    error: state.error,
  };
}

export function primeExerciseRepositoryForTests(exercises: Exercise[]) {
  setState(hydrateState(exercises, 'memory'));
}

export function resetExerciseRepositoryForTests() {
  currentState = EMPTY_STATE;
  loadPromise = null;
  legacyExercisesCache = null;
  lastAdaptedInputs = null;
  unsubscribeLibrary?.();
  unsubscribeLibrary = null;
  listeners.clear();
}
