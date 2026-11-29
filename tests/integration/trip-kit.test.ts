import {beforeAll,afterAll,it,expect} from 'vitest';
import type {FastifyInstance} from 'fastify';
import {BuilderCatalogSchema,CourseSchema,type BuilderCatalog} from '@trip-fit/domain';
import {createRuntimeApp} from '../../apps/server/src/runtime.js';
import {sharedRoute,routeShareUrl,nearbyBreaks,pocketHtml} from '../../apps/web/src/builder/trip-kit-model.js';
import {tripKitCopy} from '../../apps/web/src/i18n/trip-kit.js';
let app:FastifyInstance,catalog:BuilderCatalog;
beforeAll(async()=>{app=await createRuntimeApp({readOnlySnapshot:true});catalog=BuilderCatalogSchema.parse((await app.inject('/api/course-builder?locale=en')).json());});
afterAll(async()=>{await app?.close();});
function course(){return CourseSchema.parse({id:'my-day',title:'My route',category:'dallabusan',locale:'en',status:'editorial-idea',routeCheck:'pending',fieldValidation:'not-performed',intro:'',tips:'',steps:catalog.places.slice(0,2).map(p=>({...p,stayMinutes:45,description:null})),route:{status:'reference',mode:'walking',distanceMeters:null,durationSeconds:null,collectedAt:null,sourceUrl:catalog.mapSourceUrl,geometry:[],legs:[]},image:null,reviewedOn:''});}
it('shares only public place identities in order and rejects tampered, duplicate and oversized routes',()=>{
 const value=course(),url=routeShareUrl('https://dallabusan.com','en',value);if(!url)throw Error('Missing link');
 expect(sharedRoute(new URL(url).hash,catalog.places)).toEqual(value.steps.map(s=>({kind:s.kind,id:s.id})));
 expect(url).not.toMatch(/address|coordinates|session|csrf|hotel/);
 for(const hash of ['#route=destination:missing','#route=https://example.test','#route=food:1,food:1','#route=food:1&route=food:2','#route='+Array.from({length:13},(_,i)=>'food:'+i).join(','),'#route='+'x'.repeat(2100)])expect(sharedRoute(hash,catalog.places)).toBeNull();
});
it('suggests only unselected public food places within a two kilometre straight-line radius',()=>{
 const value=course(),anchor=catalog.places.find(p=>p.kind==='food'&&p.coordinates&&!value.steps.some(s=>s.kind===p.kind&&s.id===p.id));if(!anchor)throw Error('No food anchor');
 const first=value.steps[0];if(!first)throw Error('No first stop');
 const target={...first,coordinates:anchor.coordinates};const suggestions=nearbyBreaks(target,value,catalog.places);
 expect(suggestions.length).toBeGreaterThan(0);expect(suggestions.length).toBeLessThanOrEqual(3);
 expect(suggestions.every(s=>s.place.kind==='food'&&s.km<=2&&!value.steps.some(p=>p.id===s.place.id&&p.kind===s.place.kind))).toBe(true);
 expect(nearbyBreaks({...target,coordinates:null},value,catalog.places)).toEqual([]);
});
it('exports an inert offline file with escaped source data and explicit visit methods',()=>{
 const value=course(),first=value.steps[0];if(!first)throw Error('Missing place');
 first.name='<script>alert(1)</script>';first.address='" onload="x & <img src=x>';
 const file=pocketHtml(value,'en',[{id:first.kind+':'+first.id,method:'manual'}],tripKitCopy('en'));
 expect(file).toContain('&lt;script&gt;');expect(file).not.toContain('<script>');expect(file).not.toContain('<img');expect(file).toContain("default-src 'none'");
 expect(file).toContain('Manual visit · location unverified');expect(file).toContain('Planned · not recorded');expect(file).toContain('need an internet connection');
 expect(file).not.toContain('href=');
});
