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

/**
 * Validated base URL for 3D exercise assets (`catalog.json`, `clips/`, `rigs/`, `skins/`, `equipment/`).
 * Requires HTTPS outside loopback hosts (or private LAN hosts during local dev) and never throws.
 */
export function getExercise3DBaseUrl(): string | null {
  const rawValue: unknown = import.meta.env.VITE_EXERCISE_3D_BASE_URL;
  if (typeof rawValue !== 'string') return null;

  const trimmed = rawValue.trim();
  if (!trimmed) return null;

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  if (parsed.search || parsed.hash) {
    return null;
  }

  const isAllowedHttp =
    parsed.protocol === 'http:' &&
    (isLoopbackHost(parsed.hostname) ||
      (Boolean(import.meta.env.DEV) && isPrivateLanHost(parsed.hostname)));
  if (parsed.protocol !== 'https:' && !isAllowedHttp) {
    return null;
  }

  return parsed.toString().replace(/\/+$/, '');
}

export function isExercise3DEnabled(): boolean {
  return isFeatureEnabled('exercise3d') && getExercise3DBaseUrl() !== null;
}
