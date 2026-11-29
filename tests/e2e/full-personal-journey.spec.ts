import {test,expect} from './fixtures.js';
import {BuilderCatalogSchema,builderPlaceKey} from '@trip-fit/domain';
test('hotel, reorder, sign-in return, location check-ins and badge form one journey',async({page,context,request},info)=>{
 await context.route('https://**/*',r=>r.fulfill({status:204,body:''}));
 await context.route('https://routing.openstreetmap.de/**',r=>{
   const pair=new URL(r.request().url()).pathname.split('/').at(-1)??'';
   return r.fulfill({json:{code:'Ok',waypoints:[{distance:1},{distance:1}],routes:[{legs:[{distance:200,duration:160,steps:[{mode:'walking',name:'',distance:200,maneuver:{type:'depart'},geometry:{type:'LineString',coordinates:pair.split(';').map(p=>p.split(',').map(Number))}}]}]}]}});
 });
 await page.route('**/api/start-search',r=>r.fulfill({json:{results:[{id:'W:1',name:'Chosen Hotel',address:'20 Sample Road, Busan',kind:'place',coordinates:{lat:35.115,lng:129.04}}]}}));
 const catalog=BuilderCatalogSchema.parse(await(await request.get('/api/course-builder?locale=en')).json());
 await page.goto('/?locale=en');await page.getByTestId('home-walk').click();
 await page.locator('[data-module-id="edit-001"]').getByTestId('preview-module').click();await page.getByTestId('add-preview').click();
 const j=page.getByTestId('my-journey'),plan=page.getByTestId('builder-plan'),search=page.getByTestId('start-search');
 await search.getByRole('searchbox').fill('Chosen Hotel');await search.getByRole('button',{name:'Search',exact:true}).click();
 await search.getByRole('button',{name:'Start here · Chosen Hotel'}).click();await expect(j.locator('.walk-guide h3')).toContainText('Chosen Hotel');
 await plan.getByRole('button',{name:'Move down 1',exact:true}).click();
 const first=await plan.getByTestId('builder-stop').first().locator('.builder-stop-name span').innerText();
 await expect(j.locator('.walk-guide h3')).toContainText(first);
 await j.getByRole('link',{name:'Sign in to save visits',exact:false}).click();
 await page.getByRole('button',{name:'Create account',exact:true}).first().click();
 await page.getByLabel('Username (4–24 lowercase letters, numbers, underscores)').fill('fj_'+Date.now().toString(36)+'_'+info.project.name.slice(0,1));
 await page.getByLabel('Public nickname').fill('Full journey');
 await page.getByLabel('Password (12–128 characters)').fill('test-only-full-journey-password');
 await page.getByRole('checkbox').check();await page.getByRole('button',{name:'Create account',exact:true}).last().click();
 await page.getByRole('button',{name:'I saved my recovery code',exact:true}).click();
 await expect(j.locator('.selected-start')).toContainText('Chosen Hotel');
 await page.reload();await expect(j.locator('.selected-start')).toContainText('Chosen Hotel');
 await expect(j.locator('.walk-guide h3')).toContainText(first);
 await j.getByRole('button',{name:'Clear starting point',exact:true}).click();
 await expect(j.locator('.selected-start')).toHaveCount(0);
 await j.locator('.journey-start summary').click();
 await search.getByRole('searchbox').fill('Chosen Hotel');await search.getByRole('button',{name:'Search',exact:true}).click();await search.getByRole('button',{name:'Start here · Chosen Hotel'}).click();
 let keys=await plan.getByTestId('builder-stop').evaluateAll(elements=>elements.map(e=>e.getAttribute('data-place-key')));
 await context.grantPermissions(['geolocation']);
 for(let i=0;i<keys.length;i++){
   const key=keys[i];
   const place=catalog.places.find(p=>builderPlaceKey(p)===key);
   if(!place?.coordinates)throw Error('Missing test place coordinates');
   await context.setGeolocation({latitude:place.coordinates.lat,longitude:place.coordinates.lng,accuracy:5});
   await j.getByRole('button',{name:'Check arrival with location',exact:true}).click();
   await context.setGeolocation({latitude:place.coordinates.lat,longitude:place.coordinates.lng,accuracy:5});
   await expect(j.getByRole('status').first()).toContainText((i+1)+' /');
   await expect(j.locator('.visit-saved')).toContainText(place.name);
   if(i===0){
    const kit=j.getByTestId('trip-kit');await kit.locator('.trip-kit-tabs').getByRole('button',{name:'Add a food or café break',exact:true}).click();
    await kit.locator('.break-choice').first().getByRole('button',{name:'Insert after this mission'}).click();
    await expect(j.getByRole('status').first()).toContainText('1 /');
    keys=await plan.getByTestId('builder-stop').evaluateAll(elements=>elements.map(e=>e.getAttribute('data-place-key')));
   }
 }
 await expect(j.getByTestId('my-route-badge')).toContainText('Checkpoint location record');
 await page.reload();await expect(j.getByTestId('my-route-badge')).toContainText('Checkpoint location record');
 const completedKit=j.getByTestId('trip-kit');await completedKit.locator('.trip-kit-tabs').getByRole('button',{name:'My Busan postcard',exact:true}).click();
 await completedKit.getByRole('button',{name:'Create postcard',exact:true}).click();await expect(completedKit.getByRole('img')).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});
