import { devices, expect, test, type Page } from '@playwright/test';
import { seedMobileDrawerState } from './seedMobileDrawerState';

const phone = devices['Pixel 7'];
const unfolded = { width: 840, height: 850 };
const desktop = { width: 1360, height: 860 };

test.skip(({ browserName }) => browserName !== 'chromium', 'Android Chromium touch gestures');
test.use({
  viewport: phone.viewport,
  userAgent: phone.userAgent,
  deviceScaleFactor: phone.deviceScaleFactor,
  isMobile: true,
  hasTouch: true,
});

test.beforeEach(async ({ page }) => {
  await seedMobileDrawerState(page);
  await page.goto('/');
});

const hamburger = (page: Page) => page.getByRole('button', { name: 'Open menu' });
const drawer = (page: Page) => page.locator('.aetheric-drawer');
const closeButton = (page: Page) => drawer(page).getByRole('button', { name: 'Close menu' });

async function expectUsableMenu(page: Page) {
  const panel = drawer(page);
  await expect(panel).toHaveAttribute('data-state', 'open');
  // A stale swipe offset can move the panel offscreen *after* its entry animation.
  await panel.evaluate(async (element) => {
    await Promise.allSettled(element.getAnimations().map((animation) => animation.finished));
  });
  await expect(panel).toBeInViewport({ ratio: 0.95 });
  const navigation = panel.getByRole('navigation', { name: /mobile navigation/i });
  const home = navigation.getByRole('link', { name: 'Home' });
  await expect(home).toBeVisible();
  await expect(home).toBeInViewport({ ratio: 0.95 });
  await expect
    .poll(() =>
      home.evaluate((link) => {
        const box = link.getBoundingClientRect();
        const target = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
        return link.checkVisibility({ checkOpacity: true }) && link.contains(target);
      }),
    )
    .toBe(true);
}

async function expectDismissed(page: Page) {
  await expect(drawer(page)).toHaveCount(0);
  await expect(page.locator('.mobile-drawer-backdrop')).toHaveCount(0);
  await expect(page.locator('html')).not.toHaveAttribute('data-menu-open');
}

async function swipeProfileRight(page: Page) {
  const profile = await page.getByTestId('mobile-drawer-profile').boundingBox();
  if (!profile) throw new Error('Cannot swipe the hidden profile');
  const y = profile.y + profile.height / 2;
  const session = await page.context().newCDPSession(page);
  try {
    for (const fraction of [0.1, 0.25, 0.45, 0.65, 0.85]) {
      await session.send('Input.dispatchTouchEvent', {
        type: fraction === 0.1 ? 'touchStart' : 'touchMove',
        touchPoints: [{ x: profile.x + profile.width * fraction, y }],
      });
    }
    await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  } finally {
    await session.detach();
  }
}

test('reopens the full menu after a swipe without reloading the app', async ({ page }) => {
  await hamburger(page).tap();
  await expectUsableMenu(page);
  await swipeProfileRight(page);
  await expectDismissed(page);
  await hamburger(page).tap();
  await expectUsableMenu(page);
  await closeButton(page).tap();
  await expectDismissed(page);
});

test('handles repeated close and immediate reopen taps', async ({ page }) => {
  await hamburger(page).tap();
  for (let attempt = 0; attempt < 3; attempt++) {
    await closeButton(page).tap();
    await hamburger(page).tap();
    await expectUsableMenu(page);
  }
  await closeButton(page).tap();
  await expectDismissed(page);
});

test('clears the open menu at desktop width and works again after folding', async ({ page }) => {
  await hamburger(page).tap();
  await expectUsableMenu(page);
  await page.setViewportSize(unfolded);
  await expectUsableMenu(page);
  await page.setViewportSize(desktop);
  await expect(hamburger(page)).toBeHidden();
  await expectDismissed(page);
  await page.setViewportSize(phone.viewport);
  await hamburger(page).tap();
  await expectUsableMenu(page);
  await closeButton(page).tap();
  await expectDismissed(page);
});
