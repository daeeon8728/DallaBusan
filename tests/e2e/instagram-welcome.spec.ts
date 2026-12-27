import {test,expect} from './fixtures.js';

const SESSION_KEY='dallabusan:instagram-welcome:v1';

test('Instagram mobile visits see a delayed welcome sheet in all five UI languages',async({page})=>{
 const viewport=page.viewportSize();
 test.skip(!viewport||viewport.width>767,'The welcome sheet is mobile-only.');
 const translations=[
  ['en','Came from our Reels? 🎬','View Viral Busan Route 👉'],
  ['ko','릴스 보고 들어오셨나요? 🎬','릴스 속 인기 코스 바로 보기 👉'],
  ['ja','リールを見て来てくれましたか？ 🎬','人気の釜山コースを見る 👉'],
  ['zh-CN','从 Reels 来的吗？🎬','查看热门釜山路线 👉'],
  ['zh-TW','從 Reels 來的嗎？🎬','查看熱門釜山路線 👉'],
 ] as const;
 for(const [locale,title,cta] of translations){
  await page.goto('/?utm_source=instagram&locale='+locale);
  const sheet=page.getByTestId('instagram-welcome-sheet');
  await expect(sheet).toHaveCount(0);
  await expect(sheet).toBeVisible({timeout:3000});
  await expect(sheet.getByRole('heading',{name:title})).toBeVisible();
  await expect(sheet.getByRole('button',{name:cta})).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await page.evaluate(key=>sessionStorage.removeItem(key),SESSION_KEY);
 }
 await page.goto('/?utm_source=instagram&locale=fr');
 const fallbackSheet=page.getByTestId('instagram-welcome-sheet');
 await expect(fallbackSheet).toBeVisible({timeout:3000});
 await expect(fallbackSheet.getByRole('heading',{name:'Came from our Reels? 🎬'})).toBeVisible();
});

test('the CTA closes the sheet and opens the existing Gamcheon route builder preset',async({page})=>{
 test.skip((page.viewportSize()?.width??1280)>767,'The welcome sheet is mobile-only.');
 await page.goto('/?utm_source=instagram&locale=en');
 const sheet=page.getByTestId('instagram-welcome-sheet');
 await expect(sheet).toBeVisible({timeout:3000});
 await sheet.getByRole('button',{name:'View Viral Busan Route 👉'}).click();
 await expect(sheet).toHaveCount(0);
 await expect(page).toHaveURL(/\/build-your-day\?preset=gamcheon&locale=en/);
 await expect(page.getByTestId('builder-plan').getByTestId('builder-stop')).toHaveCount(3);
 await expect(page.getByTestId('builder-plan')).toContainText('Gamcheon Culture Village');
 await page.reload();
 await expect(page.getByTestId('instagram-welcome-sheet')).toHaveCount(0);
});

test('X and outside clicks dismiss for the current tab session',async({page})=>{
 test.skip((page.viewportSize()?.width??1280)>767,'The welcome sheet is mobile-only.');
 await page.goto('/?utm_source=instagram&locale=en');
 let sheet=page.getByTestId('instagram-welcome-sheet');
 await expect(sheet).toBeVisible({timeout:3000});
 await sheet.getByRole('button',{name:'Close',exact:true}).click();
 await expect(sheet).toHaveCount(0);
 await page.reload();
 await expect(sheet).toHaveCount(0);
 await page.evaluate(key=>sessionStorage.removeItem(key),SESSION_KEY);
 await page.reload();
 sheet=page.getByTestId('instagram-welcome-sheet');
 await expect(sheet).toBeVisible({timeout:3000});
 await page.getByTestId('instagram-welcome-layer').locator('.instagram-welcome-backdrop').click({position:{x:10,y:10}});
 await expect(sheet).toHaveCount(0);
 await page.reload();
 await expect(sheet).toHaveCount(0);
});

test('non-Instagram visits and desktop visits do not show the sheet',async({page})=>{
 await page.goto('/?locale=en');
 await page.waitForTimeout(1300);
 await expect(page.getByTestId('instagram-welcome-sheet')).toHaveCount(0);
 await page.goto('/?utm_source=facebook&locale=en');
 await page.waitForTimeout(1300);
 await expect(page.getByTestId('instagram-welcome-sheet')).toHaveCount(0);
 await page.goto('/?utm_source=instagram&locale=en');
 await page.waitForTimeout(1300);
 if((page.viewportSize()?.width??0)>767) await expect(page.getByTestId('instagram-welcome-sheet')).toHaveCount(0);
});

test('a yacht campaign CTA opens the yacht builder preset instead of Gamcheon',async({page})=>{
 test.skip((page.viewportSize()?.width??1280)>767,'The welcome sheet is mobile-only.');
 await page.goto('/?utm_source=instagram&utm_campaign=yacht&locale=en');
 const sheet=page.getByTestId('instagram-welcome-sheet');
 await expect(sheet).toBeVisible({timeout:3000});
 await sheet.getByRole('button',{name:'View Viral Busan Route 👉'}).click();
 await expect(page).toHaveURL(/\/build-your-day\?preset=yacht&locale=en/);
 await expect(page.getByTestId('builder-plan').getByTestId('builder-stop')).toHaveCount(2);
 await expect(page.getByTestId('builder-plan')).toContainText('Gwangalli Beach');
});

test('oneday and skycapsule presets prefill their route stops',async({page})=>{
 await page.goto('/build-your-day?preset=oneday&locale=en');
 await expect(page.getByTestId('builder-plan').getByTestId('builder-stop')).toHaveCount(3);
 await expect(page.getByTestId('builder-plan')).toContainText('Haeundae Beach');
 await expect(page.getByTestId('builder-plan')).toContainText('Gwangalli Beach');
 await page.evaluate(()=>localStorage.clear());
 await page.goto('/build-your-day?preset=skycapsule&locale=en');
 await expect(page.getByTestId('builder-plan').getByTestId('builder-stop')).toHaveCount(2);
 await expect(page.getByTestId('builder-plan')).toContainText('Cheongsapo');
});

test('choryang preset prefills the Baekje Hospital to Ibagu-gil route',async({page})=>{
 await page.goto('/build-your-day?preset=choryang&locale=en');
 await expect(page.getByTestId('builder-plan').getByTestId('builder-stop')).toHaveCount(3);
 await expect(page.getByTestId('builder-plan')).toContainText('Former Baekje Hospital');
 await expect(page.getByTestId('builder-plan')).toContainText('Choryang Ibagu-gil');
});
