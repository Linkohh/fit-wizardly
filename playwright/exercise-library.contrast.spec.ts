import AxeBuilder from '@axe-core/playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';

/**
 * Contrast audit of the exercise library in dark and light, on a phone, in the states people
 * actually see. Fails on any WCAG AA text-contrast violation (axe "color-contrast").
 *
 * Why this exists: the old search results used hard-coded grey text that was unreadable on
 * the dark theme, and no test noticed. Colors must come from the theme tokens
 * (text-foreground, text-muted-foreground, bg-card), never fixed greys or white.
 */

const ONBOARDING_STORAGE_KEY = 'fitwizard-onboarding';
const CONSENT_STORAGE_KEY = 'fitwizard_consent_v1';
const ANALYTICS_CONSENT_STORAGE_KEY = 'fitwizard_analytics_consent';

async function seedOnboarding(page: Page) {
  await page.addInitScript(
    ({ storageKey, consentKey, analyticsConsentKey }) => {
      window.localStorage.setItem(
        storageKey,
        JSON.stringify({
          state: {
            isComplete: true,
            hasStarted: true,
            userData: { displayName: 'Contrast', avatarEmoji: '💪', role: 'user', interestedGoals: ['strength'] },
          },
          version: 0,
        })
      );
      window.localStorage.setItem(consentKey, new Date().toISOString());
      window.localStorage.setItem(analyticsConsentKey, 'false');
    },
    {
      storageKey: ONBOARDING_STORAGE_KEY,
      consentKey: CONSENT_STORAGE_KEY,
      analyticsConsentKey: ANALYTICS_CONSENT_STORAGE_KEY,
    }
  );
}

async function openExercises(page: Page) {
  // The bundled catalog is what gets audited: no live sync, no trending calls.
  await page.route('**/api/proxy-wger**', (route) => route.abort());
  await page.route('**/rest/v1/rpc/get_trending_exercises', (route) => route.abort());
  // One fixed "found online" answer, so that section can be audited too.
  await page.route('**/api/exercise-search-ninjas**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        results: [
          {
            id: 'api-ninjas:cable-row',
            name: 'Cable Row',
            targetMuscles: ['back', 'biceps'],
            equipment: ['cable'],
            source: 'api-ninjas',
          },
        ],
      }),
    })
  );
  await seedOnboarding(page);
  await page.goto('/exercises');
  await expect(page.getByRole('heading', { level: 1, name: /^exercise library$/i })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Open (?!menu$)/ }).first()).toBeVisible();
}

/** At most this many text elements are measured per distinct look (tag, color, size, weight). */
const MAX_MEASURED_PER_LOOK = 6;

/**
 * Axe cannot judge text drawn over a gradient or an image (the exercise cards), so it lists
 * those elements as "incomplete" instead of failing them. To avoid treating that as a pass,
 * measure them. Axe points at containers (a whole card), so first find the individual text
 * elements inside, then for each one: hide its text, photograph the background behind just
 * that element, and compute the worst contrast between its own text color and any pixel there.
 */
