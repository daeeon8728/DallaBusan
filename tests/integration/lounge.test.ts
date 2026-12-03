import {describe,it,expect} from 'vitest';
import {createRuntimeApp} from '../../apps/server/src/runtime.js';
import {loadCommunityConfig} from '../../apps/server/src/config/community.js';
import {MemberAuthSchema,BuilderCatalogSchema,LoungeDetailSchema,LoungeListSchema,LoungeCommentsSchema,loungeWeek} from '@trip-fit/domain';

describe('member-created course lounge',()=>{
 it('uses Monday midnight in Korea as the weekly boundary',()=>{
  expect(loungeWeek(Date.parse('2026-12-06T14:59:59Z'))).toBe('2026-11-30');
  expect(loungeWeek(Date.parse('2026-12-06T15:00:00Z'))).toBe('2026-12-07');
 });
 it('publishes source-backed routes, enforces authorship, authenticates votes and comments, ranks weekly and hides reported content',async()=>{
  const origin='http://127.0.0.1:4335',app=await createRuntimeApp({communityConfig:loadCommunityConfig(false,{NODE_ENV:'test',COMMUNITY_ALLOWED_ORIGINS:origin})});
  type User={id:string;cookie:string;csrf:string};
  const write=(path:string,payload:unknown,user?:User,method:'POST'|'DELETE'='POST',csrf=true)=>app.inject({url:'/api/community/'+path,method,headers:{origin,...payload===undefined?{}:{'content-type':'application/json'},...user?{cookie:user.cookie,...csrf?{'x-csrf-token':user.csrf}:{}}:{}},...payload===undefined?{}:{payload:JSON.stringify(payload)??'null'}});
  async function signup(name:string){const r=await write('auth/register',{username:name,nickname:name,password:'test-only-password'}),auth=MemberAuthSchema.parse(r.json());return {id:auth.user?.id??'',cookie:String(r.headers['set-cookie']).split(';')[0]??'',csrf:auth.csrf??''};}
  const get=(path:string,user?:User)=>app.inject({url:'/api/community/'+path,...user?{headers:{cookie:user.cookie}}:{}});
  try{
   const places=BuilderCatalogSchema.parse((await app.inject('/api/course-builder?locale=en')).json()).places.slice(0,3).map(({kind,id})=>({kind,id}));
   const input={title:'Test-only Busan story',text:'A traveler shares two stops without a private hotel start.',locale:'en',refs:places.slice(0,2)};
   const owner=await signup('lounge_owner'),reader=await signup('lounge_reader'),reader2=await signup('lounge_reader2'),reader3=await signup('lounge_reader3');
   expect((await write('lounge',input)).statusCode).toBe(401);expect((await write('lounge',input,owner,'POST',false)).statusCode).toBe(403);
   expect((await write('lounge',{...input,gps:{lat:35,lng:129}},owner)).statusCode).toBe(400);
   expect((await write('lounge',{...input,refs:[...input.refs,{kind:'food',id:'hidden-or-fake'}]},owner)).statusCode).toBe(409);
   expect((await write('lounge',{...input,refs:[input.refs[0],input.refs[0]]},owner)).statusCode).toBe(400);
   const created=await write('lounge',input,owner);expect(created.statusCode,created.body).toBe(200);const id=String(created.json().id);
   const second=await write('lounge',{...input,title:'Another test-only route',refs:places.slice(1,3)},owner);expect(second.statusCode).toBe(200);
   const detail=LoungeDetailSchema.parse((await get('lounge/'+id+'?locale=en',reader)).json());expect(detail.route.own).toBe(false);expect(detail.route.places).toHaveLength(2);expect(detail.route.nickname).toBe('lounge_owner');expect(detail.route.likes).toBe(0);
   expect((await get('lounge/'+id)).body).not.toContain('authorId');expect((await get('lounge/'+id)).body).not.toContain('scrypt:');
   expect((await write('lounge/'+id+'/like',{liked:true,week:detail.week},owner)).statusCode).toBe(409);
   expect((await write('lounge/'+id+'/like',{liked:true,week:'2000-01-03'},reader)).statusCode).toBe(409);
   expect((await write('lounge/'+id+'/like',{liked:true,week:detail.week})).statusCode).toBe(401);
   for(let i=0;i<2;i++)expect((await write('lounge/'+id+'/like',{liked:true,week:detail.week},reader)).statusCode).toBe(200);
   const ranked=LoungeListSchema.parse((await get('lounge?sort=popular&locale=en')).json());expect(ranked.featured?.id).toBe(id);expect(ranked.featured?.likes).toBe(1);expect(ranked.items[0]?.id).toBe(id);
   const comment=await write('lounge/'+id+'/comments',{text:'<script>alert(1)</script> This is plain text.',locale:'en'},reader);expect(comment.statusCode,comment.body).toBe(200);const commentId=String(comment.json().id);
   expect(LoungeCommentsSchema.parse((await get('lounge/'+id+'/comments')).json()).items[0]?.text).toContain('<script>');
   expect((await write('lounge-comments/'+commentId,undefined,owner,'DELETE')).statusCode).toBe(404);
   expect((await write('lounge/'+id,undefined,reader,'DELETE')).statusCode).toBe(404);
   for(let i=0;i<2;i++)await write('lounge/'+id+'/report',{reason:'test-only report reason'},reader);
   expect((await get('lounge/'+id)).statusCode).toBe(200);
   await write('lounge/'+id+'/report',{reason:'second test report'},reader2);expect((await get('lounge/'+id)).statusCode).toBe(200);
   await write('lounge/'+id+'/report',{reason:'third test report'},reader3);expect((await get('lounge/'+id)).statusCode).toBe(404);
   expect(LoungeDetailSchema.parse((await get('lounge/'+id,owner)).json()).route.status).toBe('hidden');expect(LoungeListSchema.parse((await get('lounge?sort=popular')).json()).featured).toBeNull();
   expect((await write('lounge/'+id+'/comments',{text:'Hidden parent',locale:'en'},reader)).statusCode).toBe(404);
   expect((await get('lounge?mine=true')).statusCode).toBe(401);expect(LoungeListSchema.parse((await get('lounge?mine=true',owner)).json()).items).toHaveLength(2);
   expect((await app.inject('/api/admin/community/lounge')).statusCode).toBeGreaterThanOrEqual(401);
   expect((await write('lounge/'+id,undefined,owner,'DELETE')).statusCode).toBe(200);expect((await get('lounge/'+id)).statusCode).toBe(404);
  }finally{await app.close();}
 },20000);
});
