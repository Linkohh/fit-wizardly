import { describe, expect, it } from 'vitest';
import { validateApkBuild } from './build-android-apk.mjs';

const settings = {
  VITE_PUBLIC_APP_ORIGIN: 'https://beta.example.com/',
  VITE_SUPABASE_URL: 'https://project.example.com',
  VITE_SUPABASE_ANON_KEY: 'public-client-value',
};

describe('APK packaging', () => {
  it('allows a debug APK without the release keystore', () => {
    expect(() => validateApkBuild('debug', settings, false)).not.toThrow();
  });

  it('requires signing configuration for the release APK', () => {
    expect(() => validateApkBuild('release', settings, false)).toThrow('keystore.properties');
    expect(() => validateApkBuild('release', settings, true)).not.toThrow();
  });

  it('rejects unknown build types', () => {
    expect(() => validateApkBuild('other', settings, true)).toThrow('debug, preview or release');
  });

  it('isolates the preview build from local signing keys', () => {
    expect(() => validateApkBuild('preview', settings, false)).not.toThrow();
    expect(() => validateApkBuild('preview', settings, true)).toThrow('must be unsigned');
  });

  it.each(Object.keys(settings))('catches a missing %s before bundling', (key) => {
    const env = { ...settings, [key]: '  ' };
    expect(() => validateApkBuild('debug', env, false)).toThrow(key);
  });

  it.each(['https://localhost', 'http://beta.example.com', 'https://beta.example.com/api', 'bad'])(
    'rejects an unusable native API origin %s',
    (origin) => {
      const env = { ...settings, VITE_PUBLIC_APP_ORIGIN: origin };
      expect(() => validateApkBuild('debug', env, false)).toThrow('VITE_PUBLIC_APP_ORIGIN');
    },
  );
});
