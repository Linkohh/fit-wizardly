import { handleDemo } from '../api/_lib/exerciseDemo';
import { isIP } from 'node:net';
import { parse } from 'node:querystring';
import {
  createApiGuard,
  createRateLimiter,
  withGuardedCors,
  type GuardRequest,
  type RateLimiter,
} from '../api/_lib/guard';
import { handleMotivationQuoteRequest } from '../src/lib/motivation/motivationQuoteEndpoint';
import { handleApiNinjasExerciseSearchRequest } from '../src/lib/services/api/apiNinjasExerciseEndpoint';
import { handleExercise3DProxyRequest } from '../src/lib/services/api/exercise3dEndpoints';
import { handleWgerProxyRequest } from '../src/lib/services/api/wgerEndpoints';

type DevResponse = {
  setHeader: (key: string, value: string) => void;
  status: (code: number) => DevResponse;
  json: (body: unknown) => void;
  end: (body?: Uint8Array | string) => void;
};

interface DevRoute {
  handle: (req: Pick<GuardRequest, 'method' | 'query'>, res: DevResponse) => Promise<unknown>;
  limiter: RateLimiter;
  methods?: string[];
}

const EXERCISE_3D_ROUTE = '/api/exercise-3d';

/** Stands in for the vercel.json rewrite: /api/exercise-3d/<file> becomes ?path=<file>. */
function rewriteExercise3DPath(path: string, query: NonNullable<GuardRequest['query']>) {
  const encoded = path.slice(EXERCISE_3D_ROUTE.length + 1);
  let file: string;
  try {
    file = decodeURIComponent(encoded);
  } catch {
    file = ''; // malformed encoding: the handler answers 400
  }
  // A second ?path= makes an array, as on Vercel, which the handler rejects.
  return { ...query, path: query.path === undefined ? file : [file, query.path].flat() };
}

// Plugin middleware runs before Vite checks Host. Only derive same-origin access
// from a localhost or IP address, including LAN addresses for iOS live reload.
function devOrigin(host: string | string[] | undefined, protocol: string): string | null {
  if (typeof host !== 'string') return null;
  const raw = `${protocol}://${host}`;
  if (!URL.canParse(raw)) return null;
  const { hostname, origin } = new URL(raw);
  if (raw.toLowerCase() !== origin) return null;
  const isLocal = hostname === 'localhost' || hostname.endsWith('.localhost');
  return isLocal || isIP(hostname.replace(/^\[|\]$/g, '')) ? origin : null;
}

/** Reuse production policies, with one limiter per endpoint and the actual socket IP. */
export function createDevApiRouter(env: Record<string, string>, protocol: 'http' | 'https') {
  const routes = new Map<string, DevRoute>([
    [
      '/api/exercise-search-ninjas',
      { handle: handleApiNinjasExerciseSearchRequest, limiter: createRateLimiter() },
    ],
    [
      '/api/motivation-quote',
      { handle: handleMotivationQuoteRequest, limiter: createRateLimiter() },
    ],
    ['/api/exercise-demo', { handle: handleDemo, limiter: createRateLimiter() }],
    ['/api/proxy-wger', { handle: handleWgerProxyRequest, limiter: createRateLimiter() }],
    [
      EXERCISE_3D_ROUTE,
      {
        handle: handleExercise3DProxyRequest,
        limiter: createRateLimiter({ limit: 180 }),
        methods: ['GET', 'HEAD'],
      },
    ],
  ]);

  return async (req: GuardRequest & { url?: string }, res: DevResponse): Promise<boolean> => {
    const url = req.url ?? '';
    const [path] = url.split('?', 1);
    const isExercise3DFile = path.startsWith(`${EXERCISE_3D_ROUTE}/`);
    const route = routes.get(isExercise3DFile ? EXERCISE_3D_ROUTE : path);
    if (!route) return false;

    const origin = devOrigin(req.headers?.host, protocol);
    if (!origin) {
      res.status(403).json({ error: 'Host not allowed', code: 'HOST_NOT_ALLOWED' });
      return true;
    }

    const guard = createApiGuard({
      methods: route.methods,
      limiter: route.limiter,
      env: { ALLOWED_ORIGINS: [origin, env.ALLOWED_ORIGINS].filter(Boolean).join(',') },
    });
    const { method, socket } = req;
    const headers = { origin: req.headers?.origin };
    if (!guard({ method, headers, socket }, res)) return true;

    const parsed = parse(url.slice(path.length + 1));
    const query = isExercise3DFile ? rewriteExercise3DPath(path, parsed) : parsed;
    await route.handle({ method, query }, withGuardedCors(res));
    return true;
  };
}
