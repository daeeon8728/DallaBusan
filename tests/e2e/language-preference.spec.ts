import { test, expect } from './fixtures.js';

test.beforeEach(async ({ context }) => {
  await context.route('https://**/*', route => route.fulfill({ status: 204, body: '' }));
});

const languageCases: Array<[string, string]> = [['ko-KR','ko'],['zh-TW','zh-TW'],['zh-CN','zh-CN'],['ja-JP','ja'],['en-US','en'],['fr-FR','en']];
for (const [language, expected] of languageCases) {
  test(`first visit follows ${language}`, async ({ page }) => {
    await page.addInitScript(value => Object.defineProperties(navigator, {
      language: { get: () => value }, languages: { get: () => [value] },
    }), language);
    await page.goto('/food');
    await expect(page.locator('html')).toHaveAttribute('lang', expected);
    await expect(page.locator('.language-select select')).toHaveValue(expected);
  });
}

test('manual choice persists across fresh pages, browser language changes and URL overrides', async ({ page, context }) => {
  await page.goto('/food?locale=en');
  await page.locator('.language-select select').selectOption('ja');
  await expect(page.locator('html')).toHaveAttribute('lang','ja');
  await expect.poll(() => page.evaluate(() => localStorage.getItem('dallabusan.ui-locale.v1'))).toBe('ja');
  const returning = await context.newPage();
  await returning.addInitScript(() => Object.defineProperties(navigator, {
    language: { get: () => 'ko-KR' }, languages: { get: () => ['ko-KR'] },
  }));
  await returning.goto('/food');
  await expect(returning.locator('html')).toHaveAttribute('lang','ja');
  await returning.goto('/food?locale=zh-TW');
  await expect(returning.locator('html')).toHaveAttribute('lang','zh-TW');
  await returning.goto('/food?locale=invalid');
  await expect(returning.locator('html')).toHaveAttribute('lang','ja');
  await returning.reload();
  await expect(returning.locator('html')).toHaveAttribute('lang','ja');
});

test('blocked storage still allows language selection and navigation', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperties(navigator, { language: { get: () => 'ko-KR' }, languages: { get: () => ['ko-KR'] } });
    Object.defineProperty(window, 'localStorage', { get: () => { throw new DOMException('Blocked', 'SecurityError'); } });
  });
  await page.goto('/food');
  await expect(page.locator('html')).toHaveAttribute('lang','ko');
  await page.locator('.language-select select').selectOption('ja');
  await expect(page.locator('html')).toHaveAttribute('lang','ja');
  await page.getByTestId('courses-nav').click();
  await expect(page.locator('html')).toHaveAttribute('lang','ja');
});
