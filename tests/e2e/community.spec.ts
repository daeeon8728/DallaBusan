import { test, expect } from './fixtures.js';
import {MemberSessionSchema} from '@trip-fit/domain';

test('manual demo journal displays all completed courses and survives sign-in again',async({page,context},info)=>{
 const username='demo_'+Date.now().toString(36)+'_'+info.project.name.slice(0,1);
 await page.goto('/account?locale=en');await page.getByRole('button',{name:'Create account',exact:true}).click();
 await page.getByLabel('Username (4–24 lowercase letters, numbers, underscores)').fill(username.toUpperCase());
 await page.getByLabel('Public nickname').fill('Demo traveler');await page.getByLabel('Password (8–128 characters)').fill('abcdefgh');
 await page.getByRole('checkbox').check();await page.getByRole('button',{name:'Create account',exact:true}).last().click();
 await expect(page.locator('.community-recovery')).toBeVisible();
 const session=MemberSessionSchema.parse(await (await context.request.get('/api/community/auth/session')).json());
 const response=await context.request.post('/api/community/journal/demo',{headers:{origin:'http://127.0.0.1:4335','x-csrf-token':session.csrf??''},data:{confirmation:'manual-demo-records'}});expect(response.status()).toBe(200);
 await page.reload();await expect(page.getByRole('note')).toContainText('not verified visits');
 await expect(page.getByTestId('completed-courses')).toContainText('Completed courses · 150');
 await page.getByTestId('completed-courses').locator('summary').click();await expect(page.getByTestId('completed-courses').locator('li')).toHaveCount(150);
 await page.getByRole('button',{name:'Sign out',exact:true}).click();
 await page.getByLabel('Username (4–24 lowercase letters, numbers, underscores)').fill(username);await page.getByLabel('Password',{exact:true}).fill('abcdefgh');
 await page.getByRole('button',{name:'Sign in',exact:true}).last().click();await expect(page.getByTestId('completed-courses')).toContainText('150');
 await page.screenshot({path:info.outputPath('manual-demo-account.png'),fullPage:true});
});

test.beforeEach(async({context})=>{
  await context.route('https://**/*',route=>route.fulfill({status:204,body:''}));
});

test('a guest can inspect the three missions, meal candidate and existing courses in five languages',async({page})=>{
  for(const locale of ['ko','en','ja','zh-CN','zh-TW']){
    await page.goto('/quests/choryang?locale='+locale);
    await expect(page.locator('.quest-mission')).toHaveCount(3);
    await expect(page.locator('.quest-food')).toBeVisible();await expect(page.locator('.quest-food a')).toHaveCount(0);
    await expect(page.locator('html')).toHaveAttribute('lang',locale);
    await expect(page.locator('h1')).not.toBeEmpty();
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  }
  await page.goto('/courses?locale=en');await expect(page.getByTestId('course-card')).toHaveCount(150);
  await page.goto('/courses/fa01?locale=en');await expect(page.getByTestId('course-overview')).toBeVisible();
  await expect(page.getByTestId('course-community')).toBeVisible();await expect(page.getByTestId('course-community').getByText('No published notes yet. Share the first experience.')).toBeVisible();
});

test('a traveler registers, earns a clearly manual badge, leaves and edits a pending tip, then signs in again',async({page},info)=>{
  const username='quest_'+Date.now().toString(36)+'_'+info.project.name.slice(0,1),password='browser-test-only-password';
  const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
  await page.goto('/account?locale=en');await page.getByRole('button',{name:'Create account',exact:true}).click();
  await page.getByLabel('Username (4–24 lowercase letters, numbers, underscores)').fill(username);
  await page.getByLabel('Public nickname').fill('Quest traveler');await page.getByLabel('Password (8–128 characters)').fill(password);
  await page.getByRole('checkbox').check();await page.getByRole('button',{name:'Create account',exact:true}).last().click();
  await expect(page.locator('.community-recovery code')).toHaveText(/^[a-f0-9]{64}$/);await page.getByRole('button',{name:'I saved my recovery code'}).click();
  await page.getByTestId('quest-nav').click();
  for(const step of ['baekje','stairs','view']){
    const mission=page.getByTestId('mission-'+step);await mission.locator('input[type=radio]').first().check();
    await mission.getByRole('button',{name:'Record manually without location'}).click();
    await expect(mission.locator('.quest-story')).toBeVisible();
  }
  await expect(page.getByTestId('quest-badge')).toContainText('Manual journal (includes unverified locations)');
  await page.reload();await expect(page.getByTestId('quest-badge')).toContainText('Manual journal (includes unverified locations)');
  const form=page.getByTestId('community-post-form');await form.locator('select').selectOption('tip');await form.locator('input[type=date]').fill('2026-11-20');
  await form.locator('textarea').fill('Test-only travel note. Take a break on the slope.');await form.getByRole('button',{name:'Submit for review'}).click();
  const post=page.getByTestId('community-post').filter({hasText:'Test-only travel note.'});await expect(post).toContainText('Pending approval');
  await post.getByRole('button',{name:'Edit',exact:true}).click();await form.locator('textarea').fill('Test-only edited travel note. Keep the walking path clear.');await form.getByRole('button',{name:'Submit for review'}).click();
  await expect(page.getByTestId('community-post').filter({hasText:'Test-only edited travel note.'})).toContainText('Pending approval');
  await page.screenshot({path:info.outputPath('choryang-quest.png'),fullPage:true,animations:'disabled'});
  await page.getByTestId('member-nav').click();await expect(page.locator('.quest-earned')).toContainText('Manual journal');
  await page.getByRole('button',{name:'Sign out',exact:true}).click();
  await page.getByLabel('Username (4–24 lowercase letters, numbers, underscores)').fill(username);await page.getByLabel('Password',{exact:true}).fill(password);await page.getByRole('button',{name:'Sign in',exact:true}).last().click();
  await expect(page.locator('.quest-earned')).toContainText('Manual journal');
  expect(errors).toEqual([]);
});

test('location-denied users can continue with manual records without getting a location badge',async({page},info)=>{
  const username='deny_'+Date.now().toString(36)+'_'+info.project.name.slice(0,1);
  await page.addInitScript(()=>Object.defineProperty(navigator,'geolocation',{configurable:true,value:{getCurrentPosition:(_success:PositionCallback,failure:PositionErrorCallback)=>failure({code:1,message:'denied',PERMISSION_DENIED:1,POSITION_UNAVAILABLE:2,TIMEOUT:3})}}));
  await page.goto('/account?locale=en');await page.getByRole('button',{name:'Create account',exact:true}).click();
  await page.getByLabel('Username (4–24 lowercase letters, numbers, underscores)').fill(username);await page.getByLabel('Public nickname').fill('Denied GPS');await page.getByLabel('Password (8–128 characters)').fill('test-only-denied-password');await page.getByRole('checkbox').check();await page.getByRole('button',{name:'Create account',exact:true}).last().click();await expect(page.locator('.community-recovery')).toBeVisible();
  await page.getByTestId('quest-nav').click();const first=page.getByTestId('mission-baekje');await first.locator('input[type=radio]').first().check();await first.getByRole('button',{name:'Check arrival using my location'}).click();await expect(page.getByRole('alert')).toContainText('Could not confirm location');await first.getByRole('button',{name:'Record manually without location'}).click();await expect(first.locator('.quest-story')).toContainText('Manual journal');await expect(page.getByTestId('quest-badge')).toContainText('Complete three missions');
});
