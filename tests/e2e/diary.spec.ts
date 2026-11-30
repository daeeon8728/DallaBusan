import {readFile} from 'node:fs/promises';
import {test,expect} from './fixtures.js';
import {MemberAuthSchema} from '@trip-fit/domain';
test('records a GPS trail, saves visit photos, restores a backup and exports a real film',async({page,context},info)=>{
 test.setTimeout(90000);
 await context.route('https://**/*',r=>r.fulfill({status:204,body:''}));
 await page.addInitScript(()=>{
  let listener:((event:Event)=>void)|null=null;
  Object.defineProperty(navigator,'geolocation',{configurable:true,value:{watchPosition(callback:PositionCallback){listener=event=>{if(event instanceof CustomEvent){const p=event.detail;callback({coords:{latitude:p.lat,longitude:p.lng,accuracy:5,altitude:null,altitudeAccuracy:null,heading:null,speed:null,toJSON:()=>({})},timestamp:p.at,toJSON:()=>({})});}};window.addEventListener('test-gps',listener);return 1;},clearWatch(){if(listener)window.removeEventListener('test-gps',listener);listener=null;}}});
 });
 const origin='http://127.0.0.1:4343';const reg=await page.request.post(origin+'/api/community/auth/register',{headers:{Origin:origin},data:{username:'dv_'+Date.now().toString(36)+'_'+info.project.name.slice(0,1),nickname:'Diary test',password:'test-only-diary-password'}});const auth=MemberAuthSchema.parse(await reg.json());
 await page.request.post(origin+'/api/community/journey?places=destination:busan-373',{headers:{Origin:origin,'x-csrf-token':auth.csrf??''},data:{id:'destination:busan-373',method:'manual'}});
 await page.goto('/build-your-day?locale=en#route=destination:busan-373');await page.getByTestId('shared-route').getByRole('button',{name:'Add these places to my route',exact:true}).click();
 await page.getByTestId('diary-capture').getByRole('button',{name:'Add visits to my diary',exact:true}).click();await expect(page.getByTestId('diary-capture')).toContainText('Visits saved');await page.getByTestId('diary-capture').getByRole('link').click();
 const diary=page.getByTestId('travel-diary');await expect(diary.getByTestId('diary-entry')).toHaveCount(1);
 await diary.getByRole('button',{name:'Start GPS recording',exact:true}).click();
 const now=Date.now();for(const [i,lat] of [35.1,35.101,35.102].entries()){await page.evaluate(p=>window.dispatchEvent(new CustomEvent('test-gps',{detail:p})),{lat,lng:129.03,at:now-20000+i*10000});await expect(diary.getByTestId('gps-recorder').getByRole('status')).toContainText('GPS points: '+(i+1));}
 await diary.getByRole('button',{name:'Stop GPS recording',exact:true}).click();
 const image=await page.evaluate(()=>{const c=document.createElement('canvas');c.width=400;c.height=600;const x=c.getContext('2d');if(x){x.fillStyle='#d27336';x.fillRect(0,0,400,600);x.fillStyle='white';x.font='30px sans-serif';x.fillText('MY TRIP PHOTO',35,300);}return c.toDataURL('image/png').split(',')[1]??'';});
 await diary.getByLabel('Add or replace photo').setInputFiles({name:'trip.png',mimeType:'image/png',buffer:Buffer.from(image,'base64')});await expect(diary.getByTestId('diary-entry').getByRole('img')).toBeVisible();await page.reload();await expect(diary.getByTestId('diary-entry').getByRole('img')).toBeVisible();
 const backup=page.waitForEvent('download');await diary.getByRole('button',{name:'Save photos & GPS backup',exact:true}).click();const backupPath=info.outputPath('diary.json');await(await backup).saveAs(backupPath);const saved=JSON.parse(await readFile(backupPath,'utf8'));expect(saved.diary.points).toHaveLength(3);expect(Object.keys(saved.photos)).toHaveLength(1);
 await diary.getByRole('button',{name:'Create travel film',exact:false}).click();await expect(diary.getByRole('link',{name:/Save film/})).toBeVisible({timeout:45000});
 const download=page.waitForEvent('download');await diary.getByRole('link',{name:/Save film/}).click();const file=await download;await file.saveAs(info.outputPath(file.suggestedFilename()));
 const video=diary.locator('video');await video.evaluate(async v=>{if(v instanceof HTMLVideoElement)await v.play();});await page.waitForTimeout(1200);expect(await video.evaluate(v=>v instanceof HTMLVideoElement?v.currentTime:0)).toBeGreaterThan(.5);await video.evaluate(v=>{if(v instanceof HTMLVideoElement)v.pause();});
 await page.screenshot({path:info.outputPath('diary.png')});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await diary.getByRole('button',{name:'Start a new trip',exact:true}).click();await diary.getByRole('button',{name:'Replace this diary',exact:true}).click();await expect(diary.getByTestId('diary-entry')).toHaveCount(0);
 await diary.getByLabel('Restore backup',{exact:true}).setInputFiles(backupPath);await diary.getByRole('button',{name:'Replace this diary',exact:true}).click();await expect(diary.getByTestId('diary-entry').getByRole('img')).toBeVisible();
});
