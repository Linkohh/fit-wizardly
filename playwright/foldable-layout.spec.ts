import { expect, test, type Locator, type Page } from '@playwright/test';

/**
 * Layout rules for narrow foldable screens (iPhone Duo closed, Android cover screens)
 * that only a real browser can measure.
 */

test.skip(({ browserName }) => browserName === 'firefox', 'Chromium and WebKit, as the apps use.');

/** Guest setup: consent, onboarding, then the shortest way through Create Plan. */
async function makePlan(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: 'I Agree & Continue' }).click();
  await page.getByLabel('What should we call you?').fill('E2E Lifter');
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await page.getByRole('button', { name: /^Gain Muscle/ }).click();
  await page.getByRole('button', { name: "Let's Go!" }).click();
  await expect(page).toHaveURL(/\/wizard$/);

  const step = (n: number) =>
    expect(page.getByRole('paragraph').filter({ hasText: `Step ${n} of 6` })).toBeVisible();
  const next = page.getByRole('button', { name: 'Next', exact: true });
  await step(2);
  await next.click();
  await step(3);
  await page.getByRole('button', { name: 'Full Gym' }).click();
  await next.click();
  await step(4);
  await page.getByRole('button', { name: 'Let FitWizard choose' }).click();
  await next.click();
  await step(5);
  await next.click();
  await step(6);
  await page.getByRole('button', { name: 'Generate Plan' }).click();
  await expect(page).toHaveURL(/\/plan$/);
}

/** What the side pill publishes when the system gives it a strip on the right. */
const reserveStrip = (page: Page) =>
  page.evaluate(() => document.documentElement.style.setProperty('--app-shell-nav-trailing', '80px'));

test.describe('narrow foldable screens', () => {
  test.use({ viewport: { width: 560, height: 800 } });

  test("the plan's bottom bar stops where the side pill's strip starts", async ({ page }) => {
    await makePlan(page);
    await reserveStrip(page);

    const button = page.getByRole('button', { name: 'Edit Selections' });
    await expect(button).toBeVisible();
    const box = (await button.boundingBox())!;
    expect(box.x + box.width).toBeLessThanOrEqual(560 - 80);
  });

  test('pop-up messages stay clear of a camera column at the side', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'Only Chromium can fake the safe area.');
    const session = await page.context().newCDPSession(page);
    await session.send('Emulation.setSafeAreaInsetsOverride', { insets: { right: 84 } });
    // Generating the first plan shows a badge message.
    await makePlan(page);

    const toast = page.locator('[data-sonner-toast]').first();
    await expect(toast).toBeVisible();
    // It slides into place, so wait for it to settle.
    const rightEdge = async () => {
      const box = (await toast.boundingBox())!;
      return box.x + box.width;
    };
    await expect.poll(rightEdge).toBeLessThanOrEqual(560 - 84);
    expect((await toast.boundingBox())!.x).toBeGreaterThanOrEqual(0);
  });

  for (const colorScheme of ['light', 'dark'] as const) {
    test(`nothing on the page shows through the ${colorScheme} menu`, async ({ page }) => {
      await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
      await makePlan(page);
      await page.setViewportSize({ width: 466, height: 678 });
      await page.getByRole('button', { name: 'Open menu' }).click();
      const menu = page.locator('.aetheric-drawer');
      await expect(menu).toBeVisible();

      // The same menu over a black page and over a white one: a solid panel looks identical.
      const over = async (colour: string) => {
        await page.evaluate((background) => {
          document.getElementById('root')!.style.visibility = 'hidden';
          document.body.style.background = background;
        }, colour);
        const box = (await menu.boundingBox())!;
        // Start inside the rounded corners, which do show the page.
        return page.screenshot({ clip: { x: box.x + 34, y: box.y, width: box.width - 34, height: box.height } });
      };
      await expect.poll(async () => (await over('black')).equals(await over('white'))).toBe(true);
    });
  }

  test('weight and reps buttons never cover each other', async ({ page }) => {
    await makePlan(page);
    await page.setViewportSize({ width: 360, height: 740 });
    // Not a mouse click: the card lifts on hover and moves the button out from under the
    // pointer. Starting the workout is only the way to the set logger.
    await page.getByRole('button', { name: 'Start Workout' }).first().dispatchEvent('click');
    await page.getByRole('button', { name: 'Skip For Today' }).click();

    const up = (await page.getByRole('button', { name: 'Increase weight' }).first().boundingBox())!;
    const down = (await page.getByRole('button', { name: 'Decrease reps' }).first().boundingBox())!;
    const overlaps =
      up.x < down.x + down.width && down.x < up.x + up.width && up.y < down.y + down.height && down.y < up.y + up.height;
    expect(overlaps).toBe(false);
  });
});

