import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

/** 3D form guides end to end (R-32). Run with `npm run test:playwright:3d`. */

const HOST = 'fitwizard-3d-assets.pages.dev';

function trackAssetRequests(page: Page): string[] {
  const requests: string[] = [];
  page.on('request', (request) => {
    if (new URL(request.url()).host === HOST) requests.push(request.url());
  });
  return requests;
}

async function enterApp(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: 'I Agree & Continue' }).click();
  await expect(page).toHaveURL(/\/onboarding$/);
}

/** For tests that only need the library: past consent and onboarding. */
async function skipOnboarding(page: Page) {
  await enterApp(page);
  await page.getByRole('button', { name: 'Skip for now' }).click();
  await expect(page).not.toHaveURL(/\/onboarding$/);
}

/** Opens the 3D tab, accepting the one-time download notice if it shows. */
async function choose3d(page: Page) {
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: '3D', exact: true }).click();
  const show = dialog.getByRole('button', { name: 'Show 3D guide' });
  const viewer = page.getByTestId('exercise-3d-viewer');
  await expect(show.or(viewer)).toBeVisible();
  if (await show.isVisible()) await show.click();
}

async function openLibraryGuide(page: Page) {
  await page.goto('/exercises');
  const filter = page.getByRole('button', { name: '3D guides' });
  await filter.click();
  await expect(filter).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('exercise-card-3d-badge').first()).toBeVisible();
  await page.getByText('Open details', { exact: false }).first().click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  return dialog;
}

async function createPlan(page: Page) {
  await enterApp(page);
  await page.getByLabel('What should we call you?').fill('E2E Lifter');
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await page.getByRole('button', { name: /^Gain Muscle/ }).click();
  await page.getByRole('button', { name: "Let's Go!" }).click();
  await expect(page).toHaveURL(/\/wizard$/);
  const next = page.getByRole('button', { name: 'Next', exact: true });
  const step = (n: number) =>
    expect(page.getByRole('paragraph').filter({ hasText: `Step ${n} of 6` })).toBeVisible();
  await step(2);
  await next.click();
  await step(3);
  await page.getByRole('button', { name: 'Full Gym' }).click();
  await next.click();
  await step(4);
  await page.getByRole('searchbox', { name: 'Search muscles by name or nickname' }).fill('chest');
  await page
    .getByRole('region', { name: /Muscles matching/ })
    .getByRole('button', { name: 'Pectoralis Major', exact: true })
    .click();
  await next.click();
  await step(5);
  await next.click();
  await step(6);
  await page.getByRole('button', { name: 'Generate Plan' }).click();
  await expect(page).toHaveURL(/\/plan$/);
}

/** Opens the sheet's guide past the download notice and waits for the canvas. */
async function showGuide(page: Page) {
  await page.getByRole('dialog').getByRole('button', { name: 'Show 3D guide' }).click();
  await expect(page.getByTestId('exercise-3d-viewer').locator('canvas')).toBeVisible();
}

test('library: nothing loads before 3D, then every control works', async ({ page }) => {
  const requests = trackAssetRequests(page);
  await skipOnboarding(page);
  const dialog = await openLibraryGuide(page);
  expect(requests).toEqual([]);

  await dialog.getByRole('button', { name: '3D', exact: true }).click();
  await expect(dialog).toContainText('receives your IP address');
  expect(requests).toEqual([]);
  await dialog.getByRole('button', { name: 'Show 3D guide' }).click();
  const viewer = page.getByTestId('exercise-3d-viewer');
  await expect(viewer.locator('canvas')).toBeVisible();
  await expect.poll(() => requests.some((url) => url.endsWith('-female.bin'))).toBe(true);

  await viewer.getByRole('button', { name: 'Pause animation' }).click();
  await expect(viewer.getByRole('button', { name: 'Play animation' })).toBeVisible();

  const scrubber = viewer.getByRole('slider', { name: 'Animation frame' });
  await scrubber.fill('10');
  await expect(scrubber).toHaveValue('10');

  const muscle = viewer.getByRole('group', { name: 'Muscles worked' }).getByRole('button').nth(1);
  await muscle.click();
  await expect(muscle).toHaveAttribute('aria-pressed', 'true');

  const mistake = viewer.getByRole('group', { name: 'Common mistakes' }).getByRole('button').first();
  await mistake.click();
  await expect(mistake).toHaveAttribute('aria-pressed', 'true');
  const correct = viewer.getByRole('button', { name: 'Correct form' });
  await correct.click();
  await expect(correct).toHaveAttribute('aria-pressed', 'true');

  // A muscle badge below the viewer isolates the same muscle in 3D.
  await dialog.getByText('Muscles worked', { exact: true }).last().click();
  const badge = dialog.getByRole('button', { name: /^Show .+ in 3D$/ }).first();
  await badge.click();
  await expect(
    viewer.getByRole('group', { name: 'Muscles worked' }).locator('[aria-pressed="true"]')
  ).toHaveCount(1);

  await viewer.getByRole('button', { name: 'Male', exact: true }).click();
  await page.reload();
  const again = await openLibraryGuide(page);
  await choose3d(page);
  await expect(
    page.getByTestId('exercise-3d-viewer').getByRole('button', { name: 'Male', exact: true })
  ).toHaveAttribute('aria-pressed', 'true');
});

