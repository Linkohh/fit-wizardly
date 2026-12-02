import { apiUrl } from '@/lib/apiBase';
import type {
  ExerciseApiAdapter,
  NormalizedExercise,
  WgerExercise,
  WgerExerciseResponse,
} from './types';

const WGER_BASE_URL = 'https://wger.de/api/v2';

/**
 * wger is always reached through our own /api/proxy-wger function (DEBT-055),
 * on the web and in the native app alike: one path, one host allowlist, and no
 * dependence on wger's CORS headers now that CapacitorHttp is gone.
 */
function wgerProxyUrl(targetUrl: string) {
  return apiUrl(`/api/proxy-wger?url=${encodeURIComponent(targetUrl)}`);
}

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

function stripHtml(value: string) {
  return value.replace(/<[^>]*>/g, '').trim();
}

function getBestTranslation(exercise: WgerExercise) {
  return (
    exercise.translations?.find(
      (translation) => translation.language === 2 && translation.name.trim() !== ''
    ) ??
    exercise.translations?.find((translation) => translation.name.trim() !== '') ??
    null
  );
}

export class WgerAdapter implements ExerciseApiAdapter {
  async search(query: string, signal?: AbortSignal): Promise<NormalizedExercise[]> {
    const response = await fetch(
      wgerProxyUrl(`${WGER_BASE_URL}/exerciseinfo/?search=${encodeURIComponent(query)}`),
      {
        method: 'GET',
        headers: {
          Accept: 'application/json',
        },
        signal: withTimeout(signal, 12000),
      }
    );

    if (!response.ok) {
      throw new Error(`Wger API error: ${response.statusText}`);
    }

    const data = (await response.json()) as WgerExerciseResponse;
    if (!Array.isArray(data.results) || data.results.length === 0) {
      return [];
    }

    return data.results.map((exercise) => this.normalizeExercise(exercise));
  }

  private normalizeExercise(exercise: WgerExercise): NormalizedExercise {
    const translation = getBestTranslation(exercise);
    const name = translation?.name || exercise.name || `Exercise ${exercise.id}`;
    const description = translation?.description || exercise.description || '';

    return {
      id: `wger-${exercise.id}`,
      name,
      targetMuscles: [
        ...exercise.muscles.map((muscle) => muscle.name_en || muscle.name),
        ...exercise.muscles_secondary.map((muscle) => muscle.name_en || muscle.name),
      ],
      equipment: exercise.equipment.map((item) => item.name),
      description: description ? stripHtml(description) : undefined,
      source: 'wger',
    };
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
