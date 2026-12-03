import {test,expect} from './fixtures.js';

test('Google entry is translated, preserves the selected course and handles cancellation',async({page},info)=>{
 const labels=['Google로 계속하기','Continue with Google','Googleで続行','使用Google继续','使用Google繼續'];
 await page.route('**/api/community/auth/google?*',async route=>{const url=new URL(route.request().url());await route.fulfill({json:{enabled:true,loginUrl:url.origin+'/api/community/auth/google/start',linked:false,passwordAvailable:true}});});
 for(const [index,locale]of ['ko','en','ja','zh-CN','zh-TW'].entries()){
  await page.goto('/account?locale='+locale+'&returnTo=course:fa01');
  const entry=page.getByTestId('google-signin').getByRole('link',{name:labels[index]??labels[1]??'Continue with Google',exact:true});
  await expect(entry).toBeVisible();await expect(entry).toHaveAttribute('href',/returnTo=course%3Afa01/);
  expect(await entry.evaluate(element=>element.getBoundingClientRect().height)).toBeGreaterThanOrEqual(44);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 }
 await page.goto('/account?locale=en&oauth=cancelled');await expect(page.getByRole('alert')).toContainText('Google sign-in could not be completed');
 await page.screenshot({path:info.outputPath('google-signin-entry.png'),fullPage:true});
});

test('existing members explicitly link Google using their own CSRF token',async({page},info)=>{
 const username='g_link_'+Date.now().toString(36)+'_'+info.project.name.slice(0,1);
 await page.route('**/api/community/auth/google?*',async route=>{const url=new URL(route.request().url());await route.fulfill({json:{enabled:true,loginUrl:url.origin+'/api/community/auth/google/start',linked:false,passwordAvailable:true}});});
 await page.goto('/account?locale=en');await page.getByRole('button',{name:'Create account',exact:true}).first().click();
 await page.getByLabel('Username (4–24 lowercase letters, numbers, underscores)').fill(username);await page.getByLabel('Public nickname').fill('Google linking test');await page.getByLabel('Password (8–128 characters)').fill('browser-test-only-password');await page.getByRole('checkbox').check();
 await page.getByRole('button',{name:'Create account',exact:true}).last().click();await expect(page.locator('.community-recovery')).toBeVisible();
 let called=false;
 await page.route('**/api/community/auth/google/start?*',async route=>{expect(route.request().method()).toBe('POST');expect(route.request().postDataJSON()).toEqual({mode:'link'});expect(route.request().headers()['x-csrf-token']).toMatch(/^[a-f0-9]{64}$/);called=true;await route.fulfill({json:{authorizationUrl:'https://accounts.google.com/o/oauth2/v2/auth?mock=1'}});});
 await page.route('https://accounts.google.com/**',route=>route.fulfill({contentType:'text/html',body:'<h1>Mock identity provider</h1>'}));
 await page.getByRole('button',{name:'Link Google account',exact:true}).click();await expect(page.getByRole('heading',{name:'Mock identity provider'})).toBeVisible();expect(called).toBe(true);
});