async function measuredProblems(page: Page, selectors: string[]): Promise<string[]> {
  // 1. Find the real text elements under the unverifiable containers and tag them.
  const leaves = await page.evaluate((containerSelectors) => {
    const seen = new Set<Element>();
    const found: { id: number; look: string }[] = [];
    for (const selector of containerSelectors) {
      let root: Element | null = null;
      try {
        root = document.querySelector(selector);
      } catch {
        root = null;
      }
      if (!root) continue;
      for (const element of [root, ...Array.from(root.querySelectorAll('*'))]) {
        if (seen.has(element)) continue;
        // The header brand ticker is a logotype: WCAG 1.4.3 sets no minimum contrast for brand
        // names, and its gradient-filled glyphs are the "background" this probe would photograph.
        if (element.closest('.brand-ticker')) continue;
        const ownText = Array.from(element.childNodes).some(
          (node) => node.nodeType === Node.TEXT_NODE && (node.textContent ?? '').trim() !== ''
        );
        if (!ownText) continue;
        const rect = element.getBoundingClientRect();
        const computed = getComputedStyle(element);
        if (rect.width === 0 || rect.height === 0 || computed.visibility === 'hidden') continue;
        seen.add(element);
        const id = found.length;
        element.setAttribute('data-contrast-probe', String(id));
        found.push({
          id,
          look: [element.tagName, computed.color, computed.fontSize, computed.fontWeight].join('|'),
        });
      }
    }
    return found;
  }, selectors);

  // 2. Cards repeat the same classes, so measure a handful per distinct look.
  const perLook = new Map<string, number>();
  const chosen = leaves.filter(({ look }) => {
    const count = perLook.get(look) ?? 0;
    perLook.set(look, count + 1);
    return count < MAX_MEASURED_PER_LOOK;
  });

  const sampler = await page.context().newPage();
  const problems: string[] = [];
  try {
    for (const { id } of chosen) {
      const element = page.locator(`[data-contrast-probe="${id}"]`).first();
      if ((await element.count()) === 0) continue;
      // Centered and instant: a sticky header or a smooth scroll still in motion would otherwise
      // end up in the photograph and corrupt the measurement.
      await element.evaluate((node) => node.scrollIntoView({ block: 'center', behavior: 'instant' }));
      await page.waitForTimeout(60);

      const style = await element.evaluate((node) => {
        const computed = getComputedStyle(node);
        return {
          color: computed.color,
          fontSize: parseFloat(computed.fontSize),
          fontWeight: parseInt(computed.fontWeight, 10) || 400,
          text: (node.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 40),
        };
      });

      await element.evaluate((node) => {
        const target = node as HTMLElement;
        target.dataset.measuredColor = target.style.getPropertyValue('color');
        target.style.setProperty('color', 'transparent', 'important');
        target.style.setProperty('text-shadow', 'none', 'important');
      });
      const clip = await element.boundingBox();
      if (!clip) throw new Error(`Missing contrast sample for ${style.text}`);
      let picture: Buffer;
      try {
        // WebKit can return transparent tiles in clipped screenshots after scrolling.
        // Capture the painted viewport and select the text rectangle in the sampler.
        picture = await page.screenshot({ scale: 'css', animations: 'disabled' });
      } finally {
        await element.evaluate((node) => {
          const target = node as HTMLElement;
          target.style.removeProperty('color');
          target.style.removeProperty('text-shadow');
          if (target.dataset.measuredColor) target.style.setProperty('color', target.dataset.measuredColor);
          delete target.dataset.measuredColor;
        });
      }

      const worst = await sampler.evaluate(
        async ({ base64, color, clip }) => {
          const image = new Image();
          image.src = `data:image/png;base64,${base64}`;
          await image.decode();
          const canvas = document.createElement('canvas');
          canvas.width = Math.ceil(clip.width);
          canvas.height = Math.ceil(clip.height);
          const context = canvas.getContext('2d', { willReadFrequently: true })!;
          context.drawImage(image, -Math.round(clip.x), -Math.round(clip.y));

          // Let the browser parse any CSS color (rgb, rgba, oklab, color(srgb ...)).
          const swatch = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
          swatch.fillStyle = color;
          swatch.fillRect(0, 0, 1, 1);
          const [fr, fg, fb, fa] = swatch.getImageData(0, 0, 1, 1).data;

          const channel = (value: number) => {
            const v = value / 255;
            return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
          };
          const luminance = (r: number, g: number, b: number) =>
            0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);

          const alpha = fa / 255;
          // Judge the middle of the box, where the text sits. A rounded pill's corners show
          // whatever is behind the pill (the photo), which the text never touches.
          const left = Math.floor(canvas.width * 0.15);
          const right = Math.max(left + 1, Math.ceil(canvas.width * 0.85));
          const top = Math.floor(canvas.height * 0.25);
          const bottom = Math.max(top + 1, Math.ceil(canvas.height * 0.75));
          const region = context.getImageData(left, top, right - left, bottom - top).data;
          const pixels = region;
          let min = Infinity;
          let worstPixel = [0, 0, 0];
          for (let i = 0; i < pixels.length; i += 4) {
            if (pixels[i + 3] === 0) throw new Error('Incomplete contrast screenshot');
            const br = pixels[i];
            const bg = pixels[i + 1];
            const bb = pixels[i + 2];
            // The text color sits on top of this pixel, blended by its own alpha.
            const text = luminance(
              fr * alpha + br * (1 - alpha),
              fg * alpha + bg * (1 - alpha),
              fb * alpha + bb * (1 - alpha)
            );
            const back = luminance(br, bg, bb);
            const ratio = (Math.max(text, back) + 0.05) / (Math.min(text, back) + 0.05);
            if (ratio < min) {
              min = ratio;
              worstPixel = [br, bg, bb];
            }
          }
          return { min, worstPixel };
        },
        { base64: picture.toString('base64'), color: style.color, clip }
      );

      const isLarge = style.fontSize >= 24 || (style.fontSize >= 18.66 && style.fontWeight >= 700);
      const needed = isLarge ? 3 : 4.5;
      if (worst.min < needed) {
        // CONTRAST_DEBUG_DIR=/some/folder saves the photographed background behind each flagged element.
        const debugDir = process.env.CONTRAST_DEBUG_DIR;
        if (debugDir) {
          mkdirSync(debugDir, { recursive: true });
          const safe = style.text.replace(/[^a-z0-9]+/gi, '-').slice(0, 24);
          writeFileSync(path.join(debugDir, `${test.info().title.replace(/\W+/g, '-')}-${safe}-${id}.png`), picture);
        }
        problems.push(
          `${worst.min.toFixed(2)} (needs ${needed}:1) "${style.text}" text ${style.color} on worst background rgb(${worst.worstPixel.join(', ')}) (measured from pixels)`
        );
      }
    }
  } finally {
    await sampler.close();
    await page.evaluate(() => {
      document.querySelectorAll('[data-contrast-probe]').forEach((node) => node.removeAttribute('data-contrast-probe'));
    });
  }
  return problems;
}

