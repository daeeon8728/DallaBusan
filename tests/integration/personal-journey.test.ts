import Fastify from 'fastify';
import {it,expect} from 'vitest';
import {MemberAuthSchema} from '@trip-fit/domain';
import {registerCommunityRoutes} from '../../apps/server/src/community/routes.js';
import {createCommunityStore} from '../../apps/server/src/community/store.js';
import {loadCommunityConfig} from '../../apps/server/src/config/community.js';
import {loadQuest} from '../../apps/server/src/config/quest.js';
it('checks chosen places against source coordinates and keeps records after reordering',async()=>{
 const app=Fastify(),store=createCommunityStore(':memory:'),origin='http://127.0.0.1:4343';
 registerCommunityRoutes(app,loadCommunityConfig(false,{NODE_ENV:'test',COMMUNITY_ALLOWED_ORIGINS:origin}),loadQuest(),()=>true,store,undefined,{quest:()=>true,food:()=>true,place:ref=>['busan-1310','busan-2172'].includes(ref.id)?{lat:35.19602,lng:129.2132}:null});
 try{
 const result=await app.inject({method:'POST',url:'/api/community/auth/register',headers:{origin},payload:{username:'customwalker',nickname:'My walk',password:'test-only-walker-password'}});
 const user=MemberAuthSchema.parse(result.json()),cookie=String(result.headers['set-cookie']).split(';')[0]??'';
 const headers={origin,cookie,'x-csrf-token':user.csrf??'','content-type':'application/json'};
 const places='destination:busan-1310,destination:busan-2172';
 const write=(payload:unknown)=>app.inject({method:'POST',url:'/api/community/journey?places='+places,headers,payload:JSON.stringify(payload)});
 expect((await write({id:'destination:busan-1310',method:'location',position:{lat:35.3,lng:129.3,accuracy:1,capturedAt:Date.now()}})).statusCode).toBe(422);
 expect((await write({id:'destination:busan-266',method:'manual'})).statusCode).toBe(404);
 expect((await write({id:'destination:busan-2172',method:'location',position:{lat:35.19602,lng:129.2132,accuracy:5,capturedAt:Date.now()}})).statusCode).toBe(200);
 const reordered=await app.inject({url:'/api/community/journey?places=destination:busan-2172,destination:busan-1310',headers});
 expect(reordered.json()).toMatchObject({steps:[{id:'destination:busan-2172',method:'location'}]});
 expect((await app.inject('/api/community/journey?places='+places)).statusCode).toBe(401);
 expect((await app.inject({method:'POST',url:'/api/community/journey?places='+places,headers:{origin,cookie},payload:{id:'destination:busan-1310',method:'manual'}})).statusCode).toBe(403);
 expect((await app.inject({url:'/api/community/journey?places=destination:unknown',headers})).statusCode).toBe(400);
 }finally{await app.close();store.close();}
});
