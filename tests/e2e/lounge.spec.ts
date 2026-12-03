import {test,expect} from './fixtures.js';
import {BuilderCatalogSchema,MemberAuthSchema} from '@trip-fit/domain';

test.beforeEach(async({context})=>{await context.route('https://**/*',route=>route.fulfill({status:204,body:''}));});
test('a traveler publishes a custom route, another member comments and likes it, and the weekly pick updates',async({page,context,browser},info)=>{
 const catalog=BuilderCatalogSchema.parse(await (await context.request.get('/api/course-builder?locale=en')).json()),refs=catalog.places.slice(0,2).map(({kind,id})=>({kind,id}));
 await page.addInitScript(refs=>localStorage.setItem('dallabusan.course-builder.v1',JSON.stringify({version:1,refs,savedAt:new Date().toISOString()})),refs);
 const stamp=Date.now().toString(36)+'_'+info.project.name.slice(0,1),title='Test Busan route '+stamp;
 await page.goto('/account?locale=en');await page.getByRole('button',{name:'Create account',exact:true}).first().click();
 await page.getByLabel('Username (4–24 lowercase letters, numbers, underscores)').fill('l_owner_'+stamp);await page.getByLabel('Public nickname').fill('Test route author');await page.getByLabel('Password (8–128 characters)').fill('test-only-password');
 await page.getByRole('checkbox').check();await page.getByRole('button',{name:'Create account',exact:true}).last().click();await expect(page.locator('.community-recovery')).toBeVisible();await page.getByRole('button',{name:'I saved my recovery code'}).click();
 await page.getByTestId('lounge-nav').click();await page.getByRole('button',{name:'Share my course',exact:false}).first().click();
 const compose=page.getByTestId('lounge-composer');await expect(compose.locator('li')).toHaveCount(2);
 await compose.getByLabel('Course title',{exact:true}).fill(title);await compose.getByLabel('Your route story and tips',{exact:true}).fill('A test-only route assembled from public places. No private hotel or GPS is shared.');await compose.getByRole('checkbox').check();await compose.getByRole('button',{name:'Publish course',exact:false}).click();
 await expect(page.getByTestId('lounge-detail')).toBeVisible();await expect(page.locator('h1')).toHaveText(title);await expect(page.locator('.lounge-route-panel li')).toHaveCount(2);await expect(page.getByRole('button',{name:/Like this week/})).toBeDisabled();
 const url=page.url();await page.screenshot({path:info.outputPath('lounge-shared-course.png'),fullPage:true});
 const other=await browser.newContext({viewport:page.viewportSize()??{width:1280,height:900}});
 try{
  await other.route('https://**/*',route=>route.fulfill({status:204,body:''}));
  const registered=await other.request.post('http://127.0.0.1:4335/api/community/auth/register',{headers:{origin:'http://127.0.0.1:4335'},data:{username:'l_reader_'+stamp,nickname:'Test route reader',password:'test-only-password'}});expect(registered.status()).toBe(200);MemberAuthSchema.parse(await registered.json());
  const reader=await other.newPage();await reader.goto(url);await reader.getByRole('button',{name:/Like this week/}).click();await expect(reader.getByRole('button',{name:/Remove my like.*1/})).toBeVisible();
  await reader.reload();await expect(reader.getByRole('button',{name:/Remove my like.*1/})).toBeVisible();
  const id=new URL(url).pathname.split('/').at(-1)??'';await reader.route('**/api/community/lounge/'+id+'?locale=en',route=>route.fulfill({status:503,json:{error:'temporary-test-failure'}}),{times:1});
  await reader.getByRole('button',{name:/Remove my like/}).click();await expect(reader.locator('.lounge-detail>.lounge-empty[role=alert]')).toBeVisible();await expect(reader.locator('h1')).toHaveText(title);await expect(reader.getByRole('button',{name:/Remove my like/})).toBeDisabled();
  await reader.locator('.lounge-detail>.lounge-empty[role=alert]').getByRole('button').click();await expect(reader.getByRole('button',{name:/Like this week.*0/})).toBeEnabled();await reader.getByRole('button',{name:/Like this week/}).click();await expect(reader.getByRole('button',{name:/Remove my like.*1/})).toBeVisible();
  await reader.locator('.lounge-comments textarea').fill('<script>alert(1)</script> A helpful test-only comment.');await reader.getByRole('button',{name:'Post comment',exact:true}).click();await expect(reader.getByTestId('lounge-comment')).toContainText('<script>alert(1)</script>');
  await reader.getByRole('button',{name:'Add stops to my day',exact:false}).click();await expect(reader.getByRole('status')).toContainText('Stops added to your day');
  await reader.getByTestId('lounge-nav').click();await expect(reader.getByTestId('lounge-featured')).toContainText(title);await reader.getByRole('button',{name:'Popular this week',exact:true}).click();await expect(reader.getByTestId('lounge-card').first()).toContainText(title);
  expect(await reader.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);await reader.screenshot({path:info.outputPath('lounge-weekly-list.png'),fullPage:true});
  await reader.goto('http://127.0.0.1:4335/?locale=en');await expect(reader.locator('.lounge-home').getByTestId('lounge-featured')).toContainText(title);
 }finally{await other.close();}
 await page.reload();await expect(page.getByTestId('lounge-comment')).toContainText('Test route reader');expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});

test('the redesigned account form is responsive, shows passwords on request and keeps recovery accessible',async({page},info)=>{
 for(const locale of ['ko','en','ja','zh-CN','zh-TW']){
  await page.goto('/account?locale='+locale);await expect(page.getByTestId('account-entry')).toBeVisible();expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 }
 await page.goto('/account?locale=en');await page.getByLabel('Password',{exact:true}).fill('private-test-value');await expect(page.getByLabel('Password',{exact:true})).toHaveAttribute('type','password');await page.getByRole('button',{name:'Show password',exact:true}).click();await expect(page.getByLabel('Password',{exact:true})).toHaveAttribute('type','text');await page.getByRole('button',{name:'Hide password',exact:true}).click();await page.getByLabel('Password',{exact:true}).fill('');
 await page.screenshot({path:info.outputPath('account-login-redesign.png'),fullPage:true});
 await page.getByRole('button',{name:'Create account',exact:true}).first().click();await expect(page.getByLabel('Public nickname')).toBeVisible();await page.screenshot({path:info.outputPath('account-register-redesign.png'),fullPage:true});
 await page.getByRole('button',{name:'Recover account',exact:true}).click();await expect(page.getByLabel('Recovery code',{exact:true})).toBeVisible();
});
