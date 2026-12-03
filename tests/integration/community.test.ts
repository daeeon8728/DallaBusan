import Fastify, { type FastifyInstance } from 'fastify';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { MemberAuthSchema, MemberSessionSchema, CommunityPostsSchema, QuestResponseSchema, QuestProgressSchema, CommunityPostSchema, ModerationQueueSchema } from '@trip-fit/domain';
import { z } from 'zod';
import { createCommunityStore, type CommunityStore } from '../../apps/server/src/community/store.js';
import { registerCommunityRoutes, distanceMeters } from '../../apps/server/src/community/routes.js';
import { loadCommunityConfig } from '../../apps/server/src/config/community.js';
import { loadQuest } from '../../apps/server/src/config/quest.js';
import { createAdminStore, type AdminStore } from '../../apps/server/src/admin/store.js';
import { loadAdminConfig } from '../../apps/server/src/config/admin.js';
import { digest, csrf as adminCsrf } from '../../apps/server/src/admin/security.js';

describe('member accounts, quest records and moderated course notes',()=>{
  let app:FastifyInstance,store:CommunityStore,admin:AdminStore,directory:string;
  const origin='http://127.0.0.1:4317',source=loadQuest(),password='test-only-member-password',adminRaw='c'.repeat(64),secret='b'.repeat(64);
  let owner={cookie:'',csrf:'',id:'',recovery:''},other={cookie:'',csrf:'',id:'',recovery:''},postId='';
  const config=()=>({...loadCommunityConfig(false,{NODE_ENV:'test',COMMUNITY_ALLOWED_ORIGINS:origin}),filename:join(directory,'members.sqlite')});
  const adminConfig=()=>loadAdminConfig(false,{ADMIN_ENABLED:'true',ADMIN_ALLOWED_ORIGINS:origin,ADMIN_STORAGE_DIR:join(directory,'admin'),ADMIN_PASSWORD_HASH:'scrypt:'+'0'.repeat(32)+':'+'0'.repeat(128),ADMIN_SESSION_SECRET:secret});
  const boot=()=>{store=createCommunityStore(config().filename);app=Fastify();registerCommunityRoutes(app,config(),source,id=>['fa01','cu03'].includes(id),store,{config:adminConfig(),store:admin});};
  const request=(path:string,body:unknown,user=owner,method:'POST'|'PUT'|'DELETE'='POST')=>app.inject({method,url:'/api/community/'+path,headers:{origin,cookie:user.cookie,'x-csrf-token':user.csrf,...(body===undefined?{}:{'content-type':'application/json'})},...(body===undefined?{}:{payload:JSON.stringify(body)})});
  const signup=async(username:string)=>{const r=await app.inject({method:'POST',url:'/api/community/auth/register',headers:{origin},payload:{username,nickname:username,password}});expect(r.statusCode,r.body).toBe(200);const data=MemberAuthSchema.parse(r.json());if(!data.user||!data.csrf||!data.recoveryCode)throw Error('Missing account');expect(String(r.headers['set-cookie'])).toContain('HttpOnly; SameSite=Strict');return{cookie:String(r.headers['set-cookie']).split(';')[0]??'',csrf:data.csrf,id:data.user.id,recovery:data.recoveryCode};};
  beforeAll(async()=>{directory=await mkdtemp(join(tmpdir(),'dallabusan-community-'));admin=createAdminStore(join(directory,'admin'));admin.newSession(digest(adminRaw),Date.now());boot();});
  afterAll(async()=>{await app.close();store.close();admin.close();await rm(directory,{recursive:true,force:true});});
  it('keeps the public quest readable in five languages without answers or invented field validation',async()=>{
    for(const locale of ['ko','en','ja','zh-CN','zh-TW']){const r=await app.inject('/api/community/quest?locale='+locale);expect(r.statusCode,r.body).toBe(200);const {quest}=QuestResponseSchema.parse(r.json());expect(quest.steps).toHaveLength(3);expect(quest.fieldValidation).toBe('not-performed');expect(r.body).not.toContain('"answer"');expect(r.body).not.toContain('"stories"');}
    expect(distanceMeters({lat:35,lng:129},{lat:35,lng:129})).toBe(0);
  });
  it('rejects cross-origin accounts and authenticates independent persistent members',async()=>{
    expect((await app.inject({method:'POST',url:'/api/community/auth/register',headers:{origin:'https://evil.test'},payload:{}})).statusCode).toBe(403);
    expect((await request('auth/register',{username:'short',nickname:'short',password:'weak'})).statusCode).toBe(400);
    owner=await signup('owner_test');other=await signup('other_test');
    expect(store.user('owner_test')?.password).not.toBe(password);expect(store.user('owner_test')?.recovery).not.toBe(owner.recovery);
    const r=await app.inject({url:'/api/community/auth/session',headers:{cookie:owner.cookie}});expect(MemberSessionSchema.parse(r.json()).user?.id).toBe(owner.id);expect(r.headers['cache-control']).toBe('no-store');expect(r.json().user).not.toHaveProperty('password');expect(r.body).not.toContain('scrypt:');expect(MemberSessionSchema.parse(r.json()).user?.passwordAvailable).toBe(true);
    expect((await request('auth/login',{username:'owner_test',password:'incorrect'})).statusCode).toBe(401);
    expect((await request('auth/register',{username:'owner_test',nickname:'duplicate',password})).statusCode).toBe(409);
  });
  it('blocks CSRF, invalid targets and invalid dates before storing any post',async()=>{
    const body={target:'course:fa01',kind:'tip',locale:'ko',visitedOn:'2026-11-20',text:'직접 다녀온 여행 경험을 남깁니다.'};
    expect((await app.inject({method:'POST',url:'/api/community/posts',headers:{origin,cookie:owner.cookie},payload:body})).statusCode).toBe(403);
    expect((await request('posts',{...body,target:'course:fa99'})).statusCode).toBe(404);
    expect((await request('posts',{...body,visitedOn:'2026-02-30'})).statusCode).toBe(400);
    expect((await request('posts',{...body,visitedOn:'2099-01-01'})).statusCode).toBe(400);
    expect((await request('posts',{...body,kind:'admin'})).statusCode).toBe(400);
  });
  it('keeps new posts private until approval and enforces ownership and scoped course IDs',async()=>{
    const body={target:'course:fa01',kind:'tip',locale:'ko',visitedOn:'2026-11-20',text:'<script>alert(1)</script> 계단에서는 잠시 쉬어가세요.'};
    const r=await request('posts',body);expect(r.statusCode,r.body).toBe(200);postId=z.object({post:CommunityPostSchema}).parse(r.json()).post.id;
    expect(CommunityPostsSchema.parse((await app.inject('/api/community/posts?target=course:fa01')).json()).items).toHaveLength(0);
    expect(CommunityPostsSchema.parse((await app.inject({url:'/api/community/posts?target=course:fa01',headers:{cookie:owner.cookie}})).json()).items[0]?.status).toBe('pending');
    expect((await request('posts/'+postId,{...body,text:'다른 사람이 수정하려는 글입니다.'},other,'PUT')).statusCode).toBe(404);
    expect((await request('posts/'+postId,undefined,other,'DELETE')).statusCode).toBe(404);
    expect(CommunityPostsSchema.parse((await app.inject('/api/community/posts?target=course:cu03')).json()).items).toHaveLength(0);
    const adminHeaders={origin,cookie:'tf_admin='+adminRaw,'x-csrf-token':adminCsrf(secret,adminRaw)};
    expect((await app.inject('/api/admin/community')).statusCode).toBe(401);
    const queue=await app.inject({url:'/api/admin/community',headers:adminHeaders});expect(ModerationQueueSchema.parse(queue.json()).items[0]?.id).toBe(postId);
    const published=await app.inject({method:'POST',url:'/api/admin/community/'+postId,headers:adminHeaders,payload:{status:'published'}});expect(published.statusCode,published.body).toBe(200);
    expect(CommunityPostsSchema.parse((await app.inject('/api/community/posts?target=course:fa01')).json()).items[0]?.text).toBe(body.text);
    expect((await request('posts/'+postId+'/report',{reason:'안전 안내를 다시 확인해 주세요.'},other)).statusCode).toBe(200);
    expect(ModerationQueueSchema.parse((await app.inject({url:'/api/admin/community',headers:adminHeaders})).json()).reports).toHaveLength(1);
    const edited=await request('posts/'+postId,{...body,text:'방문 후 내용을 다시 확인하여 수정합니다.'},owner,'PUT');expect(edited.statusCode).toBe(200);
    expect(CommunityPostsSchema.parse((await app.inject('/api/community/posts?target=course:fa01')).json()).items).toHaveLength(0);
  });
  it('checks mission order, answers, fresh accurate positions and separates manual records from location badges',async()=>{
    const steps=source.steps;if(!steps[0]||!steps[1])throw Error('Missing mission');
    const check=(index:number,method='manual',extra:Record<string,unknown>={})=>{const s=steps[index];if(!s)throw Error('Missing mission');return request('quest/checkin?locale=ko',{stepId:s.id,answer:s.answer==='-1'?'0':s.answer,method,...extra});};
    expect((await check(1)).statusCode).toBe(409);
    expect((await request('quest/checkin',{stepId:steps[0].id,answer:'2',method:'manual'})).statusCode).toBe(422);
    expect((await check(0,'location',{position:{...steps[0].coordinates,accuracy:10,capturedAt:Date.now()-120000}})).statusCode).toBe(422);
    expect((await check(0,'location',{position:{lat:0,lng:0,accuracy:10,capturedAt:Date.now()}})).statusCode).toBe(422);
    expect((await check(0,'location',{position:{...steps[0].coordinates,accuracy:100,capturedAt:Date.now()}})).statusCode).toBe(422);
    for(let i=0;i<3;i++)expect((await check(i)).statusCode).toBe(200);
    let progress=QuestProgressSchema.parse((await app.inject({url:'/api/community/quest/progress?locale=ko',headers:{cookie:owner.cookie}})).json());expect(progress.badge?.method).toBe('manual');expect(progress.steps).toHaveLength(3);
    for(let i=0;i<3;i++){const s=steps[i];if(!s)throw Error('Missing');expect((await check(i,'location',{position:{...s.coordinates,accuracy:10,capturedAt:Date.now()}})).statusCode).toBe(200);}
    progress=QuestProgressSchema.parse((await app.inject({url:'/api/community/quest/progress',headers:{cookie:owner.cookie}})).json());expect(progress.badge?.method).toBe('location');expect(JSON.stringify(store.progress(owner.id,source.version))).not.toContain('lat');expect(store.progress(owner.id,'new-version')).toHaveLength(0);
    expect(QuestProgressSchema.parse((await app.inject({url:'/api/community/quest/progress',headers:{cookie:other.cookie}})).json()).badge).toBeNull();
  });
  it('survives a server restart, revokes old sessions after recovery and deletes member data on account deletion',async()=>{
    await app.close();store.close();boot();
    expect(MemberSessionSchema.parse((await app.inject({url:'/api/community/auth/session',headers:{cookie:owner.cookie}})).json()).user?.id).toBe(owner.id);
    expect(store.progress(owner.id,source.version)).toHaveLength(3);
    const recoveries=await Promise.all([0,1].map(()=>request('auth/recover',{username:'owner_test',recoveryCode:owner.recovery,password:'replacement-test-password'})));expect(recoveries.map(r=>r.statusCode).sort()).toEqual([200,401]);const r=recoveries.find(r=>r.statusCode===200);if(!r)throw Error('Missing recovery');const data=MemberAuthSchema.parse(r.json());
    expect(MemberSessionSchema.parse((await app.inject({url:'/api/community/auth/session',headers:{cookie:owner.cookie}})).json()).user).toBeNull();
    expect((await request('auth/recover',{username:'owner_test',recoveryCode:owner.recovery,password})).statusCode).toBe(401);
    owner={...owner,cookie:String(r.headers['set-cookie']).split(';')[0]??'',csrf:data.csrf??'',recovery:data.recoveryCode??''};
    expect((await request('auth/account',{password:'replacement-test-password'},owner,'DELETE')).statusCode).toBe(200);
    expect(store.user('owner_test')).toBeNull();expect(store.post(postId)).toBeNull();expect(store.progress(owner.id,source.version)).toHaveLength(0);
    expect((await request('auth/logout',{},owner)).statusCode).toBe(401);
  });
  it('fails closed in read-only deployments while leaving quest guidance available',async()=>{
    const readonly=Fastify();registerCommunityRoutes(readonly,{...config(),enabled:false},source,()=>true);
    try{expect((await readonly.inject('/api/community/quest')).statusCode).toBe(200);expect(MemberSessionSchema.parse((await readonly.inject('/api/community/auth/session')).json()).enabled).toBe(false);expect((await readonly.inject({method:'POST',url:'/api/community/auth/register',payload:{}})).statusCode).toBe(503);}finally{await readonly.close();}
  });
  it('expires sessions and limits repeated attempts',()=>{
    const name='expiry_'+randomUUID().slice(0,8);const user=store.register(name,'Test','unused','unused');store.newSession(digest('test'),user.id,0);expect(store.session(digest('test'),7*86400000)).toBeNull();
    for(let i=0;i<3;i++)expect(store.takeLimit('unit',3,1000,0)).toBe(true);expect(store.takeLimit('unit',3,1000,0)).toBe(false);expect(store.takeLimit('unit',3,1000,1001)).toBe(true);
    expect(store.takeLimit('long-window',1,900000,1000)).toBe(true);expect(store.takeLimit('short-window',1,60000,70000)).toBe(true);expect(store.takeLimit('long-window',1,900000,70000)).toBe(false);
  });
});
