import { fetchApiNinjasExercises } from './apiNinjasExercises.js';
import { MAX_EXERCISE_SEARCH_QUERY_LENGTH } from './exerciseSearchPolicy.js';
import type { NormalizedExercise } from './types.js';

type QueryValue = string | string[] | undefined;

type RequestLike = {
  method?: string;
  query?: Record<string, QueryValue>;
};

type ResponseLike = {
  setHeader: (key: string, value: string) => void;
  status: (code: number) => ResponseLike;
  json: (body: { results: NormalizedExercise[]; enabled?: false } | { error: string }) => void;
  end: () => void;
};

function readParameter(value: QueryValue) {
  if (value === undefined) return '';
  if (typeof value !== 'string' || value.length > MAX_EXERCISE_SEARCH_QUERY_LENGTH) return null;
  return value.trim();
}

function isTimeout(error: unknown) {
  if (typeof error !== 'object' || error === null || !('name' in error)) return false;
  return error.name === 'TimeoutError' || error.name === 'AbortError';
}

export async function handleApiNinjasExerciseSearchRequest(req: RequestLike, res: ResponseLike) {
  res.setHeader('Cache-Control', 'private, no-store');
  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }
  if (req.method && req.method !== 'GET') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const name = readParameter(req.query?.name);
  const type = readParameter(req.query?.type);
  const muscle = readParameter(req.query?.muscle);
  const difficulty = readParameter(req.query?.difficulty);
  const equipments = readParameter(req.query?.equipments);
  if (
    name === null ||
    type === null ||
    muscle === null ||
    difficulty === null ||
    equipments === null
  ) {
    res.status(400).json({ error: 'Invalid exercise search parameter' });
    return;
  }
  if (!name) {
    res.status(400).json({ error: 'Missing name parameter' });
    return;
  }

  try {
    const results = await fetchApiNinjasExercises({ name, type, muscle, difficulty, equipments });
    res.status(200).json(results === null ? { enabled: false, results: [] } : { results });
  } catch (error) {
    if (isTimeout(error)) {
      res.status(504).json({ error: 'Exercise search timed out' });
      return;
    }
    res.status(502).json({ error: 'Exercise search unavailable' });
  }
}
