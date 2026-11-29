import {test,expect} from './fixtures.js';
import {QuestResponseSchema} from '@trip-fit/domain';

test('nearby arrival connects walking, check-in, food reveal and a location badge',async({page,context,request},info)=>{
 await context.route('https://**/*',r=>r.fulfill({status:204,body:''}));
 await context.route('https://routing.openstreetmap.de/**',route=>{
   const pair=new URL(route.request().url()).pathname.split('/').at(-1)??'';
   return route.fulfill({json:{code:'Ok',waypoints:[{distance:1},{distance:1}],routes:[{legs:[{distance:100,duration:80,steps:[{name:'',mode:'walking',distance:100,maneuver:{type:'depart'},geometry:{type:'LineString',coordinates:pair.split(';').map(p=>p.split(',').map(Number))}}]}]}]}});
 });
 const quest=QuestResponseSchema.parse(await (await request.get('/api/community/quest?locale=en')).json()).quest;
 const registered=await context.request.post('/api/community/auth/register',{headers:{Origin:'http://127.0.0.1:4343'},data:{username:'qw_'+Date.now().toString(36)+'_'+info.project.name.slice(0,1),nickname:'Walk check',password:'test-only-quest-walk-password'}});
 expect(registered.ok()).toBe(true);
 await context.grantPermissions(['geolocation']);
 await context.setGeolocation({latitude:quest.steps[0]!.coordinates.lat,longitude:quest.steps[0]!.coordinates.lng,accuracy:5});
 await page.goto('/quests/choryang?locale=en');
 await expect(page.getByTestId('quest-food').locator('a')).toHaveCount(0);
 await page.getByRole('button',{name:'Enable arrival alerts',exact:true}).click();
 for(const [i,step] of quest.steps.entries()){
   await context.setGeolocation({latitude:step.coordinates.lat,longitude:step.coordinates.lng,accuracy:5});
   await expect(page.getByTestId('quest-walk')).toContainText('You are near the mission.');
   const mission=page.getByTestId('mission-'+step.id);
   await mission.locator('input[type=radio]').first().check();
   await mission.getByRole('button',{name:'Check arrival using my location',exact:true}).click();
   await expect(mission.locator('.quest-story')).toBeVisible();
   await expect(page.getByTestId('quest-food').locator('a')).toHaveAttribute('href','/food/1475?locale=en');
   if(i<2)await expect(page.getByTestId('quest-walk').getByRole('heading',{level:3})).toContainText(quest.steps[i+1]!.name);
 }
 await expect(page.getByTestId('quest-walk')).toHaveCount(0);
 await expect(page.getByTestId('quest-badge')).toContainText('Checkpoint location record');
 await page.reload();
 await expect(page.getByTestId('quest-badge')).toContainText('Checkpoint location record');
});
