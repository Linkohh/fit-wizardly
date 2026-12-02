import { normalizeWgerSearchResult } from './wgerNormalize.js';
import type { NormalizedExercise, WgerExerciseResponse } from './types';

/**
 * Request handlers for the two wger-backed endpoints. The same code serves
 * Vercel (api/proxy-wger.ts, api/exercises/search.ts) and the Vite dev server, so
 * development behaves like production (timeout, cache headers, error bodies).
 * Origin checks and rate limits live in api/_lib/guard.ts and wrap these on Vercel.
 */

type QueryValue = string | string[] | undefined;

export interface WgerRequestLike {
  method?: string;
  query?: Record<string, QueryValue>;
}

export interface WgerResponseLike {
  setHeader: (key: string, value: string) => void;
  status: (code: number) => WgerResponseLike;
  json: (body: unknown) => void;
}

const WGER_ORIGIN = 'https://wger.de';
const ALLOWED_HOSTS = new Set(['wger.de', 'www.wger.de']);
/** Upstream budget. The client gives up at 12 s, so fail first and cleanly. */
export const WGER_UPSTREAM_TIMEOUT_MS = 8000;
/** Catalog data changes rarely: one day fresh, a week stale-while-revalidate. */
export const WGER_PROXY_CACHE_CONTROL = 'public, s-maxage=86400, stale-while-revalidate=604800';
export const WGER_SEARCH_CACHE_CONTROL = 'public, s-maxage=3600, stale-while-revalidate=86400';
/** A search with no matches is cheap to recheck soon, in case wger gains the exercise. */
export const WGER_SEARCH_EMPTY_CACHE_CONTROL = 'public, s-maxage=60';

export const WGER_SEARCH_DEFAULT_LIMIT = 20;
export const WGER_SEARCH_MAX_LIMIT = 50;
export const WGER_SEARCH_MAX_QUERY_LENGTH = 200;

class UpstreamStatusError extends Error {
  constructor(readonly status: number) {
    super(`Wger API returned HTTP ${status}`);
  }
}

function firstValue(value: QueryValue): string | undefined {
  const raw = Array.isArray(value) ? value[0] : value;
  return typeof raw === 'string' ? raw : undefined;
}

/** GET a wger URL as JSON with a timeout. Never follows redirects (see the allowlist note below). */
async function fetchWgerJson(url: string): Promise<unknown> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), WGER_UPSTREAM_TIMEOUT_MS);
  try {
    // redirect: 'error': the allowlist only checks the first hostname, so
    // following a 3xx would let the upstream point this fetch somewhere else.
    const response = await fetch(url, {
      redirect: 'error',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    if (!response.ok) throw new UpstreamStatusError(response.status);
    return await response.json();
  } finally {
    clearTimeout(timeout);
  }
}

function isTimeout(error: unknown) {
  return error instanceof Error && error.name === 'AbortError';
}

function sendUpstreamFailure(res: WgerResponseLike, error: unknown, label: string) {
  console.error(`[${label}] upstream request failed:`, error);
  const timedOut = isTimeout(error);
  res.status(timedOut ? 504 : 502).json({
    error: timedOut ? 'Upstream request timed out' : 'Upstream request failed',
  });
}

/** Generic pass-through for the catalog sync: `?url=<full wger URL>`. */
export async function handleWgerProxyRequest(req: WgerRequestLike, res: WgerResponseLike) {
  const rawUrl = firstValue(req.query?.url);
  if (!rawUrl) {
    res.status(400).json({ error: 'Missing url parameter' });
    return;
  }

  let target: URL;
  try {
    target = new URL(rawUrl);
  } catch {
    res.status(400).json({ error: 'Invalid url parameter' });
    return;
  }

  if (target.protocol !== 'https:' || !ALLOWED_HOSTS.has(target.hostname)) {
    res.status(403).json({ error: 'Forbidden: Host not allowed' });
    return;
  }

  try {
    const data = await fetchWgerJson(target.toString());
    // Public, user-independent data: safe for the CDN to share. Errors never get this header.
    res.setHeader('Cache-Control', WGER_PROXY_CACHE_CONTROL);
    res.status(200).json(data);
  } catch (error) {
    if (error instanceof UpstreamStatusError) {
      res.status(error.status).json({ error: error.message });
      return;
    }
    sendUpstreamFailure(res, error, 'proxy-wger');
  }
}

/** Lowercase, collapse spaces and cap the length, so equal searches share one cache entry. */
export function normalizeWgerSearchQuery(value: string | undefined): string {
  return (value ?? '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .slice(0, WGER_SEARCH_MAX_QUERY_LENGTH)
    .trim();
}

export function parseWgerSearchLimit(value: string | undefined): number {
  const parsed = Number.parseInt(value ?? '', 10);
  if (!Number.isFinite(parsed) || parsed < 1) return WGER_SEARCH_DEFAULT_LIMIT;
  return Math.min(parsed, WGER_SEARCH_MAX_LIMIT);
}

/**
 * `GET ?q=<text>&limit=<n>`: wger search, trimmed to the few fields the app shows
 * (the raw wger records carry every translation, image and license entry).
 */
export async function handleWgerExerciseSearchRequest(req: WgerRequestLike, res: WgerResponseLike) {
  if (req.method && req.method !== 'GET') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const query = normalizeWgerSearchQuery(firstValue(req.query?.q));
  if (!query) {
    res.status(400).json({ error: 'Missing q parameter' });
    return;
  }
  const limit = parseWgerSearchLimit(firstValue(req.query?.limit));

  try {
    const url = `${WGER_ORIGIN}/api/v2/exerciseinfo/?search=${encodeURIComponent(query)}&limit=${limit}`;
    const data = (await fetchWgerJson(url)) as Partial<WgerExerciseResponse>;
    const results: NormalizedExercise[] = Array.isArray(data.results)
      ? data.results.map(normalizeWgerSearchResult)
      : [];

    res.setHeader(
      'Cache-Control',
      results.length > 0 ? WGER_SEARCH_CACHE_CONTROL : WGER_SEARCH_EMPTY_CACHE_CONTROL
    );
    res.status(200).json({ results });
  } catch (error) {
    sendUpstreamFailure(res, error, 'exercise-search');
  }
}
