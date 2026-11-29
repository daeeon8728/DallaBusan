import {test,expect} from './fixtures.js';
import {CoursesResponseSchema} from '@trip-fit/domain';
test.beforeEach(async({context})=>{await context.route('https://**/*',route=>route.request().resourceType()==='image'?route.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="600" height="400"><rect width="600" height="400" fill="#a2bace"/></svg>'}):route.abort());});
test('a first visit stays unobstructed and explicit choices filter real courses across reload and language changes',async({page,request},info)=>{
 await page.goto('/?locale=en');await expect(page.getByTestId('discovery-hero')).toBeVisible();await expect(page.getByTestId('course-popup')).not.toBeVisible();
 await expect(page.getByTestId('discovery-benefits').getByRole('link')).toHaveCount(3);
 const form=page.getByTestId('fit-finder');await form.getByLabel('Your travel mood').selectOption('date');await form.getByLabel('Time at the stops').selectOption('short');await form.getByLabel('Getting around').selectOption('walking');await form.getByRole('button').click();
 await expect(page).toHaveURL(/visit=short/);const all=CoursesResponseSchema.parse(await(await request.get('/api/courses?locale=en')).json());const expected=all.items.filter(c=>c.category==='date'&&c.route.mode==='walking'&&c.steps.reduce((sum,s)=>sum+s.stayMinutes,0)<=180);
 expect(expected.length).toBeGreaterThan(0);await expect(page.getByTestId('course-card')).toHaveCount(expected.length);await page.reload();await expect(page.getByTestId('course-card')).toHaveCount(expected.length);await page.locator('.language-select select').selectOption('ko');await expect(page.getByTestId('course-card')).toHaveCount(expected.length);await expect(page).toHaveURL(/visit=short/);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);await page.screenshot({path:info.outputPath('fit-results.png'),animations:'disabled'});
 await page.goto('/?locale=ko');await expect(page.getByTestId('quest-spotlight')).toBeVisible();await page.screenshot({path:info.outputPath('home-ko.png'),animations:'disabled'});
});
test('a traveler leaves out a stop, keeps the original course, and carries only the selection into their day',async({page},info)=>{
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));await page.goto('/courses/fa01?locale=en');await expect(page.locator('.course-stops>li').first()).toBeVisible();const original=await page.locator('.course-stops>li').count();const remix=page.getByTestId('course-remix');await remix.locator('summary').click();await expect(remix.getByRole('checkbox').first()).toBeVisible();const count=await remix.getByRole('checkbox').count();expect(count).toBe(original);await remix.getByRole('checkbox').nth(1).uncheck();await remix.getByRole('button',{name:/Add selected stops/}).click();await expect(remix.getByRole('status')).toContainText('Added to your day');
 await expect(page.locator('.course-stops>li')).toHaveCount(original);await page.screenshot({path:info.outputPath('course-remix.png'),animations:'disabled'});await remix.getByRole('link',{name:/Open my day/}).click();await expect(page.getByTestId('builder-stop')).toHaveCount(count-1);await page.reload();await expect(page.getByTestId('builder-stop')).toHaveCount(count-1);expect(errors).toEqual([]);
});
test('remix never claims saving succeeded when device storage fails',async({page})=>{
 await page.addInitScript(()=>{const original=Storage.prototype.setItem;Storage.prototype.setItem=function(k:string,v:string){if(k==='dallabusan.course-builder.v1')throw new DOMException('Blocked','SecurityError');return original.call(this,k,v);};});await page.goto('/courses/fa01?locale=en');const remix=page.getByTestId('course-remix');await remix.locator('summary').click();await expect(remix.getByRole('checkbox').first()).toBeVisible();await remix.getByRole('button',{name:/Add selected stops/}).click();await expect(remix.getByRole('status')).toContainText('Could not save');
});

test('home explains browser walking and the quest with direct links in five languages',async({page})=>{
 for(const locale of ['en','ko','ja','zh-CN','zh-TW']){
   await page.goto('/?locale='+locale);
   const hero=page.getByTestId('discovery-hero');
   await expect(hero.getByTestId('home-walk')).toHaveAttribute('href','/courses?mode=walking&locale='+locale);
   await expect(hero.getByTestId('home-quest')).toHaveAttribute('href','/quests/choryang?locale='+locale);
   const walkBox=await hero.getByTestId('home-walk').boundingBox(),questBox=await hero.getByTestId('home-quest').boundingBox();
   expect(walkBox?.height).toBeGreaterThanOrEqual(44);expect(questBox?.height).toBeGreaterThanOrEqual(44);
   expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 }
 await page.goto('/?locale=en');await page.getByTestId('home-walk').click();
 await expect(page).toHaveURL(/mode=walking/);await expect(page.getByTestId('course-card').first()).toBeVisible();
 await page.goto('/?locale=en');await page.getByTestId('home-quest').click();
 await expect(page.getByTestId('quest-walk')).toBeVisible();
});
