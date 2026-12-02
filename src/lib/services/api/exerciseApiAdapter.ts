import { apiUrl } from '@/lib/apiBase';
import type { ExerciseApiAdapter, NormalizedExercise } from './types';

/** How many matches live search asks wger for. */
const WGER_SEARCH_LIMIT = 20;

/** The caller's abort signal combined with a timeout, whichever fires first. */
function withTimeout(signal: AbortSignal | undefined, timeoutMs: number): AbortSignal {
  const timeout = AbortSignal.timeout(timeoutMs);
  if (!signal) return timeout;
  if (typeof AbortSignal.any === 'function') return AbortSignal.any([signal, timeout]);

  // Older browsers without AbortSignal.any.
  const controller = new AbortController();
  const abort = () => controller.abort();
  if (signal.aborted || timeout.aborted) abort();
  signal.addEventListener('abort', abort, { once: true });
  timeout.addEventListener('abort', abort, { once: true });
  return controller.signal;
}

function isNormalizedExercise(value: unknown): value is NormalizedExercise {
  if (typeof value !== 'object' || value === null) return false;
  const exercise = value as Partial<NormalizedExercise>;
  return (
    typeof exercise.id === 'string' &&
    typeof exercise.name === 'string' &&
    Array.isArray(exercise.targetMuscles)
  );
}

/**
 * Live wger search goes through our own /api/exercises/search function, which asks
 * wger and sends back only the few fields we show (the raw wger records carry every
 * translation, image and license entry). On the web and in the native app alike
 * (apiUrl adds the deployed origin on native): one path, no dependence on wger's CORS.
 */
export class WgerAdapter implements ExerciseApiAdapter {
  async search(query: string, signal?: AbortSignal): Promise<NormalizedExercise[]> {
    const params = new URLSearchParams({ q: query, limit: String(WGER_SEARCH_LIMIT) });
    const response = await fetch(apiUrl(`/api/exercises/search?${params.toString()}`), {
      method: 'GET',
      headers: {
        Accept: 'application/json',
      },
      signal: withTimeout(signal, 12000),
    });

    if (!response.ok) {
      throw new Error(`Exercise search error: HTTP ${response.status}`);
    }

    const payload = (await response.json()) as { results?: unknown };
    return Array.isArray(payload.results) ? payload.results.filter(isNormalizedExercise) : [];
  }

  getName(): 'wger' {
    return 'wger';
  }
}

function isApiNinjasExercise(value: unknown): value is NormalizedExercise {
  if (typeof value !== 'object' || value === null) {
    return false;
  }

  const exercise = value as Partial<NormalizedExercise>;
  return (
    typeof exercise.id === 'string' &&
    typeof exercise.name === 'string' &&
    Array.isArray(exercise.targetMuscles) &&
    exercise.source === 'api-ninjas'
  );
}

export class ApiNinjasExerciseAdapter implements ExerciseApiAdapter {
  async search(query: string, signal?: AbortSignal): Promise<NormalizedExercise[]> {
    const name = query.trim();
    if (!name) {
      return [];
    }

    // A network error, timeout or HTTP error rejects (so it is never mistaken for
    // "no results"). A server with no API key answers 200 with an empty list.
    const params = new URLSearchParams({ name });
    const response = await fetch(apiUrl(`/api/exercise-search-ninjas?${params.toString()}`), {
      method: 'GET',
      headers: {
        Accept: 'application/json',
      },
      signal: withTimeout(signal, 6000),
    });

    if (!response.ok) {
      throw new Error(`API Ninjas search error: HTTP ${response.status}`);
    }

    const payload = (await response.json()) as { results?: unknown };
    return Array.isArray(payload.results) ? payload.results.filter(isApiNinjasExercise) : [];
  }

  getName(): 'api-ninjas' {
    return 'api-ninjas';
  }
}

export function getAdapters(): Record<'wger' | 'apiNinjas', ExerciseApiAdapter> {
  return {
    wger: new WgerAdapter(),
    apiNinjas: new ApiNinjasExerciseAdapter(),
  };
}
