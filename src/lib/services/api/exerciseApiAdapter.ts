import { apiUrl } from '@/lib/apiBase';
import type { ExerciseApiAdapter, NormalizedExercise } from './types';

// There is no wger adapter: wger cannot search by text (see src/lib/services/api/wgerEndpoints.ts).
// Live "also found online" results come from API Ninjas only; wger's catalog is searched locally.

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

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string');
}

function isApiNinjasExercise(value: unknown): value is NormalizedExercise {
  if (typeof value !== 'object' || value === null) {
    return false;
  }

  const exercise = value as Partial<NormalizedExercise>;
  return (
    typeof exercise.id === 'string' &&
    exercise.id.startsWith('api-ninjas:') &&
    typeof exercise.name === 'string' &&
    exercise.name.trim().length > 0 &&
    isStringArray(exercise.targetMuscles) &&
    (exercise.equipment === undefined || isStringArray(exercise.equipment)) &&
    (exercise.description === undefined || typeof exercise.description === 'string') &&
    (exercise.safetyInfo === undefined || typeof exercise.safetyInfo === 'string') &&
    exercise.source === 'api-ninjas'
  );
}

export class ApiNinjasExerciseAdapter implements ExerciseApiAdapter {
  async search(query: string, signal?: AbortSignal): Promise<NormalizedExercise[] | null> {
    const name = query.trim();
    if (!name) {
      return [];
    }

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

    const payload = (await response.json()) as { enabled?: unknown; results?: unknown } | null;
    if (!Array.isArray(payload?.results)) throw new Error('Invalid exercise search response');
    if (payload.enabled === false) return null;

    const results = payload.results.filter(isApiNinjasExercise);
    if (payload.results.length > 0 && !results.length) throw new Error('Invalid exercise records');
    return results;
  }

  getName(): 'api-ninjas' {
    return 'api-ninjas';
  }
}

export function getAdapters(): { apiNinjas: ExerciseApiAdapter } {
  return {
    apiNinjas: new ApiNinjasExerciseAdapter(),
  };
}
