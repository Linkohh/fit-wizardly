/**
 * Request handler for the wger catalog proxy. The same code serves Vercel
 * (api/proxy-wger.ts) and the Vite dev server, so development behaves like production
 * (timeout, cache headers, error bodies). Origin checks and rate limits live in
 * api/_lib/guard.ts and wrap this on Vercel.
 *
 * Note: there is deliberately no wger *search* endpoint here. wger's list endpoints
 * ignore text-search parameters (`search`, `name__search`, `name__icontains` all return the
 * unfiltered catalog; only an exact `name=` matches) and its old `exercise/search/` route
 * answers 404. The app downloads the whole catalog through this proxy and searches it
 * locally instead (see src/features/exercise-library/recordSearch.ts).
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

const ALLOWED_HOSTS = new Set(['wger.de', 'www.wger.de']);
/** Upstream budget. The client gives up at 12 s, so fail first and cleanly. */
export const WGER_UPSTREAM_TIMEOUT_MS = 8000;
/** Catalog data changes rarely: one day fresh, a week stale-while-revalidate. */
export const WGER_PROXY_CACHE_CONTROL = 'public, s-maxage=86400, stale-while-revalidate=604800';

class UpstreamStatusError extends Error {
  readonly status: number;

  constructor(status: number) {
    super(`Wger API returned HTTP ${status}`);
    this.status = status;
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
    console.error('[proxy-wger] upstream request failed:', error);
    const timedOut = isTimeout(error);
    res.status(timedOut ? 504 : 502).json({
      error: timedOut ? 'Upstream request timed out' : 'Upstream request failed',
    });
  }
}
