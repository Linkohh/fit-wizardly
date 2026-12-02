import type { NormalizedExercise } from './api/types';
import {
  getExerciseLibraryState,
  loadExerciseLibrary,
} from '@/features/exercise-library/service';
import { cachedExerciseSearch } from '@/features/exercise-library/searchCache';
import {
  getRecordSearchIndex,
  normalizeSearchText,
  searchRecords,
} from '@/features/exercise-library/recordSearch';
import type { ExerciseLibraryRecord } from '@/features/exercise-library/types';

interface SearchResult {
  results: NormalizedExercise[];
  hasEmptyResults: boolean;
  isFromFallback: boolean;
  source: 'catalog' | 'wger' | 'api-ninjas' | 'catalog-fallback';
  warning?: string;
}

const MAX_CATALOG_RESULTS = 20;
/** With this many catalog hits the catalog alone answers; no live request is made. */
const STRONG_CATALOG_HITS = 5;
/** Live top-up needs a query long enough to be worth a network request. */
const MIN_LIVE_TOPUP_QUERY_LENGTH = 3;
/**
 * When the catalog already has some hits, live results are only a bonus: wait this
 * long for them, then show the catalog results. The request keeps running and is
 * cached, so the next identical search has them instantly.
 */
const LIVE_TOPUP_BUDGET_MS = 1200;

function catalogRecordToExercise(record: ExerciseLibraryRecord): NormalizedExercise {
  return {
    id: record.id,
    name: record.name,
    targetMuscles: record.primaryMuscles.concat(record.secondaryMuscles),
    equipment: record.equipment,
    description: record.description || undefined,
    source: 'catalog',
  };
}

function searchCatalog(query: string) {
  return searchRecords(getRecordSearchIndex(getExerciseLibraryState().records), query, {
    limit: MAX_CATALOG_RESULTS,
  }).map(catalogRecordToExercise);
}

function waitForLiveTopUp(query: string): Promise<NormalizedExercise[]> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const budget = new Promise<NormalizedExercise[]>((resolve) => {
    timer = setTimeout(() => resolve([]), LIVE_TOPUP_BUDGET_MS);
  });

  return Promise.race([cachedExerciseSearch(query), budget]).finally(() => clearTimeout(timer));
}

/** Catalog results first, then live results whose names are not already listed. */
function mergeResults(catalog: NormalizedExercise[], live: NormalizedExercise[]) {
  const seen = new Set(catalog.map((exercise) => normalizeSearchText(exercise.name)));
  const extras = live.filter((exercise) => {
    const key = normalizeSearchText(exercise.name);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  return catalog.concat(extras);
}

export async function searchPrimary(query: string): Promise<SearchResult> {
  if (getExerciseLibraryState().records.length === 0) {
    await loadExerciseLibrary();
  }

  const catalogResults = searchCatalog(query);
  if (catalogResults.length > 0) {
    const canTopUp =
      catalogResults.length < STRONG_CATALOG_HITS &&
      query.trim().length >= MIN_LIVE_TOPUP_QUERY_LENGTH;
    const liveExtras = canTopUp ? await waitForLiveTopUp(query) : [];

    return {
      results: mergeResults(catalogResults, liveExtras),
      hasEmptyResults: false,
      isFromFallback: false,
      source: 'catalog',
    };
  }

  const liveResults = await cachedExerciseSearch(query);
  if (liveResults.length > 0) {
    const isFromFallback = liveResults[0].source === 'api-ninjas';
    return {
      results: liveResults,
      hasEmptyResults: false,
      isFromFallback,
      source: isFromFallback ? 'api-ninjas' : 'wger',
    };
  }

  return {
    results: [],
    hasEmptyResults: true,
    isFromFallback: true,
    source: 'catalog-fallback',
    warning: 'Live exercise search is unavailable. The offline catalog remains available for browsing and workout generation.',
  };
}
