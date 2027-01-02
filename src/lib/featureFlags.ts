import { apiUrl } from '@/lib/apiBase';
import { isNativeApp } from '@/lib/platform';

/**
 * Feature flags for surfaces that are not part of the v1 store release.
 *
 * Contract (docs/project/CONTRACTS.md): lanes call `isFeatureEnabled(flag)`
 * and never read the env variables directly, so tests can mock one function.
 *
 * Both flags default to off. Set `VITE_FEATURE_CIRCLES=true` or
 * `VITE_FEATURE_COACH=true` in `.env.local` (or in Vercel) to turn a surface on.
 */

export type FeatureFlag = 'circles' | 'coach' | 'exercise3d';

/**
 * Each variable is named in full. A computed `import.meta.env[key]` would make
 * Vite write every `VITE_` value on the build machine into the app.
 */
const FLAG_VALUES: Record<FeatureFlag, () => unknown> = {
  circles: () => import.meta.env.VITE_FEATURE_CIRCLES,
  coach: () => import.meta.env.VITE_FEATURE_COACH,
  exercise3d: () => import.meta.env.VITE_FEATURE_3D_EXERCISES,
};

export function isFeatureEnabled(flag: FeatureFlag): boolean {
  const rawValue = FLAG_VALUES[flag]();
  return typeof rawValue === 'string' && rawValue.trim().toLowerCase() === 'true';
}

/**
 * The 3D muscle map in Create Plan. Unlike the flags above it is on unless
 * VITE_FEATURE_3D_ANATOMY is "false", which brings back the 2D diagram.
 */
export function isAnatomy3DEnabled(): boolean {
  const rawValue: unknown = import.meta.env.VITE_FEATURE_3D_ANATOMY;
  return !(typeof rawValue === 'string' && rawValue.trim().toLowerCase() === 'false');
}

function isLoopbackHost(hostname: string): boolean {
  const normalized = hostname.replace(/^\[/, '').replace(/\]$/, '');
  return (
    normalized === 'localhost' ||
    normalized === '127.0.0.1' ||
    normalized === '::1' ||
    normalized.endsWith('.localhost')
  );
}

function isPrivateLanHost(hostname: string): boolean {
  if (hostname.endsWith('.local')) return true;
  const ipv4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(hostname);
  if (!ipv4) return false;
  const octets = [Number(ipv4[1]), Number(ipv4[2]), Number(ipv4[3]), Number(ipv4[4])];
  if (octets.some((n) => n < 0 || n > 255)) return false;
  const [a, b] = octets;
  return a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168);
}

/** The asset bundle this build is made for. Matches VERSION in scripts/export-3d-assets.mjs. */
export const DEFAULT_EXERCISE_3D_VERSION = 'v2-f28f0b3';

const EXERCISE_3D_PROXY_PATH = '/api/exercise-3d/';
/** Our static file host. Only the proxy may contact it, so it never sees a user's IP address. */
const EXERCISE_3D_ASSET_HOST = 'fitwizard-3d-assets.pages.dev';
const EXERCISE_3D_VERSION_PATTERN = /^v[0-9]+-[a-f0-9]{7,40}$/;

function isSafeAssetUrl(url: URL): boolean {
  if (url.search || url.hash) return false;
  if (url.protocol === 'https:') return true;
  return (
    url.protocol === 'http:' &&
    (isLoopbackHost(url.hostname) ||
      (Boolean(import.meta.env.DEV) && isPrivateLanHost(url.hostname)))
  );
}

/**
 * The 3D files through our own `/api/exercise-3d` proxy. Null on native when
 * VITE_PUBLIC_APP_ORIGIN is missing or unsafe: `/api` does not exist inside the app.
 */
export function resolveFirstPartyExercise3DUrl(
  version: string = DEFAULT_EXERCISE_3D_VERSION
): string | null {
  if (!EXERCISE_3D_VERSION_PATTERN.test(version)) return null;
  const url = apiUrl(`${EXERCISE_3D_PROXY_PATH}${version}`);
  if (!isNativeApp()) return url;
  return URL.canParse(url) && isSafeAssetUrl(new URL(url)) ? url : null;
}

/**
 * Validated base URL for 3D exercise assets (`clips/`, `rigs/`, `skins/`, `equipment/`).
 * Our own proxy unless VITE_EXERCISE_3D_BASE_URL names another host. A variable that still
 * points at our static file host is sent through the proxy too. Custom hosts need HTTPS,
 * except loopback (and private LAN hosts during local dev). Never throws.
 */
export function getExercise3DBaseUrl(): string | null {
  const rawValue: unknown = import.meta.env.VITE_EXERCISE_3D_BASE_URL;
  const trimmed = typeof rawValue === 'string' ? rawValue.trim().replace(/\/+$/, '') : '';
  if (!trimmed) return resolveFirstPartyExercise3DUrl();

  if (trimmed.startsWith(EXERCISE_3D_PROXY_PATH)) {
    return resolveFirstPartyExercise3DUrl(trimmed.slice(EXERCISE_3D_PROXY_PATH.length));
  }

  if (!URL.canParse(trimmed)) return null;
  const parsed = new URL(trimmed);
  if (!isSafeAssetUrl(parsed)) return null;
  if (parsed.hostname === EXERCISE_3D_ASSET_HOST) {
    return resolveFirstPartyExercise3DUrl(parsed.pathname.slice(1) || undefined);
  }

  return parsed.toString().replace(/\/+$/, '');
}

export function isExercise3DEnabled(): boolean {
  return isFeatureEnabled('exercise3d') && getExercise3DBaseUrl() !== null;
}
