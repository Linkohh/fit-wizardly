import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';

/**
 * The 3D muscle selector in Create Plan, on every screen shape it ships to, under the
 * production Content-Security-Policy. The 2D diagram must take over when 3D cannot run.
 */

// The service worker would hide the routes below, and is not under test here.
test.use({ serviceWorkers: 'block' });

const vercel = JSON.parse(readFileSync('vercel.json', 'utf8')) as {
  headers: { headers: { key: string; value: string }[] }[];
};
const CSP = vercel.headers.flatMap((rule) => rule.headers).find((h) => h.key === 'Content-Security-Policy')!.value;

async function openMuscleStep(page: Page) {
  await page.route('**/*', async (route) => {
    if (route.request().resourceType() !== 'document') return route.fallback();
    const response = await route.fetch();
    await route.fulfill({ response, headers: { ...response.headers(), 'content-security-policy': CSP } });
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'I Agree & Continue' }).click();
  await expect(page).toHaveURL(/\/onboarding$/);
  await page.getByLabel('What should we call you?').fill('E2E Anatomy');
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await page.getByRole('button', { name: /^Gain Muscle/ }).click();
  await page.getByRole('button', { name: "Let's Go!" }).click();
  await expect(page).toHaveURL(/\/wizard$/);
  await page.evaluate(() => {
    const saved = JSON.parse(localStorage.getItem('fitwizard-wizard') ?? '{"state":{},"version":0}');
    saved.state = { ...saved.state, currentStep: 'anatomy', currentStepIndex: 3 };
    localStorage.setItem('fitwizard-wizard', JSON.stringify(saved));
  });
  await page.reload();
}

const targets = (page: Page) =>
  page.evaluate(
    () => JSON.parse(localStorage.getItem('fitwizard-wizard') ?? '{}').state?.selections?.targetMuscles ?? [],
  ) as Promise<string[]>;

const stage = (page: Page) => page.getByTestId('anatomy-3d-stage');

async function ready(page: Page) {
  await expect(page.getByRole('button', { name: 'Reset view' })).toBeVisible({ timeout: 30_000 });
  await stage(page).scrollIntoViewIfNeeded();
}

/** A point on the front of the chest, from how the body is framed in the stage. */
async function chest(page: Page) {
  const box = (await stage(page).boundingBox())!;
  const bodyPixels = Math.min(box.height / 1.14, (box.width / 0.72) * 1.55);
  return { x: box.x + box.width / 2 + bodyPixels * 0.055, y: box.y + box.height / 2 - bodyPixels * 0.29 };
}

const SCREENS = [
  { name: 'desktop', viewport: { width: 1280, height: 900 }, touch: false },
  { name: 'tablet', viewport: { width: 820, height: 1180 }, touch: true },
  { name: 'phone', viewport: { width: 390, height: 844 }, touch: true },
  { name: 'foldable-closed', viewport: { width: 344, height: 882 }, touch: true },
  { name: 'foldable-open', viewport: { width: 884, height: 1104 }, touch: true },
  { name: 'duo-open-landscape', viewport: { width: 1000, height: 710 }, touch: true },
];