test.describe('a camera column down the right side', () => {
  test.skip(({ browserName }) => browserName !== 'chromium', 'Only Chromium can fake the safe area.');

  // iPhone Duo's system column: the camera, the clock and the status icons.
  const COLUMN = 84;

  const addColumn = async (page: Page) => {
    const session = await page.context().newCDPSession(page);
    await session.send('Emulation.setSafeAreaInsetsOverride', { insets: { right: COLUMN } });
  };

  /** Where something ends up. Windows slide in, so wait until it is on screen and has stopped. */
  const settledBox = async (target: Locator) => {
    await expect(target).toBeVisible();
    const screenWidth = target.page().viewportSize()!.width;
    let before = '';
    await expect
      .poll(
        async () => {
          const box = (await target.boundingBox())!;
          const now = JSON.stringify(box);
          const settled = now === before && box.x >= 0 && box.x + box.width <= screenWidth;
          before = now;
          return settled;
        },
        { timeout: 10_000 },
      )
      .toBe(true);
    return (await target.boundingBox())!;
  };

  for (const [screen, width, height] of [
    ['closed', 466, 678],
    ['open', 951, 669],
  ] as const) {
    test(`the exercise window's close button stays clear of it, ${screen}`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await addColumn(page);
      await makePlan(page);
      await page.goto('/exercises');
      await page.getByText('Open details').first().click();

      const close = await settledBox(page.getByRole('dialog').getByRole('button', { name: /close/i }).first());
      expect(close.x + close.width).toBeLessThanOrEqual(width - COLUMN);
    });
  }

  test('a centred pop-up stays clear of it', async ({ page }) => {
    await page.setViewportSize({ width: 466, height: 678 });
    await addColumn(page);
    await makePlan(page);
    await page.getByRole('button', { name: 'Start Workout' }).first().dispatchEvent('click');
    await page.getByRole('button', { name: 'Skip For Today' }).click();
    // The workout's back arrow asks before leaving.
    await page.getByRole('button', { name: 'Cancel', exact: true }).click();

    const popUp = await settledBox(page.getByRole('alertdialog'));
    expect(popUp.x + popUp.width).toBeLessThanOrEqual(466 - COLUMN);
  });
});

