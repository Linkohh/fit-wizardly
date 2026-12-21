import { expect, test, type Page, type Route } from '@playwright/test';

const ONBOARDING_STORAGE_KEY = 'fitwizard-onboarding';
const CONSENT_STORAGE_KEY = 'fitwizard_consent_v1';
const ANALYTICS_CONSENT_STORAGE_KEY = 'fitwizard_analytics_consent';
const WGER_API_PATTERN = '**/api/proxy-wger**';
const TRENDING_EXERCISE_PATTERN = '**/rest/v1/rpc/get_trending_exercises';

async function seedOnboarding(page: Page) {
  await page.addInitScript(({ storageKey, consentKey, analyticsConsentKey }) => {
    window.localStorage.setItem(
      storageKey,
      JSON.stringify({
        state: {
          isComplete: true,
          hasStarted: true,
          userData: {
            displayName: 'Codex',
            avatarEmoji: '💪',
            role: 'user',
            interestedGoals: ['strength'],
          },
        },
        version: 0,
      })
    );
    window.localStorage.setItem(consentKey, new Date().toISOString());
    window.localStorage.setItem(analyticsConsentKey, 'false');
  }, {
    storageKey: ONBOARDING_STORAGE_KEY,
    consentKey: CONSENT_STORAGE_KEY,
    analyticsConsentKey: ANALYTICS_CONSENT_STORAGE_KEY,
  });
}

async function openExercises(page: Page) {
  await page.route(WGER_API_PATTERN, (route) => route.abort());
  await page.route(TRENDING_EXERCISE_PATTERN, (route) => route.abort());
  await seedOnboarding(page);
  await page.goto('/exercises');
  await expect(page.getByRole('heading', { level: 1, name: /^exercise library$/i })).toBeVisible();
  await expect(catalogCards(page).first()).toBeVisible();
  // Where the catalog came from is a quiet footer: collapsed until opened.
  await page.getByTestId('catalog-source-details').locator('summary').click();
  await expect(page.getByText(/backup boot sequence active/i)).toBeVisible();
}

/** Exercise cards only. On phones the header's "Open menu" button also starts with "Open". */
function catalogCards(page: Page) {
  return page.getByRole('button', { name: /^Open (?!menu$)/ });
}

/**
 * Headings named after the exercise inside the detail dialog. There are two: the visually
 * hidden dialog title and the visible one, so open checks use `.first()` and close checks
 * expect none.
 */
function detailHeading(page: Page, exerciseName: string) {
  return page.getByRole('dialog').getByRole('heading', { name: exerciseName, exact: true });
}

async function closeExerciseDetails(page: Page) {
  const phoneCloseButton = page.getByRole('button', { name: /close exercise details/i });
  const standardCloseButton = page.getByRole('button', { name: /^close$/i });

  if (await phoneCloseButton.count()) {
    await phoneCloseButton.click();
    return;
  }

  await standardCloseButton.first().click();
}

