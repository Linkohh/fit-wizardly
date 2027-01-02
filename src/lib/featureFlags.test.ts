import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { getExercise3DBaseUrl, isExercise3DEnabled, isFeatureEnabled } from './featureFlags';

const platform = vi.hoisted(() => ({ native: false }));
vi.mock('@/lib/platform', () => ({ isNativeApp: () => platform.native }));

describe('isFeatureEnabled', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('is off when the variable is not set', () => {
    vi.stubEnv('VITE_FEATURE_CIRCLES', '');
    vi.stubEnv('VITE_FEATURE_COACH', '');

    expect(isFeatureEnabled('circles')).toBe(false);
    expect(isFeatureEnabled('coach')).toBe(false);
  });

  it('is on only for the value "true"', () => {
    vi.stubEnv('VITE_FEATURE_CIRCLES', 'true');
    vi.stubEnv('VITE_FEATURE_COACH', ' TRUE ');

    expect(isFeatureEnabled('circles')).toBe(true);
    expect(isFeatureEnabled('coach')).toBe(true);
  });

  it('treats any other value as off', () => {
    vi.stubEnv('VITE_FEATURE_CIRCLES', '1');
    vi.stubEnv('VITE_FEATURE_COACH', 'yes');

    expect(isFeatureEnabled('circles')).toBe(false);
    expect(isFeatureEnabled('coach')).toBe(false);
  });

  it('reads each flag independently', () => {
    vi.stubEnv('VITE_FEATURE_CIRCLES', 'true');
    vi.stubEnv('VITE_FEATURE_COACH', 'false');

    expect(isFeatureEnabled('circles')).toBe(true);
    expect(isFeatureEnabled('coach')).toBe(false);
  });
});

describe('isExercise3DEnabled', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('needs only VITE_FEATURE_3D_EXERCISES=true, and accepts a custom asset host', () => {
    vi.stubEnv('VITE_FEATURE_3D_EXERCISES', 'true');
    vi.stubEnv('VITE_EXERCISE_3D_BASE_URL', '');
    expect(isExercise3DEnabled()).toBe(true);

    vi.stubEnv('VITE_EXERCISE_3D_BASE_URL', 'https://assets.example.com/3d/');
    expect(getExercise3DBaseUrl()).toBe('https://assets.example.com/3d');
    expect(isExercise3DEnabled()).toBe(true);

    vi.stubEnv('VITE_FEATURE_3D_EXERCISES', 'false');
    expect(isExercise3DEnabled()).toBe(false);
  });

  it('allows http only for loopback hosts and rejects unsafe or malformed URLs', () => {
    vi.stubEnv('VITE_FEATURE_3D_EXERCISES', 'true');

    vi.stubEnv('VITE_EXERCISE_3D_BASE_URL', 'http://localhost:8090/');
    expect(getExercise3DBaseUrl()).toBe('http://localhost:8090');
    expect(isExercise3DEnabled()).toBe(true);

    vi.stubEnv('VITE_EXERCISE_3D_BASE_URL', 'http://127.0.0.1:8090/data/');
    expect(getExercise3DBaseUrl()).toBe('http://127.0.0.1:8090/data');

    vi.stubEnv('DEV', true);
    vi.stubEnv('VITE_EXERCISE_3D_BASE_URL', 'http://192.168.1.42:8090/');
    expect(getExercise3DBaseUrl()).toBe('http://192.168.1.42:8090');

    vi.stubEnv('DEV', false);
    expect(getExercise3DBaseUrl()).toBeNull();

    vi.stubEnv('VITE_EXERCISE_3D_BASE_URL', 'http://assets.example.com/3d');
    expect(getExercise3DBaseUrl()).toBeNull();
    expect(isExercise3DEnabled()).toBe(false);

    vi.stubEnv('VITE_EXERCISE_3D_BASE_URL', 'not-a-url');
    expect(getExercise3DBaseUrl()).toBeNull();

    vi.stubEnv('VITE_EXERCISE_3D_BASE_URL', 'https://assets.example.com/3d?token=abc');
    expect(getExercise3DBaseUrl()).toBeNull();
  });
});

describe('getExercise3DBaseUrl through our own proxy', () => {
  const PROXY = '/api/exercise-3d/v2-f28f0b3';

  beforeEach(() => {
    vi.stubEnv('VITE_EXERCISE_3D_BASE_URL', '');
    vi.stubEnv('VITE_PUBLIC_APP_ORIGIN', '');
  });

  afterEach(() => {
    platform.native = false;
    vi.unstubAllEnvs();
  });

  it('is the default on the web', () => {
    expect(getExercise3DBaseUrl()).toBe(PROXY);
  });

  it.each([
    ['https://fitwizard-3d-assets.pages.dev/v2-f28f0b3', PROXY],
    ['https://fitwizard-3d-assets.pages.dev/v2-f28f0b3/', PROXY],
    ['https://fitwizard-3d-assets.pages.dev/v3-abcdef0', '/api/exercise-3d/v3-abcdef0'],
    ['https://fitwizard-3d-assets.pages.dev', PROXY],
    ['/api/exercise-3d/v2-f28f0b3/', PROXY],
  ])('sends %s through the proxy', (configured, expected) => {
    vi.stubEnv('VITE_EXERCISE_3D_BASE_URL', configured);
    expect(getExercise3DBaseUrl()).toBe(expected);
  });

  it.each([
    'https://fitwizard-3d-assets.pages.dev/other',
    '/api/exercise-3d/',
    '/api/exercise-3d/../proxy-wger',
    '/somewhere/else',
  ])('rejects %s', (configured) => {
    vi.stubEnv('VITE_EXERCISE_3D_BASE_URL', configured);
    expect(getExercise3DBaseUrl()).toBeNull();
  });

  it('uses the deployed site on native, and turns 3D off when that is missing or unsafe', () => {
    platform.native = true;
    vi.stubEnv('VITE_FEATURE_3D_EXERCISES', 'true');
    expect(getExercise3DBaseUrl()).toBeNull();
    expect(isExercise3DEnabled()).toBe(false);

    vi.stubEnv('VITE_PUBLIC_APP_ORIGIN', 'http://app.example.com');
    expect(getExercise3DBaseUrl()).toBeNull();

    vi.stubEnv('VITE_PUBLIC_APP_ORIGIN', 'https://app.example.com/');
    expect(getExercise3DBaseUrl()).toBe(`https://app.example.com${PROXY}`);
    expect(isExercise3DEnabled()).toBe(true);
  });
});
