import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {test,expect} from './fixtures.js';
import {BuilderCatalogSchema,builderPlaceKey} from '@trip-fit/domain';
import {tripKitCopy} from '../../apps/web/src/i18n/trip-kit.js';

test('five travel tools work together without replacing a companion’s existing route',async({page,context,browser,request},info)=>{
 await context.route('https://**/*',r=>r.fulfill({status:204,body:''}));
 const catalog=BuilderCatalogSchema.parse(await(await request.get('/api/course-builder?locale=en')).json());
 await page.goto('/?locale=en');await expect(page.getByTestId('home-trip-kit')).toContainText('Offline pocket route');await page.getByTestId('home-walk').click();
 await page.locator('[data-module-id="edit-001"]').getByTestId('preview-module').click();await page.getByTestId('add-preview').click();
 const kit=page.getByTestId('trip-kit'),tabs=kit.locator('.trip-kit-tabs'),plan=page.getByTestId('builder-plan');
 await expect(tabs.getByRole('button')).toHaveCount(5);
 const initialKeys=await plan.getByTestId('builder-stop').evaluateAll(rows=>rows.map(r=>r.getAttribute('data-place-key')));
 await tabs.getByRole('button',{name:'Ask a local',exact:true}).click();await kit.locator('#trip-kit-help').getByRole('button').click();
 await expect(page.getByRole('dialog')).toContainText('여기로 가려면');await page.getByRole('dialog').getByRole('button',{name:'Close ×'}).click();
 await tabs.getByRole('button',{name:'Add a food or café break',exact:true}).click();
 const choice=kit.locator('.break-choice').first();await expect(choice).toBeVisible();const chosenName=await choice.locator('strong').innerText();await choice.getByRole('button',{name:'Insert after this mission'}).click();
 await expect(plan.getByTestId('builder-stop').nth(1)).toContainText(chosenName);
 const newKeys=await plan.getByTestId('builder-stop').evaluateAll(rows=>rows.map(r=>r.getAttribute('data-place-key')));
 expect(newKeys.filter(k=>initialKeys.includes(k))).toEqual(initialKeys);
 await tabs.getByRole('button',{name:'Share with a companion',exact:true}).click();const link=await kit.getByRole('textbox',{name:'Route link'}).inputValue();
 const extra=catalog.places.find(p=>!newKeys.includes(builderPlaceKey(p)));if(!extra)throw Error('No unused place');
 const other=await browser.newContext({viewport:info.project.use.viewport??{width:360,height:800},baseURL:new URL(link).origin});
 try{
  await other.route('https://**/*',r=>r.fulfill({status:204,body:''}));
  await other.addInitScript(ref=>{if(!localStorage.getItem('dallabusan.course-builder.v1'))localStorage.setItem('dallabusan.course-builder.v1',JSON.stringify({version:1,refs:[ref],savedAt:new Date().toISOString()}));},{kind:extra.kind,id:extra.id});
  const recipient=await other.newPage();await recipient.goto(link);const shared=recipient.getByTestId('shared-route');await expect(shared.locator('li')).toHaveCount(newKeys.length);
  await expect(recipient.getByTestId('builder-stop')).toHaveCount(1);
  await shared.getByRole('button',{name:'Add these places to my route',exact:true}).click();await expect(recipient.getByTestId('builder-stop')).toHaveCount(newKeys.length+1);
  expect(await recipient.getByTestId('builder-stop').evaluateAll(rows=>rows.map(r=>r.getAttribute('data-place-key')))).toEqual([builderPlaceKey(extra),...newKeys]);
  await recipient.reload();await expect(recipient.getByTestId('builder-stop')).toHaveCount(newKeys.length+1);
  await recipient.goto('/build-your-day?locale=en#route=destination:missing');await expect(recipient.getByTestId('shared-route').getByRole('alert')).toBeVisible();await expect(recipient.getByTestId('builder-stop')).toHaveCount(newKeys.length+1);
 }finally{await other.close();}
 await tabs.getByRole('button',{name:'Offline pocket route',exact:true}).click();
 const offlineDownload=page.waitForEvent('download');await kit.getByRole('button',{name:'Save offline HTML',exact:true}).click();const offlineFile=info.outputPath('pocket.html');await(await offlineDownload).saveAs(offlineFile);
 const offline=await context.newPage();await context.setOffline(true);
 try{await offline.goto(pathToFileURL(offlineFile).href);await expect(offline.locator('li')).toHaveCount(newKeys.length);await expect(offline.locator('body')).toContainText('Planned · not recorded');}finally{await context.setOffline(false);await offline.close();}
 await tabs.getByRole('button',{name:'My Busan postcard',exact:true}).click();await kit.getByLabel('A short memory (optional)').fill('My first day in Busan');await kit.getByRole('button',{name:'Create postcard',exact:true}).click();await expect(kit.getByRole('img')).toBeVisible();
 const pngDownload=page.waitForEvent('download');await kit.getByRole('link',{name:'Save image ↓'}).click();const png=info.outputPath('postcard.png');await(await pngDownload).saveAs(png);const bytes=await readFile(png);expect(bytes.readUInt32BE(16)).toBe(1080);expect(bytes.readUInt32BE(20)).toBeGreaterThan(430);
 await kit.getByLabel('A short memory (optional)').fill('A new caption');await expect(kit.getByRole('img')).toHaveCount(0);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await kit.scrollIntoViewIfNeeded();await page.screenshot({path:info.outputPath('kit.png')});
});

test('the travel kit stays usable in all five interface languages',async({page,context})=>{
 await context.route('https://**/*',r=>r.fulfill({status:204,body:''}));
 for(const locale of ['ko','en','ja','zh-CN','zh-TW'] as const){
  const c=tripKitCopy(locale);await page.goto('/build-your-day?locale='+locale+'#route=destination:busan-373');
  const shared=page.getByTestId('shared-route');await expect(shared).toContainText(c.shared);
  await shared.getByRole('button',{name:c.import,exact:true}).click();
  const kit=page.getByTestId('trip-kit');await expect(kit).toContainText(c.title);
  for(const name of [c.share,c.offline,c.help,c.break,c.postcard])await kit.locator('.trip-kit-tabs').getByRole('button',{name,exact:true}).click();
  await expect(kit.getByLabel(c.caption)).toBeVisible();expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 }
});

test('copies a course link when an in-app browser blocks the Clipboard API',async({page,context})=>{
 await page.addInitScript(()=>{try{Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async()=>{throw Error('clipboard denied');}}});}catch{/* The fallback still runs if the browser protects this property. */}document.execCommand=()=>true;});
 await context.route('https://**/*',r=>r.fulfill({status:204,body:''}));
 await page.goto('/build-your-day?locale=en#route=destination:busan-373');
 const shared=page.getByTestId('shared-route');await shared.getByRole('button',{name:'Add these places to my route',exact:true}).click();
 const kit=page.getByTestId('trip-kit');await kit.locator('.trip-kit-tabs').getByRole('button',{name:'Share with a companion',exact:true}).click();
 await kit.getByRole('button',{name:'Copy route link',exact:true}).click();
 await expect(kit.getByRole('status')).toContainText('Link copied');
 await expect(kit.getByRole('textbox',{name:'Route link'})).toHaveValue(/#route=/);
});
