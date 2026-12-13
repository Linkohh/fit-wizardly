import { fetchApiNinjasJson, type ApiNinjasOptions } from './apiNinjas.server.js';
import type { NormalizedExercise } from './types.js';

const DEFAULT_TIMEOUT_MS = 5000;
const MAX_RESULTS = 5;

export type ApiNinjasExerciseSearchParams = {
  name: string;
  type?: string;
  muscle?: string;
  difficulty?: string;
  equipments?: string;
};

type ApiNinjasExerciseRecord = {
  name?: unknown;
  muscle?: unknown;
  difficulty?: unknown;
  equipments?: unknown;
  instructions?: unknown;
  safety_info?: unknown;
};

function normalizeString(value: unknown) {
  return typeof value === 'string' ? value.trim() : '';
}

function normalizeStringArray(value: unknown) {
  if (Array.isArray(value)) {
    return value.map(normalizeString).filter(Boolean);
  }

  const normalized = normalizeString(value);
  return normalized ? [normalized] : [];
}

function slugify(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function normalizeExerciseName(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '');
}

function normalizeDifficulty(value: unknown): NormalizedExercise['difficulty'] | undefined {
  const normalized = normalizeString(value).toLowerCase();
  if (normalized === 'beginner' || normalized === 'intermediate') {
    return normalized;
  }

  if (normalized === 'advanced' || normalized === 'expert') {
    return 'advanced';
  }

  return undefined;
}

function buildDescription(instructions: string, safetyInfo: string) {
  if (instructions && safetyInfo) return `${instructions} Safety: ${safetyInfo}`;
  return instructions || safetyInfo || undefined;
}

export function normalizeApiNinjasExercises(payload: unknown): NormalizedExercise[] {
  if (!Array.isArray(payload)) {
    return [];
  }

  const seenNames = new Set<string>();
  const results: NormalizedExercise[] = [];

  for (const record of payload) {
    if (typeof record !== 'object' || record === null) {
      continue;
    }

    const exercise = record as ApiNinjasExerciseRecord;
    const name = normalizeString(exercise.name);
    if (!name) {
      continue;
    }

    const dedupeKey = normalizeExerciseName(name);
    if (seenNames.has(dedupeKey)) {
      continue;
    }
    seenNames.add(dedupeKey);

    const muscle = normalizeString(exercise.muscle);
    const instructions = normalizeString(exercise.instructions);
    const safetyInfo = normalizeString(exercise.safety_info);
    const description = buildDescription(instructions, safetyInfo);

    results.push({
      id: `api-ninjas:${slugify(name)}`,
      name,
      targetMuscles: muscle ? [muscle] : [],
      equipment: normalizeStringArray(exercise.equipments),
      difficulty: normalizeDifficulty(exercise.difficulty),
      description,
      safetyInfo: safetyInfo || undefined,
      source: 'api-ninjas',
    });

    if (results.length >= MAX_RESULTS) {
      break;
    }
  }

  return results;
}

function appendParam(params: URLSearchParams, key: string, value: string | undefined) {
  const normalized = value?.trim();
  if (normalized) {
    params.set(key, normalized);
  }
}

function buildExerciseParams(options: ApiNinjasExerciseSearchParams) {
  const params = new URLSearchParams();
  appendParam(params, 'name', options.name);
  appendParam(params, 'type', options.type);
  appendParam(params, 'muscle', options.muscle);
  appendParam(params, 'difficulty', options.difficulty);
  appendParam(params, 'equipments', options.equipments);
  return params;
}

/** Null means online search is disabled. Only a verified empty array is a miss. */
export async function fetchApiNinjasExercises({
  apiKey,
  fetcher,
  timeoutMs = DEFAULT_TIMEOUT_MS,
  ...params
}: ApiNinjasExerciseSearchParams & ApiNinjasOptions): Promise<NormalizedExercise[] | null> {
  if (!params.name.trim()) return [];

  const payload = await fetchApiNinjasJson({
    endpoint: 'v1/exercises',
    params: buildExerciseParams(params),
    apiKey,
    fetcher,
    timeoutMs,
  });
  if (payload === undefined) return null;
  const results = normalizeApiNinjasExercises(payload);
  if (!Array.isArray(payload) || (payload.length > 0 && results.length === 0)) {
    throw new Error('Invalid exercise search response');
  }
  return results;
}
