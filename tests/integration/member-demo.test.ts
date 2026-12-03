import {describe,it,expect} from 'vitest';
import {createRuntimeApp} from '../../apps/server/src/runtime.js';
import {loadCommunityConfig} from '../../apps/server/src/config/community.js';
import {MemberAuthSchema,MemberSessionSchema,CompletedCoursesSchema,QuestProgressSchema,CoursesResponseSchema} from '@trip-fit/domain';

describe('member authentication and explicit manual demo journal',()=>{
 it('limits repeated account guesses without locking other accounts on the same network',async()=>{
  const origin='http://127.0.0.1:4335';
  const app=await createRuntimeApp({communityConfig:loadCommunityConfig(false,{NODE_ENV:'test',COMMUNITY_ALLOWED_ORIGINS:origin})});
  try{
   for(let i=0;i<8;i++)expect((await app.inject({method:'POST',url:'/api/community/auth/login',headers:{origin},payload:{username:'guessed_user',password:'wrong'}})).statusCode).toBe(401);
   expect((await app.inject({method:'POST',url:'/api/community/auth/login',headers:{origin},payload:{username:'guessed_user',password:'wrong'}})).statusCode).toBe(429);
   expect((await app.inject({method:'POST',url:'/api/community/auth/register',headers:{origin},payload:{username:'another_user',nickname:'Another',password:'abcdefgh'}})).statusCode).toBe(200);
  }finally{await app.close();}
 },20000);
 it('uses local defaults for blank config but keeps production closed without origins',()=>{
  expect(loadCommunityConfig(false,{NODE_ENV:'development',COMMUNITY_ALLOWED_ORIGINS:''}).enabled).toBe(true);
  expect(loadCommunityConfig(false,{NODE_ENV:'production',COMMUNITY_ENABLED:'true',COMMUNITY_ALLOWED_ORIGINS:''}).enabled).toBe(false);
  const config=loadCommunityConfig(false,{NODE_ENV:'production',COMMUNITY_ENABLED:'true',COMMUNITY_ALLOWED_ORIGINS:'https://dallabusan.com,https://www.dallabusan.com'});
  expect(config.origins).toContain('https://www.dallabusan.com');expect(config.origins).not.toContain('https://evil.test');
 });
 it('accepts eight-character passwords, preserves sessions, and seeds only the explicitly opted-in user',async()=>{
  const origin='http://127.0.0.1:4335';
  const app=await createRuntimeApp({communityConfig:loadCommunityConfig(false,{NODE_ENV:'test',COMMUNITY_ALLOWED_ORIGINS:origin})});
  const post=(path:string,body:Record<string,unknown>,cookie='',csrf='')=>app.inject({method:'POST',url:'/api/community/'+path,headers:{origin,cookie,'x-csrf-token':csrf},payload:body});
  try{
   expect((await post('auth/register',{username:'demo_test',nickname:'Demo',password:'1234567'})).statusCode).toBe(400);
   const registration=await post('auth/register',{username:'  DEMO_TEST  ',nickname:'Demo',password:'abcdefgh'});
   expect(registration.statusCode,registration.body).toBe(200);
   const auth=MemberAuthSchema.parse(registration.json()),cookie=String(registration.headers['set-cookie']).split(';')[0]??'',csrf=auth.csrf??'';
   expect(auth.user?.username).toBe('demo_test');expect(auth.user?.demo).toBeUndefined();
   expect((await post('journal/demo',{confirmation:'manual-demo-records'})).statusCode).toBe(401);
   expect((await post('journal/demo',{confirmation:'manual-demo-records'},cookie)).statusCode).toBe(403);
   expect((await post('journal/demo',{confirmation:'wrong'},cookie,csrf)).statusCode).toBe(400);
   expect((await app.inject({url:'/api/community/courses',headers:{cookie}})).json().total).toBe(0);
   const seeded=await post('journal/demo',{confirmation:'manual-demo-records'},cookie,csrf);expect(seeded.statusCode,seeded.body).toBe(200);
   const records=CompletedCoursesSchema.parse((await app.inject({url:'/api/community/courses?locale=ko',headers:{cookie}})).json());
   const catalog=CoursesResponseSchema.parse((await app.inject('/api/courses?locale=ko')).json());
   expect(records.total).toBe(150);expect(records.items.map(c=>c.id).sort()).toEqual(catalog.items.map(c=>c.id).sort());
   expect(records.items.every(c=>c.method==='manual')).toBe(true);
   const progress=QuestProgressSchema.parse((await app.inject({url:'/api/community/quest/progress',headers:{cookie}})).json());
   expect(progress.steps).toHaveLength(3);expect(progress.badge?.method).toBe('manual');
   expect(MemberSessionSchema.parse((await app.inject({url:'/api/community/auth/session',headers:{cookie}})).json()).user?.demo).toBe(true);
   expect((await post('auth/logout',{},cookie,csrf)).statusCode).toBe(200);
   expect(MemberSessionSchema.parse((await app.inject({url:'/api/community/auth/session',headers:{cookie}})).json()).user).toBeNull();
   expect((await post('auth/login',{username:'demo_test',password:'wrong'})).statusCode).toBe(401);
   const login=await post('auth/login',{username:'DEMO_TEST',password:'abcdefgh'});expect(login.statusCode).toBe(200);
   expect(MemberAuthSchema.parse(login.json()).user?.demo).toBe(true);
   const freshCookie=String(login.headers['set-cookie']).split(';')[0]??'';
   expect(CompletedCoursesSchema.parse((await app.inject({url:'/api/community/courses',headers:{cookie:freshCookie}})).json()).items[0]?.completedAt).toBe(records.items[0]?.completedAt);
   const other=await post('auth/register',{username:'ordinary_user',nickname:'Ordinary',password:'abcdefgh'});
   const otherCookie=String(other.headers['set-cookie']).split(';')[0]??'';
   expect(MemberAuthSchema.parse(other.json()).user?.demo).toBeUndefined();
   expect(CompletedCoursesSchema.parse((await app.inject({url:'/api/community/courses',headers:{cookie:otherCookie}})).json()).total).toBe(0);
   expect(QuestProgressSchema.parse((await app.inject({url:'/api/community/quest/progress',headers:{cookie:otherCookie}})).json()).badge).toBeNull();
  }finally{await app.close();}
 },20000);
});
