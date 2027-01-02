/**
 * Request handler for the 3D exercise file proxy. The same code serves Vercel
 * (api/exercise-3d.ts) and the Vite dev server. Both apply api/_lib/guard.ts first.
 *
 * Why it exists: the clips, rigs and textures live on a separate static host. Fetching
 * them here, server to server, means that host sees FitWizard's server and never the
 * user's IP address, cookies or browser details. Nothing from the incoming request
 * except the validated file path is used upstream.
 */

type QueryValue = string | string[] | undefined;

export interface Exercise3DRequestLike {
  method?: string;
  query?: Record<string, QueryValue>;
}

export interface Exercise3DResponseLike {
  setHeader: (key: string, value: string) => unknown;
  status: (code: number) => Exercise3DResponseLike;
  json: (body: unknown) => unknown;
  end: (body?: Uint8Array | string) => unknown;
}

export const EXERCISE_3D_DEFAULT_UPSTREAM = 'https://fitwizard-3d-assets.pages.dev';
export const EXERCISE_3D_UPSTREAM_TIMEOUT_MS = 8_000;
/** Vercel functions cannot return more than 4.5 MB. */
export const EXERCISE_3D_MAX_BYTES = 4 * 1024 * 1024;
/** Paths carry the bundle version, so a file never changes. Errors never get this header. */
export const EXERCISE_3D_CACHE_CONTROL = 'public, max-age=31536000, s-maxage=31536000, immutable';

/**
 * The files `npm run export:3d-assets` writes. Also rules out '..', '%', '?' and '#'.
 * Some equipment names have capitals (`swing-bell-R`).
 */
const ASSET_PATH =
  /^v[0-9]+-[a-f0-9]{7,40}\/(?:clips\/[a-z0-9][a-z0-9_-]{0,127}\.bin|(?:rigs|equipment)\/[A-Za-z0-9][A-Za-z0-9_-]{0,127}\.(?:json|bin)|skins\/(?:female|male)\.jpg|(?:catalog|manifest)\.json)$/;

const CONTENT_TYPES: Record<string, string> = {
  bin: 'application/octet-stream',
  json: 'application/json; charset=utf-8',
  jpg: 'image/jpeg',
};

const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

export function isExercise3DAssetPath(value: unknown): value is string {
  return typeof value === 'string' && ASSET_PATH.test(value);
}

/** The upstream origin, or null when EXERCISE_3D_UPSTREAM_URL is not usable. */
function resolveUpstreamOrigin(env: Record<string, string | undefined>): string | null {
  const raw = env.EXERCISE_3D_UPSTREAM_URL?.trim() || EXERCISE_3D_DEFAULT_UPSTREAM;
  if (!URL.canParse(raw)) return null;
  const { protocol, hostname, origin } = new URL(raw);
  const allowed = protocol === 'https:' || (protocol === 'http:' && LOOPBACK_HOSTS.has(hostname));
  return allowed ? origin : null;
}

function sendError(res: Exercise3DResponseLike, status: number, error: string, code: string): void {
  res.status(status).json({ error, code });
}

/** `?path=<version>/<file>`; vercel.json rewrites /api/exercise-3d/<version>/<file> to it. */
export async function handleExercise3DProxyRequest(
  req: Exercise3DRequestLike,
  res: Exercise3DResponseLike,
  env: Record<string, string | undefined> = process.env
): Promise<void> {
  const assetPath = req.query?.path;
  if (!isExercise3DAssetPath(assetPath)) {
    sendError(res, 400, 'Invalid 3D asset path', 'INVALID_ASSET_PATH');
    return;
  }

  const origin = resolveUpstreamOrigin(env);
  if (!origin) {
    console.error('[exercise-3d]', 'EXERCISE_3D_UPSTREAM_URL is not a valid HTTPS URL');
    sendError(res, 500, '3D assets are not configured', 'UPSTREAM_NOT_CONFIGURED');
    return;
  }

  const method = (req.method ?? 'GET').toUpperCase() === 'HEAD' ? 'HEAD' : 'GET';
  const contentType = CONTENT_TYPES[assetPath.slice(assetPath.lastIndexOf('.') + 1)];
  const controller = new AbortController();
  // Covers the body too: it is cleared only after the whole file has arrived.
  const timeout = setTimeout(() => controller.abort(), EXERCISE_3D_UPSTREAM_TIMEOUT_MS);

  try {
    const upstream = await fetch(`${origin}/${assetPath}`, {
      method,
      redirect: 'error',
      headers: { Accept: contentType },
      signal: controller.signal,
    });

    if (upstream.status === 404) {
      sendError(res, 404, '3D asset not found', 'ASSET_NOT_FOUND');
      return;
    }
    // A static host can answer 200 with an HTML page for a missing file. Caching that
    // as a clip for a year would break the guide, so treat it as a failure.
    if (!upstream.ok || upstream.headers.get('content-type')?.includes('text/html')) {
      sendError(res, 502, 'Upstream request failed', 'UPSTREAM_ERROR');
      return;
    }
    if (Number(upstream.headers.get('content-length') ?? 0) > EXERCISE_3D_MAX_BYTES) {
      controller.abort();
      sendError(res, 502, '3D asset is too large', 'ASSET_TOO_LARGE');
      return;
    }

    const body = method === 'GET' ? new Uint8Array(await upstream.arrayBuffer()) : undefined;
    if (body && body.byteLength > EXERCISE_3D_MAX_BYTES) {
      sendError(res, 502, '3D asset is too large', 'ASSET_TOO_LARGE');
      return;
    }

    res.setHeader('Content-Type', contentType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', EXERCISE_3D_CACHE_CONTROL);
    res.status(200).end(body);
  } catch (error) {
    const timedOut = error instanceof Error && error.name === 'AbortError';
    console.error('[exercise-3d]', timedOut ? 'Upstream timeout' : 'Upstream request failed');
    sendError(
      res,
      timedOut ? 504 : 502,
      timedOut ? 'Upstream request timed out' : 'Upstream request failed',
      timedOut ? 'UPSTREAM_TIMEOUT' : 'UPSTREAM_ERROR'
    );
  } finally {
    clearTimeout(timeout);
  }
}
