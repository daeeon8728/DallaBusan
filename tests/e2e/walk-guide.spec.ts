import {expect,test} from './fixtures.js';

test('walks an edited itinerary in order, shows Korean help and retries a missing leg',async({page})=>{
 const requests:string[]=[];
 let fail=false;
 await page.route('https://routing.openstreetmap.de/**',async route=>{
   const url=new URL(route.request().url());
   expect(url.pathname).toContain('/routed-foot/');
   const pair=url.pathname.split('/').at(-1)??'';
   requests.push(pair);
   if(fail)return route.fulfill({json:{code:'NoRoute'}});
   const coordinates=pair.split(';').map(point=>point.split(',').map(Number));
   return route.fulfill({json:{code:'Ok',waypoints:[{distance:2},{distance:4}],routes:[{legs:[{distance:410,duration:360,steps:[
     {name:'Test street',mode:'walking',distance:410,maneuver:{type:'depart'},geometry:{type:'LineString',coordinates}}
   ]}]}]}});
 });
 await page.route('https://tiles.openfreemap.org/**',r=>r.fulfill({json:{version:8,sources:{},layers:[]}}));
 await page.goto('/build-your-day?locale=en');
 await page.locator('[data-module-id="edit-001"]').getByTestId('preview-module').click();
 await page.getByTestId('add-preview').click();
 await page.getByTestId('builder-plan').getByRole('button',{name:'Move down 1',exact:true}).click();
 const routeLink=page.getByTestId('map-export-route').first();
 await expect(routeLink).toBeVisible();
 await page.getByRole('button',{name:'Walk this course',exact:true}).click();
 const guide=page.getByTestId('walk-guide');
 await expect(guide.locator('.leaflet-overlay-pane path').first()).toBeVisible();
 await guide.getByText('Show this to a local',{exact:true}).click();
 await expect(guide.locator('[lang=ko]')).toBeVisible();
 await expect(routeLink).toContainText((await guide.getByRole('heading').innerText()).trim());
 fail=true;
 await guide.getByRole('button',{name:'Next stop',exact:false}).click();
 await expect(guide.getByText('Walking directions unavailable for this segment.',{exact:false})).toBeVisible();
 await expect(guide.locator('.leaflet-overlay-pane path')).toHaveCount(0);
 fail=false;
 await guide.getByRole('button',{name:'Try again'}).click();
 await expect(guide.locator('.leaflet-overlay-pane path').first()).toBeVisible();
 expect(requests[0]?.split(';')[1]).toBe(requests[1]?.split(';')[0]);
 expect(requests[2]).toBe(requests[1]);
 await page.reload();
 await page.getByRole('button',{name:'Walk this course',exact:true}).click();
 await expect(guide.getByRole('button',{name:'Next stop',exact:false})).toBeDisabled();
});
