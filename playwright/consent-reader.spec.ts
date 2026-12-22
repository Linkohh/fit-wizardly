import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

import en from '../src/locales/en.json' with { type: 'json' };
import es from '../src/locales/es.json' with { type: 'json' };

const folded = { width: 360, height: 800 };
const unfolded = { width: 840, height: 930 };

for (const locale of ['en', 'es', 'de', 'pt'] as const) {
  const expected = locale === 'es' ? es.legal : en.legal;
  const scenario = ['de', 'pt'].includes(locale) ? 'English fallback for' : 'in';
  test(`review both policies before consent ${scenario} ${locale}`, async ({ page }, testInfo) => {
    await page.emulateMedia({ colorScheme: ['en', 'de'].includes(locale) ? 'dark' : 'light' });
    await page.setViewportSize(folded);
    await page.addInitScript(language => localStorage.setItem('fitwizard-language', language), locale);
    await page.goto('/');
    const tray = page.getByTestId('consent-tray');
    const toggle = tray.getByRole('checkbox').first();
    await toggle.check();
    const url = page.url();

    for (const kind of ['privacy', 'terms'] as const) {
      const link = tray.locator(`a[href="/legal?tab=${kind}"]`);
      const title = expected[kind].title;
      await expect(link).toHaveText(title);
      if (locale === 'en' && kind === 'privacy') {
        await link.scrollIntoViewIfNeeded();
        await page.screenshot({ path: testInfo.outputPath('welcome.png') });
      }
      await link.click();
      await expect(page).toHaveURL(url);
      const reader = tray.getByRole('region', { name: title, exact: true });
      await expect(reader).toBeVisible();
      const firstParagraph = kind === 'terms' ? expected.terms.acceptance.p1 : expected.privacy.summary.p1;
      await expect(reader.getByText(firstParagraph, { exact: true })).toBeVisible();
      const back = tray.locator('header button');
      const menu = reader.getByRole('combobox');
      await expect(menu).toBeInViewport();
      if (locale === 'en' || locale === 'es') {
        await page.screenshot({ path: testInfo.outputPath(`${kind}-folded.png`) });
        const audit = await new AxeBuilder({ page }).include('.policy-reader').withRules(['color-contrast']).analyze();
        expect(audit.violations).toEqual([]);
      }
      const id = kind === 'privacy' ? 'delete-account' : 'terms-accounts';
      await menu.selectOption(id);
      const section = reader.locator(`#reader-${id}-title`);
      await expect(section).toBeFocused();
      await expect(section).toBeInViewport();
      await page.setViewportSize(unfolded);
      await expect(back).toBeInViewport();
      await expect(section).toBeInViewport();
      await reader.getByRole('button').click();
      await expect(menu).toBeInViewport();
      if (locale === 'en') await page.screenshot({ path: testInfo.outputPath(`${kind}-unfolded.png`) });
      await page.setViewportSize(folded);
      if (kind === 'terms') await page.keyboard.press('Escape');
      else await back.click();
      await expect(link).toBeFocused();
      await expect(link).toBeInViewport();
      await expect(toggle).toBeChecked();
      expect(await page.evaluate(() => localStorage.getItem('fitwizard_consent_v1'))).toBeNull();
    }
  });
}

test('reader reflows at double text size and keeps Back available', async ({ page }) => {
  await page.setViewportSize(folded);
  await page.goto('/');
  const tray = page.getByTestId('consent-tray');
  await tray.locator('a[href="/legal?tab=privacy"]').click();
  await page.addStyleTag({ content: 'html { font-size: 200% !important }' });
  const pane = tray.getByRole('region', { name: 'Privacy Policy', exact: true });
  await expect(pane).toBeVisible();
  expect(await pane.evaluate(node => node.scrollWidth <= node.clientWidth)).toBe(true);
  await page.screenshot({ path: test.info().outputPath('double-text.png') });
  await pane.getByRole('combobox').selectOption('who-receives-it');
  await expect(pane.locator('#reader-who-receives-it-title')).toBeInViewport();
  await expect(tray.locator('header button')).toBeInViewport();
  await tray.locator('header button').click();
  await expect(tray.locator('a[href="/legal?tab=privacy"]')).toBeFocused();
});
