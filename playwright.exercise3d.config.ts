import { defineConfig, devices } from '@playwright/test';

/**
 * 3D form guide tests. They need the feature switched on at build time, so they
 * have their own build and server. `vite preview` serves the /api/exercise-3d
 * proxy, which fetches the real motion files, so these tests need network access.
 */
const PORT = 5174;
// Optional, as in playwright.config.ts: use an already-installed Chromium.
const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE;
const chrome = { ...devices['Desktop Chrome'], ...(executablePath ? { launchOptions: { executablePath } } : {}) };
const phone = { viewport: { width: 390, height: 844 } };

export default defineConfig({
  testDir: './playwright',
  testMatch: 'exercise-3d.smoke.spec.ts',
  fullyParallel: true,
  workers: 2,
  timeout: 90_000,
  expect: { timeout: 20_000 },
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: 'list',
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    // A service worker would hide asset requests from the test.
    serviceWorkers: 'block',
    trace: 'retain-on-failure',
  },
  webServer: {
    command:
      `npx vite build --outDir dist-3d-e2e --emptyOutDir && ` +
      `npx vite preview --outDir dist-3d-e2e --host 127.0.0.1 --port ${PORT} --strictPort`,
    env: {
      VITE_FEATURE_3D_EXERCISES: 'true',
      // Empty: the default, our own proxy. Also overrides any value in .env.local.
      VITE_EXERCISE_3D_BASE_URL: '',
    },
    port: PORT,
    reuseExistingServer: false,
    timeout: 180_000,
  },
  projects: [
    { name: 'chromium', use: chrome },
    { name: 'chromium-phone', use: { ...chrome, ...phone } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
    { name: 'webkit-phone', use: { ...devices['Desktop Safari'], ...phone } },
  ],
});
