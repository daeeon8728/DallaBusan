import { test as base } from '@playwright/test';
export { expect } from '@playwright/test';
// Catalog regressions exercise a returning tab. First-visit behavior has its own suite.
export const test = base.extend<{ returningVisitor: void }>({
  returningVisitor: [async ({ page,context }, use) => {
    const mockAds=async(p:typeof page)=>{await p.route('https://pagead2.googlesyndication.com/**',route=>route.fulfill({contentType:'application/javascript',body:'/* Publisher script disabled in catalog regressions. */'}));};
    await mockAds(page);
    context.on('page',p=>{void mockAds(p);});
    await page.route('https://www.googletagmanager.com/**',route=>route.fulfill({contentType:'application/javascript',body:'/* Analytics disabled in catalog regression tests. */'}));
    await page.addInitScript(() => sessionStorage.setItem('dallabusan:recommendation-session:v1', 'closed'));
    await use();
  }, { auto: true }],
});