test.describe('half open like a book', () => {
  test.use({ viewport: { width: 854, height: 640 } });

  const HINGE = 427;

  /** What a browser on a folded device reports: two halves and a folded posture. */
  const fold = (page: Page) =>
    page.addInitScript((hinge) => {
      const half = (x: number) => ({ x, y: 0, width: hinge, height: innerHeight });
      Object.defineProperty(window, 'viewport', { configurable: true, value: { segments: [half(0), half(hinge)] } });
      Object.defineProperty(navigator, 'devicePosture', {
        configurable: true,
        value: { type: 'folded', addEventListener() {}, removeEventListener() {} },
      });
    }, HINGE);

  test('no workout control sits on the fold', async ({ page }) => {
    await fold(page);
    await makePlan(page);
    await page.getByRole('button', { name: 'Start Workout' }).first().dispatchEvent('click');
    await page.getByRole('button', { name: 'Skip For Today' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-posture', 'book');
    await expect(page.getByRole('button', { name: 'Complete Set' }).first()).toBeVisible();

    // Anything you tap or read: none of it may run across the middle.
    const onTheFold = () =>
      page.evaluate((hinge) => {
        const controls = '#main-content button, #main-content input, #main-content textarea, #main-content h1, #main-content h2, #main-content header span';
        return [...document.querySelectorAll<HTMLElement>(controls)]
          .filter((element) => {
            // Headings are as wide as their column; only the words in them matter.
            let box = element.getBoundingClientRect();
            if (/^(H1|H2|SPAN)$/.test(element.tagName)) {
              const words = document.createRange();
              words.selectNodeContents(element);
              box = words.getBoundingClientRect();
            }
            return element.checkVisibility() && box.width > 0 && box.left < hinge - 4 && box.right > hinge + 4;
          })
          .map((element) => (element.innerText || element.getAttribute('aria-label') || element.tagName).trim().slice(0, 30));
      }, HINGE);
    await expect.poll(onTheFold).toEqual([]);
  });

  test('Home keeps its words and buttons off the fold', async ({ page }) => {
    await fold(page);
    await makePlan(page);
    await page.goto('/');
    const start = page.getByRole('link', { name: 'Start Your Evolution' });
    await expect(start).toBeVisible();

    // Every word and every button of the hero, whole on one side or the other.
    const onTheFold = () =>
      page.evaluate((hinge) => {
        const hero = document.querySelector('#main-content h1')!.closest('section')!;
        const found: string[] = [];
        const check = (name: string, box: DOMRect) => {
          if (box.width > 0 && ((box.left < hinge - 4 && box.right > hinge + 4) || box.right > innerWidth)) {
            found.push(name.trim().slice(0, 30));
          }
        };
        const words = document.createTreeWalker(hero, NodeFilter.SHOW_TEXT);
        for (let node = words.nextNode(); node; node = words.nextNode()) {
          if (!node.textContent?.trim()) continue;
          const range = document.createRange();
          range.selectNodeContents(node);
          check(node.textContent, range.getBoundingClientRect());
        }
        for (const control of hero.querySelectorAll<HTMLElement>('a, button')) {
          check(control.innerText || control.tagName, control.getBoundingClientRect());
        }
        return found;
      }, HINGE);
    await expect.poll(onTheFold).toEqual([]);
  });

  /** The buttons and links, among those matched, that run across the fold. */
  const crossing = (page: Page, selector: string) => () =>
    page.locator(selector).evaluateAll(
      (controls, hinge) =>
        controls
          .filter((control) => {
            const box = control.getBoundingClientRect();
            return control.checkVisibility() && box.left < hinge - 4 && box.right > hinge + 4;
          })
          .map((control) => (control.getAttribute('aria-label') || control.textContent || '').trim().slice(0, 30)),
      HINGE,
    );

  for (const [route, name] of [
    ['/history', "Start today's workout"],
    ['/guide', 'Go to My Plan'],
  ] as const) {
    test(`"${name}" is on one side of the fold`, async ({ page }) => {
      await fold(page);
      await makePlan(page);
      await page.goto(route);
      await expect(page.getByRole('link', { name })).toBeVisible();

      await expect.poll(crossing(page, `#main-content a:has-text("${name}")`)).toEqual([]);
    });
  }

  test('no exercise card button sits on the fold', async ({ page }) => {
    await fold(page);
    await makePlan(page);
    await page.goto('/exercises');
    const cardButtons = '#main-content :is([aria-label^="Open "], [aria-label^="Add to favorites"])';
    await expect(page.locator(cardButtons).first()).toBeVisible();

    await expect.poll(crossing(page, cardButtons)).toEqual([]);
  });
});

test.describe('half open like a laptop', () => {
  test.use({ viewport: { width: 640, height: 854 } });

  const HINGE = 427;

  /** A device that starts flat, and folds when the test says so. */
  const foldLater = (page: Page) =>
    page.addInitScript((hinge) => {
      let folded = false;
      const half = (y: number) => ({ x: 0, y, width: innerWidth, height: hinge });
      const posture = Object.defineProperty(new EventTarget(), 'type', {
        get: () => (folded ? 'folded' : 'continuous'),
      });
      Object.defineProperty(navigator, 'devicePosture', { configurable: true, value: posture });
      Object.defineProperty(window, 'viewport', {
        configurable: true,
        value: {
          get segments() {
            return folded ? [half(0), half(hinge)] : [];
          },
        },
      });
      Object.assign(window, {
        foldNow: () => {
          folded = true;
          posture.dispatchEvent(new Event('change'));
        },
      });
    }, HINGE);

  test('the workout splits on the fold after the page was scrolled', async ({ page }) => {
    await foldLater(page);
    await makePlan(page);
    await page.getByRole('button', { name: 'Start Workout' }).first().dispatchEvent('click');
    await page.getByRole('button', { name: 'Skip For Today' }).click();
    await expect(page.getByRole('button', { name: 'Complete Set' }).first()).toBeVisible();
    await page.evaluate(() => scrollTo(0, 300));
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(100);

    await page.evaluate(() => (window as unknown as { foldNow: () => void }).foldNow());
    await expect(page.locator('html')).toHaveAttribute('data-posture', 'tabletop');

    // The lower half starts just under the fold.
    const controls = page.getByRole('region', { name: 'Workout controls' });
    const belowFold = async () => Math.round((await controls.boundingBox())!.y - HINGE);
    await expect.poll(belowFold).toBeGreaterThanOrEqual(0);
    await expect.poll(belowFold).toBeLessThanOrEqual(20);

    // Still there after scrolling back up.
    await page.evaluate(() => scrollTo(0, 0));
    await expect.poll(belowFold).toBeGreaterThanOrEqual(0);
    await expect.poll(belowFold).toBeLessThanOrEqual(20);
  });
});

test.describe('unfolded navigation rail — Liquid Glass tap and slide', () => {
  test.use({ viewport: { width: 960, height: 720 } });

  /** Flat and unfolded: two screen halves side by side, with the fold upright. */
  const unfold = (page: Page) =>
    page.addInitScript(() => {
      const half = (x: number) => ({ x, y: 0, width: 480, height: innerHeight });
      Object.defineProperty(window, 'viewport', { configurable: true, value: { segments: [half(0), half(480)] } });
    });

  const open = async (page: Page, route: string) => {
    await unfold(page);
    await makePlan(page);
    await page.goto(route);
    // The loading screen covers the rail for a moment; wait until a finger would reach it.
    await page.locator('[data-nav-rail="leading"] a[href="/plan"]').click({ trial: true });
  };

  const destination = (page: Page, href: string) => page.locator(`[data-nav-rail] a[href="${href}"]`);

  const centre = async (target: Locator) => {
    const box = (await target.boundingBox())!;
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  };

  /** A real finger where the browser can fake one (so the page could scroll), else the mouse. */
  const finger = async (page: Page, browserName: string) => {
    if (browserName !== 'chromium') {
      return {
        down: async (x: number, y: number) => {
          await page.mouse.move(x, y);
          await page.mouse.down();
        },
        move: (x: number, y: number) => page.mouse.move(x, y, { steps: 8 }),
        up: () => page.mouse.up(),
      };
    }
    const session = await page.context().newCDPSession(page);
    await session.send('Emulation.setTouchEmulationEnabled', { enabled: true });
    let at = { x: 0, y: 0 };
    const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', points: (typeof at)[]) =>
      session.send('Input.dispatchTouchEvent', { type, touchPoints: points });
    return {
      down: async (x: number, y: number) => {
        at = { x, y };
        await touch('touchStart', [at]);
      },
      move: async (x: number, y: number) => {
        const from = at;
        for (let step = 1; step <= 8; step += 1) {
          at = { x: from.x + ((x - from.x) * step) / 8, y: from.y + ((y - from.y) * step) / 8 };
          await touch('touchMove', [at]);
        }
      },
      up: () => touch('touchEnd', []),
    };
  };

  test('press, hold and slide from Plan to Nutrition', async ({ page, browserName }) => {
    await open(page, '/plan');
    const from = await centre(destination(page, '/plan'));
    const to = await centre(destination(page, '/nutrition'));
    const droplet = page.getByTestId('liquid-glass-droplet');
    await expect(droplet).toBeHidden();

    const pointer = await finger(page, browserName);
    await pointer.down(from.x, from.y);
    await pointer.move(to.x, to.y);

    await expect(droplet).toBeVisible();
    await expect.poll(async () => Math.abs((await centre(droplet)).y - to.y)).toBeLessThan(16);

    // Clear water: nothing blurred and no film across the middle of the drop.
    const glass = await page.locator('.liquid-droplet__optic').evaluate((element) => {
      const style = getComputedStyle(element);
      return {
        filter: `${style.backdropFilter} ${style.getPropertyValue('-webkit-backdrop-filter')}`,
        color: style.backgroundColor,
      };
    });
    expect(glass.filter).not.toContain('blur(');
    expect(glass.color).toBe('rgba(0, 0, 0, 0)');

    expect(await page.evaluate(() => scrollY)).toBe(0);
    await expect(page).toHaveURL(/\/plan$/);

    await pointer.up();
    await expect(page).toHaveURL(/\/nutrition$/);
    await expect(destination(page, '/nutrition')).toHaveAttribute('aria-current', 'page');
    await expect(droplet).toBeHidden();
  });

  test('pulling away sideways cancels', async ({ page, browserName }) => {
    await open(page, '/nutrition');
    const from = await centre(destination(page, '/nutrition'));
    const over = await centre(destination(page, '/exercises'));
    const rail = (await page.locator('[data-nav-rail]').boundingBox())!;
    expect(200).toBeGreaterThan(rail.x + rail.width + 56);

    const pointer = await finger(page, browserName);
    await pointer.down(from.x, from.y);
    await pointer.move(over.x, over.y);
    await expect(page.getByTestId('liquid-glass-droplet')).toBeVisible();
    await pointer.move(200, over.y);
    await pointer.up();

    await expect(page.getByTestId('liquid-glass-droplet')).toBeHidden();
    await expect(page).toHaveURL(/\/nutrition$/);
    await expect(destination(page, '/nutrition')).toHaveAttribute('aria-current', 'page');
  });

  test('the edge marker stays level with the tile, in the rail and in the side strip', async ({ page }) => {
    await open(page, '/plan');
    const offset = async () => {
      const tile = await centre(page.locator('.aetheric-rail__gliding-squircle'));
      const marker = await centre(page.locator('.aetheric-rail__indicator'));
      return Math.abs(tile.y - marker.y);
    };
    await expect.poll(offset).toBeLessThan(1.5);
    // The strip comes from the native app, so its styles are switched on by hand.
    await page.locator('[data-nav-rail]').evaluate((rail) => rail.classList.add('aetheric-rail--strip'));
    await expect.poll(offset).toBeLessThan(1.5);
  });
});
