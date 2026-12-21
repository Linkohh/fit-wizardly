import {
  demoMovement,
  demoQuery,
  demoResults,
  demoSchema,
  demoSlug,
  type DemoChoice,
  type ExerciseDemo,
} from '../../src/lib/exerciseDemo.js';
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

async function providerData(path: string, key: string): Promise<unknown> {
  if (!reserveRequest()) return null;
  const response = await fetch(`https://crossfitos.com/api/v1/exercises${path}`, {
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
  const body: unknown = await response.json();
  return body && typeof body === 'object' && 'data' in body ? body.data : null;
}

const SEARCH_TTL = 10 * 60_000;
const MAX_CACHE_ENTRIES = 200;
const searches = new Map<string, { until: number; results: Promise<DemoChoice[] | null> }>();

// Broader results are choices only. Never substitute equipment automatically.
async function searchDemos(query: string, key: string) {
  const results = await searchPage(query, key);
  if (!results || results.length) return results;
  const shorter = query.replace(
    /^(?:dumbbells?|barbells?|kettlebells?|bodyweight|cable|machine)\s+/i,
    ''
  );
  if (shorter === query || !demoQuery.safeParse(shorter).success) return results;
  return searchPage(shorter, key);
}

function searchPage(query: string, key: string) {
  const cached = searches.get(query);
  if (cached && cached.until > Date.now()) return cached.results;
  if (searches.size >= MAX_CACHE_ENTRIES) searches.delete(searches.keys().next().value!);
  const results = providerData(`?limit=10&q=${encodeURIComponent(query)}`, key)
    .then((data) => {
      const list = demoResults.safeParse(data);
      return list.success ? list.data : null;
    })
    .catch(() => {
      retryAfter = Date.now() + 60_000;
      return null;
    });
  searches.set(query, { until: Date.now() + SEARCH_TTL, results });
  void results.then((list) => {
    if (!list && searches.get(query)?.results === results) searches.delete(query);
  });
  return results;
}

async function loadDemo(movement: string, key: string, motion?: DemoChoice['motion']) {
  const result = demoSchema(movement, motion).safeParse(await providerData('/' + movement, key));
  if (!result.success) return null;
  if (cache.size >= MAX_CACHE_ENTRIES) cache.delete(cache.keys().next().value!);
  cache.set(movement, result.data);
  return result.data;
}

function getDemo(movement: string, key: string, motion?: DemoChoice['motion']) {
  const cached = cache.get(movement);
  if (cached && Date.parse(cached.media_expires_at) > Date.now() + 60_000) return cached;
  const existing = pending.get(movement);
  if (existing) return existing;
  const request = loadDemo(movement, key, motion).finally(() => pending.delete(movement));
  pending.set(movement, request);
  return request;
}

export async function handleDemo(req: GuardRequest, res: GuardResponse) {
  res.setHeader('Cache-Control', 'private, no-store');
  const { id, q, selected } = req.query ?? {};
  const movement = typeof id === 'string' ? demoMovement(id) : undefined;
  const query = demoQuery.safeParse(q);
  const isSearch =
    id === undefined &&
    query.success &&
    (selected === undefined || demoSlug.safeParse(selected).success);
  if (!isSearch && (!movement || q !== undefined || selected !== undefined)) {
    res.status(400).json({ error: 'Unsupported exercise', code: 'INVALID_EXERCISE' });
    return;
  }
  const key = process.env.CROSSFITOS_API_KEY?.trim();
  if (!key) {
    res.status(204).end();
    return;
  }
  try {
    let choice: DemoChoice | undefined;
    if (isSearch) {
      const list = await searchDemos(query.data, key);
      if (!list) return void res.status(204).end();
      if (!selected) return void res.status(200).json(list);
      // Never use an arbitrary client-supplied slug as a provider path.
      choice = list.find((item) => item.id === selected);
      if (!choice) return void res.status(400).json({ error: 'Invalid demo selection' });
    }
    const slug = choice?.id ?? movement;
    if (!slug) return void res.status(400).json({ error: 'Missing movement' });
    const demo = await getDemo(slug, key, choice?.motion);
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
