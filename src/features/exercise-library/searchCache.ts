import { apiCache } from '@/lib/offlineSupport';
import { getAdapters } from '@/lib/services/api/exerciseApiAdapter';
import type { NormalizedExercise } from '@/lib/services/api/types';

export const EXERCISE_SEARCH_CACHE_TTL_MS = 10 * 60 * 1000;
/** A confirmed "nothing found" is remembered briefly, so retyping does not hit the network again. */
export const EXERCISE_SEARCH_EMPTY_TTL_MS = 45 * 1000;
/** API Ninjas (a paid key) only starts if wger is empty, failed, or this slow. */
export const EXERCISE_SEARCH_HEDGE_DELAY_MS = 1500;
export const MAX_EXERCISE_SEARCH_QUERY_LENGTH = 200;

const CACHE_KEY_PREFIX = 'exercise-search:';
const EMPTY_KEY_PREFIX = 'exercise-search-empty:';
const ADAPTERS = getAdapters();

/** What one provider answered: the matches, and whether the request itself failed. */
interface ProviderOutcome {
  results: NormalizedExercise[];
  failed: boolean;
}

/** Identical searches that are already running share one request. */
const inFlight = new Map<string, Promise<NormalizedExercise[]>>();

/** Trim, lowercase, collapse whitespace, and cap the length. */
export function normalizeExerciseSearchQuery(query: string): string {
  return query
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .slice(0, MAX_EXERCISE_SEARCH_QUERY_LENGTH)
    .trim();
}

function readCache(key: string): NormalizedExercise[] | undefined {
  const cached = apiCache.get(key);
  return Array.isArray(cached) ? (cached as NormalizedExercise[]) : undefined;
}

function runProvider(
  adapter: ReturnType<typeof getAdapters>['wger'],
  query: string,
  signal: AbortSignal
): Promise<ProviderOutcome> {
  return adapter.search(query, signal).then(
    (results): ProviderOutcome => ({ results, failed: false }),
    (): ProviderOutcome => ({ results: [], failed: true })
  );
}

/**
 * wger first. API Ninjas is a fallback, started only when wger comes back empty
 * or failed, or has not answered within the hedge delay. The first non-empty
 * answer wins and the other request is aborted. This keeps paid calls close to
 * what a plain fallback would cost, while the wait is no longer the sum of both.
 */
async function hedgedSearch(query: string): Promise<ProviderOutcome> {
  const controller = new AbortController();
  const wger = runProvider(ADAPTERS.wger, query, controller.signal);

  let hedgeTimer: ReturnType<typeof setTimeout> | undefined;
  const hedgeElapsed = new Promise<null>((resolve) => {
    hedgeTimer = setTimeout(() => resolve(null), EXERCISE_SEARCH_HEDGE_DELAY_MS);
  });
  const early = await Promise.race([wger, hedgeElapsed]);
  clearTimeout(hedgeTimer);

  if (early && early.results.length > 0) {
    return early;
  }

  const ninjas = runProvider(ADAPTERS.apiNinjas, query, controller.signal);

  if (early) {
    // wger answered quickly with nothing, or failed: just wait for the fallback.
    const fallback = await ninjas;
    return { results: fallback.results, failed: early.failed || fallback.failed };
  }

  // wger is slow: whichever provider finds something first wins.
  const outcome = await new Promise<ProviderOutcome>((resolve) => {
    const empty: ProviderOutcome[] = [];
    const onDone = (result: ProviderOutcome) => {
      if (result.results.length > 0) {
        resolve(result);
        return;
      }
      empty.push(result);
      if (empty.length === 2) {
        resolve({ results: [], failed: empty.some((item) => item.failed) });
      }
    };
    void wger.then(onDone);
    void ninjas.then(onDone);
  });
  controller.abort();
  return outcome;
}

/**
 * Live exercise search (wger first, API Ninjas as a hedged fallback).
 *
 * Caching rules:
 * - Real results are kept for 10 minutes.
 * - A confirmed empty result is kept for 45 seconds.
 * - A failed request, timeout or error response is never cached, so the next
 *   search tries the network again.
 * - Identical searches that are already running share one request.
 * An empty query returns [] without touching the network. This never rejects.
 */
export async function cachedExerciseSearch(query: string): Promise<NormalizedExercise[]> {
  const normalizedQuery = normalizeExerciseSearchQuery(query);
  if (!normalizedQuery) {
    return [];
  }

  const cacheKey = `${CACHE_KEY_PREFIX}${normalizedQuery}`;
  const cached = readCache(cacheKey);
  if (cached) {
    return cached;
  }

  if (apiCache.get(`${EMPTY_KEY_PREFIX}${normalizedQuery}`)) {
    return [];
  }

  const running = inFlight.get(cacheKey);
  if (running) {
    return running;
  }

  const request = hedgedSearch(normalizedQuery)
    .then((outcome) => {
      if (outcome.results.length > 0) {
        apiCache.set(cacheKey, outcome.results, EXERCISE_SEARCH_CACHE_TTL_MS);
      } else if (!outcome.failed) {
        apiCache.set(`${EMPTY_KEY_PREFIX}${normalizedQuery}`, true, EXERCISE_SEARCH_EMPTY_TTL_MS);
      }
      return outcome.results;
    })
    .catch((): NormalizedExercise[] => [])
    .finally(() => {
      inFlight.delete(cacheKey);
    });

  inFlight.set(cacheKey, request);
  return request;
}
