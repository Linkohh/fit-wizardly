import { z } from 'zod';
import { demoMovement, demoSchema, type ExerciseDemo } from '../../src/lib/exerciseDemo.js';
import type { GuardRequest, GuardResponse } from './guard.js';

const DAILY_TARGET = 4_000;
const PROVIDER_LIMIT = 5_000;
const REQUEST_TIMEOUT_MS = 5_000;
const cache = new Map<string, ExerciseDemo>();
const pending = new Map<string, Promise<ExerciseDemo | null>>();
let retryAfter = 0;
let day = '';
let requests = 0;

function reserveRequest() {
  const today = new Date().toISOString().slice(0, 10);
  if (today !== day) {
    day = today;
    requests = 0;
  }
  if (Date.now() < retryAfter || requests >= DAILY_TARGET) return false;
  requests++;
  return true;
}

async function loadDemo(movement: string, key: string) {
  if (!reserveRequest()) return null;
  const response = await fetch(`https://crossfitos.com/api/v1/exercises/${movement}`, {
    headers: { Authorization: `Bearer ${key}` },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    redirect: 'error',
  });
  // Observe shared provider usage across warm instances as well as local reservations.
  const remaining = response.headers.get('X-RateLimit-Remaining');
  if (remaining && /^\d+$/.test(remaining)) {
    requests = Math.max(requests, PROVIDER_LIMIT - Number(remaining));
  }
  if (!response.ok) {
    const delay = Number(response.headers.get('Retry-After'));
    retryAfter = Date.now() + 1000 * (delay > 0 ? delay : 60);
    return null;
  }
  const result = z.object({ data: demoSchema(movement) }).safeParse(await response.json());
  if (!result.success) return null;
  cache.set(movement, result.data.data);
  return result.data.data;
}

function getDemo(movement: string, key: string) {
  const cached = cache.get(movement);
  if (cached && Date.parse(cached.media_expires_at) > Date.now() + 60_000) return cached;
  const existing = pending.get(movement);
  if (existing) return existing;
  const request = loadDemo(movement, key).finally(() => pending.delete(movement));
  pending.set(movement, request);
  return request;
}

export async function handleDemo(req: GuardRequest, res: GuardResponse) {
  res.setHeader('Cache-Control', 'private, no-store');
  const id = req.query?.id;
  const movement = typeof id === 'string' && demoMovement(id);
  if (!movement) {
    res.status(400).json({ error: 'Unsupported exercise', code: 'INVALID_EXERCISE' });
    return;
  }
  const key = process.env.CROSSFITOS_API_KEY?.trim();
  if (!key) {
    res.status(204).end();
    return;
  }
  try {
    const demo = await getDemo(movement, key);
    if (!demo) {
      res.status(204).end();
      return;
    }
    const ttl = Math.min(
      3600,
      Math.floor((Date.parse(demo.media_expires_at) - Date.now()) / 1000) - 60
    );
    res.setHeader('Cache-Control', `private, max-age=${Math.max(0, ttl)}`);
    res.status(200).json(demo);
  } catch {
    retryAfter = Date.now() + 60_000;
    res.status(503).json({ error: 'Demo unavailable', code: 'PROVIDER_UNAVAILABLE' });
  }
}
