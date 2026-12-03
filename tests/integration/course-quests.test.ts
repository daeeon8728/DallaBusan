import Fastify from 'fastify';
import {describe,it,expect} from 'vitest';
import {MemberAuthSchema,CourseQuestResponseSchema,CompletedCoursesSchema} from '@trip-fit/domain';
import {loadCommunityConfig} from '../../apps/server/src/config/community.js';
import {loadQuest} from '../../apps/server/src/config/quest.js';
import {createCommunityStore} from '../../apps/server/src/community/store.js';
import {registerCommunityRoutes} from '../../apps/server/src/community/routes.js';
import {defineCourseQuest,type QuestCourse} from '../../apps/server/src/community/course-quests.js';
import {badgeAppearance} from '../../apps/web/src/community/badge-appearance.js';

describe('source-versioned per-course quests',()=>{
 it('changes fingerprints for stop order/coordinates, fails closed on gaps, and keeps translated names out of identity',()=>{
  const base:QuestCourse={id:'fa01',title:'Course',steps:[{kind:'destination',id:'one',name:'One'},{kind:'food',id:'two',name:'Two'}]};
  const point={lat:35.1,lng:129.1},resolve=()=>point,original=defineCourseQuest(base,resolve);
  expect(original).not.toBeNull();
  expect(defineCourseQuest({...base,title:'Translated'},resolve)?.version).toBe(original?.version);
  expect(defineCourseQuest({...base,steps:[...base.steps].reverse()},resolve)?.version).not.toBe(original?.version);
  expect(defineCourseQuest(base,()=>({...point,lat:35.2}))?.version).not.toBe(original?.version);
  expect(defineCourseQuest(base,ref=>ref.id==='one'?point:null)).toBeNull();
  expect(defineCourseQuest({...base,steps:[...base.steps,{kind:'note',id:null,name:'Unresolved'}]},resolve)).toBeNull();
  expect(defineCourseQuest({...base,id:'da01'},resolve)?.version).not.toBe(original?.version);
  const designs=Array.from({length:150},(_,i)=>badgeAppearance('edit-'+String(i+1).padStart(3,'0')));
  expect(new Set(designs.map(d=>d.shape)).size).toBe(6);expect(new Set(designs.map(d=>d.palette)).size).toBe(8);
  expect(new Set(designs.map(d=>JSON.stringify(d))).size).toBe(150);
 });
 it('enforces order, CSRF, source version and actual location checks while keeping course badges independent',async()=>{
  const origin='http://127.0.0.1:4335',app=Fastify(),store=createCommunityStore(':memory:');
  const courses:QuestCourse[]=[{id:'fa01',title:'Test family course',steps:[{kind:'destination',id:'one',name:'First stop'},{kind:'destination',id:'two',name:'Second stop'}]},{id:'da01',title:'Test date course',steps:[{kind:'destination',id:'one',name:'First stop'},{kind:'destination',id:'two',name:'Second stop'}]}];
  const point={lat:35.1,lng:129.1};
  registerCommunityRoutes(app,loadCommunityConfig(false,{NODE_ENV:'test',COMMUNITY_ALLOWED_ORIGINS:origin}),loadQuest(),id=>courses.some(c=>c.id===id),store,undefined,{quest:()=>true,food:()=>true,courses:()=>courses,place:ref=>['one','two'].includes(ref.id)?point:null});
  let cookie='',csrf='';
  const post=(path:string,body:Record<string,unknown>,withCsrf=true)=>app.inject({method:'POST',url:'/api/community/'+path,headers:{origin,cookie,...withCsrf?{'x-csrf-token':csrf}:{}},payload:body});
  const get=(id:string)=>app.inject({url:'/api/community/courses/'+id+'/quest?locale=en',headers:{cookie}});
  try{
   const guest=CourseQuestResponseSchema.parse((await get('fa01')).json());expect(guest.steps).toHaveLength(2);expect(guest.badge).toBeNull();
   const login=await post('auth/register',{username:'course_tester',nickname:'Tester',password:'abcdefgh'}),auth=MemberAuthSchema.parse(login.json());
   cookie=String(login.headers['set-cookie']).split(';')[0]??'';csrf=auth.csrf??'';
   const body={version:guest.version,stepId:'destination:one',observed:true,method:'manual'};
   expect((await post('courses/fa01/quest',body,false)).statusCode).toBe(403);
   expect((await post('courses/fa01/quest',{...body,observed:false})).statusCode).toBe(400);
   expect((await post('courses/fa01/quest',{...body,stepId:'destination:two'})).statusCode).toBe(409);
   expect((await post('courses/fa01/quest',{...body,version:'0'.repeat(64)})).statusCode).toBe(409);
   expect((await post('courses/fa01/quest',{...body,method:'location',position:{lat:0,lng:0,accuracy:5,capturedAt:Date.now()}})).statusCode).toBe(422);
   const first=await post('courses/fa01/quest',body);expect(first.statusCode,first.body).toBe(200);expect(CourseQuestResponseSchema.parse(first.json()).badge).toBeNull();
   const second=await post('courses/fa01/quest',{...body,stepId:'destination:two'});expect(second.statusCode,second.body).toBe(200);expect(CourseQuestResponseSchema.parse(second.json()).badge?.method).toBe('manual');
   expect(CourseQuestResponseSchema.parse((await get('da01')).json()).progress).toHaveLength(0);
   expect(CompletedCoursesSchema.parse((await app.inject({url:'/api/community/courses',headers:{cookie}})).json()).items.map(c=>c.id)).toEqual(['fa01']);
   for(const stepId of ['destination:one','destination:two'])expect((await post('courses/fa01/quest',{...body,stepId,method:'location',position:{...point,accuracy:5,capturedAt:Date.now()}})).statusCode).toBe(200);
   expect(CourseQuestResponseSchema.parse((await get('fa01')).json()).badge?.method).toBe('location');
   const source=courses[0];if(!source)throw Error('Missing fixture');source.steps.reverse();
   expect(CourseQuestResponseSchema.parse((await get('fa01')).json()).progress).toHaveLength(0);
   expect((await post('courses/fa01/quest',body)).statusCode).toBe(409);
   source.steps.reverse();expect(CourseQuestResponseSchema.parse((await get('fa01')).json()).progress).toHaveLength(2);
   expect((await get('missing')).statusCode).toBe(404);
  }finally{await app.close();store.close();}
 },20000);
});
