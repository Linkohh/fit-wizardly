import { defineConfig, devices } from '@playwright/test';

const PORT = 5173;
const useExistingServer = process.env.PLAYWRIGHT_USE_EXISTING_SERVER === '1';
// Optional: run against an already-installed Chromium (e.g. a sandbox with a preinstalled
// browser that doesn't match this Playwright version). CI leaves it unset.
const chromiumExecutable = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE;

export default defineConfig({
  testDir: './playwright',
  // Needs its own build with the 3D flag on: playwright.exercise3d.config.ts.
  testIgnore: 'exercise-3d.smoke.spec.ts',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },
  webServer: useExistingServer
    ? undefined
    : {
        command: `npm run build && npm run preview -- --host 127.0.0.1 --port ${PORT}`,
        port: PORT,
        reuseExistingServer: !process.env.CI,
        timeout: 120000,
      },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        ...(chromiumExecutable ? { launchOptions: { executablePath: chromiumExecutable } } : {}),
      },
    },
    {
      name: 'firefox',
      use: {
        ...devices['Desktop Firefox'],
      },
    },
    {
      name: 'webkit',
      use: {
        ...devices['Desktop Safari'],
      },
      // CI's Linux WebKit draws the glass effects without a GPU: the same tests take about
      // four times as long there as on a Mac, so the usual 30 s and 5 s are not enough.
      ...(process.env.CI ? { timeout: 120_000, expect: { timeout: 30_000 } } : {}),
    },
  ],
});