for (const screen of SCREENS) {
  test.describe(screen.name, () => {
    test.use({ viewport: screen.viewport, hasTouch: screen.touch });

    test('tap picks a muscle group, a drag only turns the body', async ({ page }, testInfo) => {
      const errors: string[] = [];
      page.on('pageerror', (error) => errors.push(error.message));
      page.on('console', (message) => {
        if (/Content Security Policy|THREE\./.test(message.text())) errors.push(message.text());
      });
      await openMuscleStep(page);
      await ready(page);

      const point = await chest(page);
      const press = () =>
        screen.touch ? page.touchscreen.tap(point.x, point.y) : page.mouse.click(point.x, point.y);
      await press();
      await expect.poll(() => targets(page)).toEqual(['chest']);
      await page.screenshot({ path: process.env.ANATOMY_SHOTS ? `${process.env.ANATOMY_SHOTS}/${screen.name}.png` : testInfo.outputPath('selected.png') });
      await press();
      await expect.poll(() => targets(page)).toEqual([]);

      await page.mouse.move(point.x, point.y);
      await page.mouse.down();
      await page.mouse.move(point.x + 90, point.y, { steps: 6 });
      await page.mouse.up();
      await page.waitForTimeout(200);
      expect(await targets(page)).toEqual([]);

      const before = await stage(page).screenshot();
      await page.mouse.move(point.x, point.y);
      await page.mouse.wheel(0, -400);
      await expect.poll(async () => (await stage(page).screenshot()).equals(before)).toBe(false);

      const box = (await stage(page).boundingBox())!;
      expect(box.height).toBeGreaterThan(240);
      expect(box.x + box.width).toBeLessThanOrEqual(screen.viewport.width + 1);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
      expect(errors).toEqual([]);
    });
  });
}

test('keyboard, body switch, layers and fold keep the selection', async ({ page }) => {
  await page.setViewportSize({ width: 884, height: 1104 });
  await openMuscleStep(page);
  await ready(page);

  await page.getByTestId('anatomy-3d').getByRole('button', { name: 'Biceps (Left)', exact: true }).focus();
  await page.keyboard.press('Enter');
  await expect.poll(() => targets(page)).toEqual(['biceps']);

  await stage(page).locator('canvas').evaluate((canvas) => canvas.setAttribute('data-first', 'yes'));
  const male = page.waitForResponse('**/models/anatomy-male-v1.glb');
  await page.getByRole('button', { name: 'Male', exact: true }).click();
  expect((await male).ok()).toBe(true);
  await expect(page.getByRole('button', { name: 'Male', exact: true })).toHaveAttribute('aria-pressed', 'true');

  await page.setViewportSize({ width: 344, height: 882 });
  await expect(stage(page).locator('canvas')).toHaveAttribute('data-first', 'yes');
  await expect(page.getByRole('button', { name: 'Male', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('anatomy-3d').getByRole('button', { name: 'Biceps (Left)', exact: true })).toHaveAttribute('aria-pressed', 'true');

  await page.getByTestId('layer-toggle').getByRole('radio', { name: 'Deep' }).click();
  await expect(page.getByTestId('anatomy-3d').getByRole('button', { name: 'Brachialis (Left)', exact: true })).toBeAttached();
  expect(await targets(page)).toEqual(['biceps']);

  await page.getByRole('button', { name: 'Back', exact: true }).first().click();
  await stage(page).scrollIntoViewIfNeeded();
  await page.waitForTimeout(600);
  if (process.env.ANATOMY_SHOTS) await page.screenshot({ path: `${process.env.ANATOMY_SHOTS}/male-deep-back.png` });
});

test('buttons zoom and turn for anyone who would rather not drag', async ({ page }) => {
  await page.setViewportSize({ width: 344, height: 882 });
  await openMuscleStep(page);
  await ready(page);
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  const shot = (name: string) =>
    process.env.ANATOMY_SHOTS ? page.screenshot({ path: `${process.env.ANATOMY_SHOTS}/${name}.png` }) : Promise.resolve();

  await expect(page.getByText(/Tap to pick/)).toBeVisible();
  await shot('controls-first-visit');
  await expect(button('Move up')).toHaveCount(0);
  await button('Zoom in').click();
  await expect(button('Move up')).toBeVisible();
  await expect(page.getByText(/Tap to pick/)).toBeHidden();
  await button('Move up').click();
  await shot('controls-zoomed');
  await button('Zoom out').click();
  await button('Zoom out').click();
  await expect(button('Move up')).toHaveCount(0);

  await button('Move and zoom options').click();
  await page.getByRole('switch', { name: 'Turn buttons' }).click();
  await page.getByRole('switch', { name: 'Drag to turn' }).click();
  await shot('controls-options');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('switch')).toHaveCount(0);

  // Zoomed out twice above, so go back to the full-size view first.
  await button('Reset view').click();
  // Dragging is off: after a drag the chest is still where it was.
  const point = await chest(page);
  await page.mouse.move(point.x, point.y);
  await page.mouse.down();
  await page.mouse.move(point.x + 100, point.y, { steps: 5 });
  await page.mouse.up();
  await page.mouse.click(point.x, point.y);
  await expect.poll(() => targets(page)).toEqual(['chest']);
  await page.mouse.click(point.x, point.y);
  await expect.poll(() => targets(page)).toEqual([]);

  // Four turns of the button are half a circle, so the buttocks face the viewer.
  for (let turn = 0; turn < 4; turn += 1) await button('Turn left').click();
  const view = (await stage(page).boundingBox())!;
  const bodyPixels = Math.min(view.height / 1.14, (view.width / 0.72) * 1.55);
  await page.mouse.click(view.x + view.width / 2 + bodyPixels * 0.05, view.y + view.height / 2 - bodyPixels * 0.04);
  await expect.poll(() => targets(page)).toEqual(['glutes']);
  await shot('controls-turned');
});

test('a model that cannot load leaves the 2D diagram', async ({ page }) => {
  await page.route('**/models/*.glb', (route) => route.abort());
  await openMuscleStep(page);
  await expect(page.locator('svg [role="button"]').first()).toBeVisible({ timeout: 30_000 });
  await expect(stage(page)).toHaveCount(0);
});

test('a device without WebGL gets the 2D diagram', async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
      if (type.includes('webgl')) return null;
      return (original as (...args: unknown[]) => unknown).call(this, type, ...rest);
    } as typeof original;
  });
  await openMuscleStep(page);
  await expect(page.locator('svg [role="button"]').first()).toBeVisible({ timeout: 30_000 });
  await expect(stage(page)).toHaveCount(0);
});