/** One readable line per failing element: colors, ratio, where. */
async function contrastProblems(page: Page, scope?: string): Promise<string[]> {
  // With a dialog open, everything behind it sits under an overlay: judge only the dialog.
  const builder = new AxeBuilder({ page }).withRules(['color-contrast']);
  const results = await (scope ? builder.include(scope) : builder).analyze();
  const failed = results.violations.flatMap((violation) =>
    violation.nodes.map((node) => {
      const data = node.any[0]?.data as
        | { fgColor?: string; bgColor?: string; contrastRatio?: number; expectedContrastRatio?: string }
        | undefined;
      const text = (node.html ?? '').replace(/\s+/g, ' ').slice(0, 90);
      return `${data?.contrastRatio ?? '?'} (needs ${data?.expectedContrastRatio ?? '4.5:1'}) ${data?.fgColor ?? '?'} on ${data?.bgColor ?? '?'} | ${node.target.join(' ')} | ${text}`;
    })
  );

  const unverifiable = results.incomplete
    .flatMap((item) => item.nodes.map((node) => node.target))
    .filter((target): target is [string] => target.length === 1 && typeof target[0] === 'string')
    .map((target) => target[0]);

  return [...failed, ...(await measuredProblems(page, unverifiable))];
}

for (const colorScheme of ['dark', 'light'] as const) {
  test.describe(`exercise library contrast (${colorScheme})`, () => {
    // An audit samples multiple rendered backgrounds on a full page of cards.
    test.describe.configure({ timeout: 75_000 });
    test.use({
      viewport: { width: 390, height: 844 },
      colorScheme,
      // No entrance animations: axe must read settled colors, not half-faded ones.
      contextOptions: { reducedMotion: 'reduce' },
      hasTouch: true,
      // Keep the same viewport and touch input on Firefox, which lacks mobile emulation.
      isMobile: async ({ browserName }, setMobile) => setMobile(browserName !== 'firefox'),
      serviceWorkers: 'block',
    });

    test('the catalog list', async ({ page }) => {
      await openExercises(page);
      expect(await contrastProblems(page)).toEqual([]);
    });

    test('search results', async ({ page }) => {
      await openExercises(page);
      await page.getByRole('textbox', { name: /search exercise library/i }).fill('calf');
      await expect(page.getByText(/^Showing \d+ of \d+ exercises$/)).toBeVisible();
      await page.waitForTimeout(500);
      expect(await contrastProblems(page)).toEqual([]);
    });

    test('"Also found online" and the no-match state', async ({ page }) => {
      await openExercises(page);
      await page.getByRole('textbox', { name: /search exercise library/i }).fill('qqqqzz');
      await expect(page.getByRole('region', { name: /also found online/i })).toBeVisible({ timeout: 10_000 });
      expect(await contrastProblems(page)).toEqual([]);
    });

    test('the saved-exercise notice after a refresh failure', async ({ page }) => {
      await openExercises(page);
      await expect(page.getByText(/showing saved exercises. couldn’t update the library/i)).toBeVisible();
      await expect(page.getByRole('button', { name: 'Retry', exact: true })).toBeEnabled();
      expect(await contrastProblems(page, '[aria-labelledby="exercise-list-heading"]')).toEqual([]);
    });

    test('the exercise diagnostics in About & Support', async ({ page }) => {
      await page.route('**/api/proxy-wger**', (route) => route.abort());
      await seedOnboarding(page);
      await page.goto('/profile');

      const summary = page.locator('summary', { hasText: 'Exercise library status' });
      await expect(summary).toBeVisible();
      await expect(page.getByText('Active source', { exact: true })).toHaveCount(0);
      await summary.press('Enter');
      await expect(page.getByText('Active source', { exact: true })).toBeVisible();
      const refresh = page.getByRole('button', { name: 'Refresh catalog', exact: true });
      await expect(refresh).toBeEnabled();
      // It fades back from its disabled look; judge its colors once that is over.
      await expect(refresh).toHaveCSS('opacity', '1');
      expect(await contrastProblems(page, '[data-testid="exercise-library-status"]')).toEqual([]);
    });

    test('Favorites with nothing saved yet', async ({ page }) => {
      await openExercises(page);
      await page.getByRole('button', { name: 'Favorites', exact: true }).click();
      await expect(page.getByText('No favorites yet')).toBeVisible();
      expect(await contrastProblems(page)).toEqual([]);
    });

    test('an exercise detail sheet', async ({ page }) => {
      await openExercises(page);
      await page.getByRole('button', { name: /^Open (?!menu$)/ }).first().click();
      await expect(page.getByRole('dialog')).toBeVisible();
      await page.waitForTimeout(500);
      expect(await contrastProblems(page, '[role="dialog"]')).toEqual([]);
    });
  });
}