test('plan and workout: notice first, then the chosen mistake', async ({ page }) => {
  const requests = trackAssetRequests(page);
  await createPlan(page);

  await page.getByRole('button', { name: 'Tips' }).first().click();
  const chip = page.getByRole('button', { name: /^Avoid: / }).first();
  const label = (await chip.innerText()).replace(/^Avoid: /, '');
  await chip.click();
  await expect(page.getByRole('dialog')).toContainText('receives your IP address');
  expect(requests).toEqual([]);
  await showGuide(page);
  await expect(page.getByRole('dialog').getByRole('button', { name: label })).toHaveAttribute(
    'aria-pressed',
    'true'
  );
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();

  await page.getByRole('button', { name: 'Start Workout' }).first().click();
  await page.getByRole('button', { name: 'Skip For Today' }).click();
  await page.getByRole('button', { name: '3D Form' }).click();
  // Accepted once already on this visit: the guide opens straight away.
  await expect(page.getByTestId('exercise-3d-viewer').locator('canvas')).toBeVisible();
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Form cues & common mistakes' }).click();
  await page.getByRole('button', { name: /^Avoid: / }).first().click();
  await expect(page.getByTestId('exercise-3d-viewer').locator('canvas')).toBeVisible();
});

test('falls back cleanly when the file host is down', async ({ page }) => {
  await page.route(`https://${HOST}/**`, (route) => route.fulfill({ status: 503, body: 'down' }));
  await skipOnboarding(page);
  const dialog = await openLibraryGuide(page);
  await choose3d(page);
  await expect(page.getByTestId('exercise-3d-viewer')).toBeHidden();
  await expect(dialog.getByRole('button', { name: '3D', exact: true })).toBeHidden();
  await expect(dialog.getByRole('heading', { name: 'How to perform' })).toBeVisible();
});

for (const colorScheme of ['light', 'dark'] as const) {
  test(`3D controls pass contrast and keyboard checks (${colorScheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
    await createPlan(page);
    const opener = page.getByRole('button', { name: '3D Form' }).first();
    await opener.focus();
    await page.keyboard.press('Enter');
    const dialog = page.getByRole('dialog');

    const scan = async () => {
      // Let the open animation finish so colours are settled.
      await page.waitForTimeout(600);
      const results = await new AxeBuilder({ page })
        .include('[role="dialog"]')
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze();
      return results.violations
        .filter((v) => v.impact === 'serious' || v.impact === 'critical')
        .map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);
    };
    expect(await scan()).toEqual([]);
    await showGuide(page);
    expect(await scan()).toEqual([]);

    await dialog.getByRole('button', { name: 'Start', exact: true }).focus();
    await page.keyboard.press('Tab');
    expect(await dialog.evaluate((node) => node.contains(document.activeElement))).toBe(true);
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
  });
}

for (const colorScheme of ['light', 'dark'] as const) {
  test(`exercise window follows the theme with readable text (${colorScheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
    await skipOnboarding(page);
    const dialog = await openLibraryGuide(page);
    const scan = async () => {
      await page.waitForTimeout(800);
      const results = await new AxeBuilder({ page })
        .include('[role="dialog"]')
        .withRules(['color-contrast'])
        .analyze();
      return results.violations.flatMap((v) => v.nodes.map((n) => `${n.target.join(' ')}: ${n.any[0]?.message}`));
    };
    expect(await scan()).toEqual([]);
    await choose3d(page);
    await expect(page.getByTestId('exercise-3d-viewer').locator('canvas')).toBeVisible();
    expect(await scan()).toEqual([]);
    await expect(dialog).not.toContainText('Source and license');

    // Light theme means a light window, dark means dark.
    const lightness = await dialog.evaluate((node) => {
      const [r, g, b] = getComputedStyle(node).backgroundColor.match(/\d+/g)!.map(Number);
      return (r + g + b) / 3;
    });
    expect(lightness > 128).toBe(colorScheme === 'light');
  });
}

test('sources and licenses live on the credits page under Legal', async ({ page }) => {
  await skipOnboarding(page);
  await page.goto('/legal');
  await page.getByRole('link', { name: 'Exercise credits' }).click();
  await expect(page.getByText(/Mustafa Cihat Aykaş/)).toBeVisible();
  await page.getByRole('searchbox', { name: 'Search exercises' }).fill('arnold');
  await page.getByRole('button', { name: /Arnold/ }).first().click();
  await expect(page.getByRole('heading', { name: 'Source and license' })).toBeVisible();
});

test.describe('half open like a laptop', () => {
  // iPhone Duo's inner screen held upright: 669 × 951, the fold across the middle.
  test.use({ viewport: { width: 669, height: 951 } });

  test('library: the whole player fits above the fold, with room to see the figure', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'Only Chromium can fake the status bar.');
    const fold = 475;
    await page.addInitScript((crease) => {
      const half = (y: number) => ({ x: 0, y, width: innerWidth, height: crease });
      Object.defineProperty(window, 'viewport', { configurable: true, value: { segments: [half(0), half(crease)] } });
      Object.defineProperty(navigator, 'devicePosture', {
        configurable: true,
        value: { type: 'folded', addEventListener() {}, removeEventListener() {} },
      });
    }, fold);
    const session = await page.context().newCDPSession(page);
    await session.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 82 } });

    await skipOnboarding(page);
    await openLibraryGuide(page);
    await expect(page.locator('html')).toHaveAttribute('data-posture', 'tabletop');
    await choose3d(page);

    const slider = page.getByRole('slider', { name: 'Animation frame' });
    await expect(slider).toBeVisible();
    await expect
      .poll(async () => {
        const box = (await slider.boundingBox())!;
        return box.y + box.height;
      })
      .toBeLessThanOrEqual(fold);
    const figure = (await page.getByTestId('exercise-3d-viewer').locator('canvas').boundingBox())!;
    expect(figure.height).toBeGreaterThanOrEqual(160);
  });
});
