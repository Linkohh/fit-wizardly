import { afterEach, describe, expect, it, vi } from 'vitest';
import { getExercise3DBaseUrl, isExercise3DEnabled, isFeatureEnabled } from './featureFlags';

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

  it('requires both VITE_FEATURE_3D_EXERCISES=true and a valid base URL', () => {
    vi.stubEnv('VITE_FEATURE_3D_EXERCISES', 'true');
    vi.stubEnv('VITE_EXERCISE_3D_BASE_URL', '');
    expect(isExercise3DEnabled()).toBe(false);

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
