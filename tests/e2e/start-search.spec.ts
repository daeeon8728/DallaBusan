import {test,expect} from './fixtures.js';
test('selecting a searched hotel immediately routes to the traveler’s edited first stop',async({page})=>{
 await page.route('https://**/*',r=>r.fulfill({status:204,body:''}));
 const legs:string[]=[];
 await page.route('https://routing.openstreetmap.de/**',r=>{
   const pair=new URL(r.request().url()).pathname.split('/').at(-1)??'';legs.push(pair);
   return r.fulfill({json:{code:'Ok',waypoints:[{distance:1},{distance:1}],routes:[{legs:[{distance:200,duration:160,steps:[{mode:'walking',name:'Test street',distance:200,maneuver:{type:'depart'},geometry:{type:'LineString',coordinates:pair.split(';').map(p=>p.split(',').map(Number))}}]}]}]}});
 });
 let fail=true;
 const inputs:string[]=[];
 await page.route('**/api/start-search',r=>{
   const body=r.request().postDataJSON();inputs.push(body.q);
   if(fail)return r.fulfill({status:503,json:{error:'unavailable'}});
   return r.fulfill({json:{results:body.q==='unknown'?[]:[{id:'W:1',name:'Chosen Hotel',address:'20 Sample Road, Busan',kind:'place',coordinates:{lat:35.115,lng:129.04}}]}});
 });
 await page.goto('/?locale=en');await page.getByTestId('home-walk').click();
 await page.locator('[data-module-id="edit-001"]').getByTestId('preview-module').click();await page.getByTestId('add-preview').click();
 const plan=page.getByTestId('builder-plan'),journey=page.getByTestId('my-journey'),search=page.getByTestId('start-search');
 await plan.getByRole('button',{name:'Move down 1',exact:true}).click();
 const first=await plan.getByTestId('builder-stop').first().locator('.builder-stop-name span').innerText();
 await search.getByRole('searchbox').fill('unknown');expect(inputs).toHaveLength(0);
 await search.getByRole('button',{name:'Search',exact:true}).click();await expect(search.getByRole('alert')).toBeVisible();
 fail=false;await search.getByRole('button',{name:'Search',exact:true}).click();await expect(search.getByRole('status')).toContainText('No results');
 await search.getByRole('searchbox').fill('Chosen Hotel');await search.getByRole('button',{name:'Search',exact:true}).click();
 await search.getByRole('button',{name:'Start here · Chosen Hotel'}).click();
 await expect(journey.locator('.selected-start')).toContainText('Chosen Hotel');await expect(journey.locator('.selected-start')).toContainText('20 Sample Road');
 await expect(journey.locator('.walk-guide path.leaflet-interactive').first()).toBeVisible();
 await expect(journey.locator('.walk-guide h3')).toContainText(first);
 expect(legs[0]?.split(';')[0]).toBe('129.04,35.115');
 await page.screenshot({path:'test-results/hotel-start-'+test.info().project.name+'.png',animations:'disabled'});
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});
