import {test,expect} from './fixtures.js';
test.beforeEach(async({context})=>{await context.route('https://**/*',route=>route.fulfill({status:204,body:''}));});
test('each course has ordered missions, its own persistent badge and an independent next course',async({page},info)=>{
 const username='cq_'+Date.now().toString(36)+'_'+info.project.name.slice(0,1);
 await page.goto('/courses/fa01?locale=en');const section=page.getByTestId('course-quest');await expect(section.getByRole('heading',{name:'Course quest',exact:true})).toBeVisible();
 await section.getByRole('link',{name:/Sign in to save progress/}).click();
 await page.getByRole('button',{name:'Create account',exact:true}).click();
 await page.getByLabel('Username (4–24 lowercase letters, numbers, underscores)').fill(username);await page.getByLabel('Public nickname').fill('Course quest traveler');
 await page.getByLabel('Password (8–128 characters)').fill('test-only-course-quest-password');await page.getByRole('checkbox').check();await page.getByRole('button',{name:'Create account',exact:true}).last().click();
 await page.getByRole('button',{name:'I saved my recovery code'}).click();await expect(page).toHaveURL(/\/courses\/fa01/);
 const missions=section.getByTestId('course-quest-mission');await expect(missions.first()).toBeVisible();const count=await missions.count();expect(count).toBeGreaterThan(1);
 await expect(missions.nth(1).getByRole('button',{name:'Record manually without location'})).toBeDisabled();
 for(let i=0;i<count;i++){
  const mission=missions.nth(i);await mission.getByRole('checkbox').check();await mission.getByRole('button',{name:'Record manually without location'}).click();await expect(mission.locator('.course-quest-done')).toBeVisible();
 }
 await expect(section.getByTestId('course-quest-badge').getByText('Badge earned',{exact:true})).toBeVisible();
 const firstDesign=await section.getByTestId('course-quest-badge').locator('svg').getAttribute('data-badge-shape');
 await page.reload();await expect(page.getByTestId('course-quest-badge').getByText('Badge earned',{exact:true})).toBeVisible();
 await page.screenshot({path:info.outputPath('course-quest-earned.png'),fullPage:true});
 await page.goto('/courses/da01?locale=en');await expect(page.getByTestId('course-quest-badge').getByText('Badge locked',{exact:true})).toBeVisible();
 await expect(page.getByTestId('course-quest').getByRole('status')).toContainText('0 /');
 expect(firstDesign).not.toBeNull();await expect(page.getByTestId('course-quest-badge').locator('svg text')).toHaveText('DA01');
 await page.goto('/account?locale=en');await expect(page.getByTestId('completed-courses')).toContainText('Completed courses · 1');await expect(page.getByTestId('course-badge-card')).toHaveCount(1);
 await page.screenshot({path:info.outputPath('course-badge-collection.png'),fullPage:true});
});