test.describe('small phone', () => {
  test.use({ viewport: { width: 320, height: 568 }, hasTouch: true });

  test('the buttons can be hidden, leaving one options button, and brought back', async ({ page }) => {
    await openMuscleStep(page);
    await ready(page);
    const options = page.getByRole('button', { name: 'Move and zoom options' });
    await options.click();
    await page.getByRole('switch', { name: 'Show buttons' }).click();
    // Everything in the options stays on screen.
    for (const name of ['Female', 'Male', 'Reset view']) {
      await expect(page.getByRole('button', { name, exact: true })).toBeInViewport();
    }
    await page.keyboard.press('Escape');
    for (const name of ['Zoom in', 'Zoom out', 'Reset view', 'Female']) {
      await expect(page.getByRole('button', { name, exact: true })).toHaveCount(0);
    }

    const point = await chest(page);
    await page.touchscreen.tap(point.x, point.y);
    await expect.poll(() => targets(page)).toContain('chest');

    await options.click();
    await page.getByRole('switch', { name: 'Show buttons' }).click();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('button', { name: 'Zoom in' })).toBeVisible();
  });
});

test.describe('limitations', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test('muscles near a chosen limitation are marked, until they are picked', async ({ page }) => {
    await openMuscleStep(page);
    await page.evaluate(() => {
      const saved = JSON.parse(localStorage.getItem('fitwizard-wizard')!);
      saved.state.selections = { ...saved.state.selections, constraints: ['knee_injury', 'shoulder_injury'] };
      localStorage.setItem('fitwizard-wizard', JSON.stringify(saved));
    });
    await page.reload();
    await ready(page);

    await expect(page.getByTestId('limitation-note')).toHaveText(
      'Amber marks muscles near: Shoulder Limitation · Knee Limitation',
    );
    const thigh = page.getByRole('button', { name: /^Rectus Femoris \(Left\)/ });
    await expect(thigh).toHaveAccessibleName('Rectus Femoris (Left) - Near a limitation');

    await thigh.press('Enter');
    await expect.poll(() => targets(page)).toContain('quads');
    await expect(thigh).toHaveAccessibleName('Rectus Femoris (Left)');
  });
});
