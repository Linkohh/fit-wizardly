import { apiCache } from '@/lib/offlineSupport';
import { getAdapters } from '@/lib/services/api/exerciseApiAdapter';
import { MAX_EXERCISE_SEARCH_QUERY_LENGTH } from '@/lib/services/api/exerciseSearchPolicy';
import type { NormalizedExercise } from '@/lib/services/api/types';

export const EXERCISE_SEARCH_CACHE_TTL_MS = 10 * 60 * 1000;
/** A confirmed "nothing found" is remembered briefly, so retyping does not hit the network again. */
export const EXERCISE_SEARCH_EMPTY_TTL_MS = 45 * 1000;
export const EXERCISE_SEARCH_DISABLED_TTL_MS = 10 * 60 * 1000;

const DISABLED_KEY = 'exercise-search-disabled';

const CACHE_KEY_PREFIX = 'exercise-search:';
const EMPTY_KEY_PREFIX = 'exercise-search-empty:';
const ADAPTERS = getAdapters();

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

/**
 * Live "also found online" search. API Ninjas is the only live source: wger cannot search
 * by text (its list endpoints ignore every search parameter), and the app already searches
 * wger's whole catalog locally.
 *
 * Caching rules:
 * - Real results are kept for 10 minutes.
 * - A confirmed empty result is kept for 45 seconds.
 * - A failed request, timeout or error response is never cached, so the next search tries
 *   the network again.
 * - A disabled provider pauses all lookups on this device for 10 minutes.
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

  if (apiCache.get(DISABLED_KEY) || apiCache.get(`${EMPTY_KEY_PREFIX}${normalizedQuery}`)) {
    return [];
  }

  const running = inFlight.get(cacheKey);
  if (running) {
    return running;
  }

  const request = ADAPTERS.apiNinjas
    .search(normalizedQuery)
    .then((results) => {
      if (results === null) {
        apiCache.set(DISABLED_KEY, true, EXERCISE_SEARCH_DISABLED_TTL_MS);
        return [];
      }
      if (results.length > 0) {
        apiCache.set(cacheKey, results, EXERCISE_SEARCH_CACHE_TTL_MS);
      } else {
        apiCache.set(`${EMPTY_KEY_PREFIX}${normalizedQuery}`, true, EXERCISE_SEARCH_EMPTY_TTL_MS);
      }
      return results;
    })
    // A failure is not "nothing found": return nothing now, remember nothing.
    .catch((): NormalizedExercise[] => [])
    .finally(() => {
      inFlight.delete(cacheKey);
    });

  inFlight.set(cacheKey, request);
  return request;
}
