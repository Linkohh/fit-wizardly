import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REQUIRED_SETTINGS = ['VITE_PUBLIC_APP_ORIGIN', 'VITE_SUPABASE_URL', 'VITE_SUPABASE_ANON_KEY'];

function isRemoteOrigin(value) {
  if (!URL.canParse(value)) return false;
  const url = new URL(value);
  return (
    url.protocol === 'https:' &&
    url.origin === value &&
    !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
  );
}

export function validateApkBuild(variant, env, hasKeystore) {
  if (!['debug', 'preview', 'release'].includes(variant)) {
    throw new Error('Choose a debug, preview or release APK.');
  }
  if (variant === 'preview' && hasKeystore) {
    throw new Error('Preview builds must be unsigned. Use a checkout without keystore.properties.');
  }
  if (variant === 'release' && !hasKeystore) {
    throw new Error('Configure android/keystore.properties before building a release APK.');
  }

  const missing = REQUIRED_SETTINGS.filter((key) => !env[key]?.trim());
  if (missing.length) {
    throw new Error(`Set ${missing.join(', ')} in .env.local before building the APK.`);
  }
  const origin = env.VITE_PUBLIC_APP_ORIGIN.trim().replace(/\/+$/, '');
  if (!isRemoteOrigin(origin)) {
    throw new Error('VITE_PUBLIC_APP_ORIGIN must be a remote HTTPS origin without a path.');
  }
}

function buildApk(variant, env) {
  const android = path.resolve('android');
  validateApkBuild(variant, env, existsSync(path.join(android, 'keystore.properties')));

  const isPreview = variant === 'preview';
  if (isPreview && !process.env.ANDROID_PREVIEW_VERSION_CODE) {
    throw new Error('Set ANDROID_PREVIEW_VERSION_CODE to the preview CI run number.');
  }
  process.env.VITE_ANDROID_PREVIEW_UPDATES = String(isPreview);
  process.env.VITE_ANDROID_PREVIEW_BUILD = isPreview ? process.env.ANDROID_PREVIEW_VERSION_CODE : '';
  for (const script of ['build', 'android:sync']) {
    execFileSync(process.execPath, [process.env.npm_execpath, 'run', script], { stdio: 'inherit' });
  }
  const isWindows = process.platform === 'win32';
  const task = variant === 'debug' ? ':app:assembleDebug' : ':app:assembleRelease';
  execFileSync(isWindows ? 'gradlew.bat' : './gradlew', [task], {
    cwd: android,
    shell: isWindows,
    stdio: 'inherit',
  });

  const folder = isPreview ? 'release' : variant;
  const filename = isPreview ? 'app-release-unsigned.apk' : `app-${variant}.apk`;
  const apk = path.join(android, 'app/build/outputs/apk', folder, filename);
  if (!existsSync(apk)) throw new Error(`Expected APK was not generated at ${apk}`);
  process.stdout.write(`\nAPK ready at ${apk}\n`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const { loadEnv } = await import('vite');
    buildApk(process.argv[2], loadEnv('production', process.cwd(), 'VITE_'));
  } catch (error) {
    process.stderr.write(`APK build failed. ${error.message}\n`);
    process.exitCode = 1;
  }
}
