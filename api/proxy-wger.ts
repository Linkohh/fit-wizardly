import type { VercelRequest, VercelResponse } from '@vercel/node';
import { createApiGuard } from './_lib/guard';

/** Must match the dev proxy in vite.config.ts (wgerProxyPlugin). */
const ALLOWED_HOSTS = new Set(['wger.de', 'www.wger.de']);

/** Upstream budget; the client gives up at 12 s, so fail first and cleanly. */
const UPSTREAM_TIMEOUT_MS = 8000;
/** One day fresh, a week stale-while-revalidate. Exercise data changes rarely. */
const CACHE_CONTROL = 'public, s-maxage=86400, stale-while-revalidate=604800';

const guard = createApiGuard();

function parseTargetUrl(value: unknown): URL | null {
  const raw = Array.isArray(value) ? value[0] : value;
  if (typeof raw !== 'string' || raw === '') return null;
  try {
    return new URL(raw);
  } catch {
    return null;
  }
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!guard(req, res)) return;

  const rawUrl = req.query.url;
  if (!rawUrl || (typeof rawUrl === 'string' && rawUrl === '')) {
    res.status(400).json({ error: 'Missing url parameter' });
    return;
  }

  const target = parseTargetUrl(rawUrl);
  if (!target) {
    res.status(400).json({ error: 'Invalid url parameter' });
    return;
  }

  if (target.protocol !== 'https:' || !ALLOWED_HOSTS.has(target.hostname)) {
    res.status(403).json({ error: 'Forbidden: Host not allowed' });
    return;
  }

  try {
    // redirect: 'error': the allowlist only checks the first hostname, so
    // following a 3xx would let the upstream point this fetch somewhere else.
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);
    let response: Response;
    let data: unknown;
    try {
      response = await fetch(target.toString(), {
        redirect: 'error',
        headers: { Accept: 'application/json' },
        signal: controller.signal,
      });
      if (!response.ok) {
        res.status(response.status).json({ error: `Wger API returned HTTP ${response.status}` });
        return;
      }
      data = await response.json();
    } finally {
      clearTimeout(timeout);
    }

    // Public, user-independent catalog data: safe for the CDN to share. Errors
    // above are never cached because this header is only set on success.
    res.setHeader('Cache-Control', CACHE_CONTROL);
    res.status(200).json(data);
  } catch (err) {
    const timedOut = err instanceof Error && err.name === 'AbortError';
    console.error('[proxy-wger] upstream request failed:', err);
    res.status(timedOut ? 504 : 502).json({ error: timedOut ? 'Upstream request timed out' : 'Upstream request failed' });
  }
}