test.describe('exercise library smoke', () => {
  test.use({ serviceWorkers: 'block' });
  for (const width of [1440, 834, 390]) {
    test(`keeps guidance keyboard accessible at ${width}px without a demo`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.route('**/api/exercise-demo**', (route) => route.fulfill({ status: 204 }));
      await openExercises(page);
      const search = page.getByRole('textbox', { name: /search exercise library/i });
      await search.fill('Dumbbell Rear Lunge');
      const card = page.getByRole('button', { name: 'Open Dumbbell Rear Lunge', exact: true }).first();
      const response = page.waitForResponse((result) => result.url().includes('/api/exercise-demo'));
      await card.press('Enter');
      const load = page.getByRole('button', { name: 'Load demo', exact: true });
      await expect(load).toHaveAccessibleDescription(/IP address with CrossFitOS/);
      const dialog = page.getByRole('dialog');
      const info = dialog.getByText('Exercise information', { exact: true });
      const notice = dialog.getByText(/IP address with CrossFitOS/);
      await expect(notice).toBeHidden();
      await expect(load.locator('..')).toHaveText('Load demo');
      await info.press('Enter');
      await dialog.getByText('Details', { exact: true }).press('Enter');
      await expect(notice).toBeVisible();
      await info.press('Enter');
      await load.press('Enter');
      expect((await response).status()).toBe(204);

      await expect(dialog.locator('ol li')).toHaveCount(3);
      await expect(dialog.locator('video')).toHaveCount(0);
      const more = dialog.getByText('Full instructions', { exact: true });
      await more.press('Enter');
      await expect(more.locator('..')).toHaveAttribute('open', '');
      await page.keyboard.press('Escape');
      await expect(dialog).toHaveCount(0);
      await expect(card).toBeFocused();
    });
  }

  test.describe('desktop', () => {
    test.use({ viewport: { width: 1440, height: 960 } });

    test('renders the desktop catalog and opens/closes a detail surface', async ({ page }) => {
      await openExercises(page);

      const firstCard = catalogCards(page).first();
      const accessibleName = await firstCard.getAttribute('aria-label');
      const exerciseName = accessibleName?.replace(/^Open\s+/, '') ?? '';

      await firstCard.click();
      await expect(detailHeading(page, exerciseName).first()).toBeVisible();
      await closeExerciseDetails(page);
      await expect(detailHeading(page, exerciseName)).toHaveCount(0);
    });
  });

  test.describe('tablet', () => {
    test.use({
      viewport: { width: 834, height: 1194 },
      hasTouch: true,
      isMobile: false,
    });

    test('keeps filters usable and catalog cards visible on tablet', async ({ page }) => {
      await openExercises(page);

      const search = page.getByRole('textbox', { name: /search exercise library/i });
      await search.fill('press');
      await expect(search).toHaveValue('press');
      await expect(catalogCards(page).first()).toBeVisible();
    });
  });

  test.describe('mobile', () => {
    test.use({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: async ({ browserName }, setMobile) => setMobile(browserName !== 'firefox'),
    });

    test('loads the attached catalog video on demand without spending provider quota', async ({ page }) => {
      const requests: string[] = [];
      await page.route('**/api/exercise-demo**', (route) => {
        requests.push('crossfitos');
        return route.abort();
      });
      await page.route('https://wger.de/media/exercise-video/**', (route) => {
        requests.push('wger');
        return route.abort();
      });
      await openExercises(page);
      const name = 'Seated Hip Adduction';
      await page.getByRole('textbox', { name: /search exercise library/i }).fill(name);
      await page.getByRole('button', { name: 'Open ' + name, exact: true }).first().tap();
      const drawer = page.getByRole('dialog');
      const load = drawer.getByRole('button', { name: 'Load demo' });
      await expect(load).toHaveAccessibleDescription(/with wger/);
      expect(requests).toEqual([]);
      await load.tap();
      await expect(drawer.getByRole('button', { name: 'Retry' })).toBeVisible();
      expect(requests).toContain('wger');
      expect(requests).not.toContain('crossfitos');
      await expect(drawer.getByRole('heading', { name: 'How to perform' })).toBeVisible();
    });

    test('offers demo search on an unmatched exercise without autoplaying a result', async ({ page }) => {
      const requests: string[] = [];
      await page.route('**/api/exercise-demo**', (route) => {
        const { searchParams } = new URL(route.request().url());
        requests.push(searchParams.get('selected') ?? searchParams.get('q') ?? '');
        if (searchParams.has('selected')) return route.fulfill({ status: 204 });
        return route.fulfill({ json: [{ id: 'goblet-squat', name: 'Goblet Squat', motion: 'rep' }] });
      });
      await openExercises(page);
      const name = 'Dumbbell Goblet Squat';
      await page.getByRole('textbox', { name: /search exercise library/i }).fill(name);
      await page.getByRole('button', { name: 'Open ' + name, exact: true }).first().tap();
      const drawer = page.getByRole('dialog');
      const load = drawer.getByRole('button', { name: 'Load demo' });
      await expect(load).toBeVisible();
      expect(requests).toEqual([]);
      await load.tap();
      await drawer.getByRole('button', { name: 'Next step' }).tap();
      await expect(drawer.getByText('Step guide · 2 / 3')).toBeVisible();
      const option = drawer.getByRole('button', { name: 'Goblet Squat', exact: true });
      await expect(option).toBeVisible();
      expect(requests).toEqual([name]);
      await option.tap();
      await expect(drawer.getByRole('button', { name: 'Retry' })).toBeVisible();
      expect(requests).toEqual([name, 'goblet-squat']);
      await expect(drawer.locator('ol li')).toHaveCount(3);
      await drawer.getByRole('button', { name: 'Change' }).tap();
      await expect(option).toBeVisible();
    });

    test('keeps steps readable through a stalled demo and asks again on reopen', async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      let capture!: (route: Route) => void;
      const pending = new Promise<Route>((resolve) => { capture = resolve; });
      await page.route('**/api/exercise-demo**', capture);
      await openExercises(page);
      await page.getByRole('textbox', { name: /search exercise library/i }).fill('Dumbbell Rear Lunge');
      const card = page.getByRole('button', { name: 'Open Dumbbell Rear Lunge', exact: true }).first();
      await card.tap();
      const drawer = page.getByRole('dialog');
      const load = drawer.getByRole('button', { name: 'Load demo' });
      await load.tap();
      const request = await pending;
      const status = drawer.getByRole('status');
      await expect(status).toHaveCount(1);
      await expect(drawer.locator('ol li')).toHaveCount(3);
      await request.abort();
      await expect(status).toContainText('Demo unavailable');
      await expect(drawer.locator('ol li').first()).toBeVisible();
      await closeExerciseDetails(page);
      await expect(drawer).toHaveCount(0);
      await card.tap();
      await expect(load).toBeVisible();
      await expect(status).toHaveCount(0);
    });

    test('uses the phone detail drawer and preserves local-first fallback behavior', async ({ page }) => {
      await openExercises(page);

      const firstCard = catalogCards(page).first();
      await firstCard.click();

      await expect(page.getByRole('button', { name: /close exercise details/i })).toBeVisible();
      await expect(page.getByRole('heading', { name: 'How to perform' })).toBeVisible();
      await page.getByText('Exercise information', { exact: true }).click();
      const source = page.getByText(/source and license/i);
      await expect(source).toBeHidden();
      await page.getByText('Details', { exact: true }).click();
      await expect(source).toBeVisible();
      await closeExerciseDetails(page);
    });
  });
});
