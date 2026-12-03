/// <reference types="emscripten" />
import Fastify from 'fastify';
import {PGlite} from '@electric-sql/pglite';
import {beforeAll,afterAll,describe,it,expect} from 'vitest';
import {randomUUID} from 'node:crypto';
import {createPostgresCommunityStore,type MemberSql} from '../../apps/server/src/community/postgres.js';
import {loadCommunityConfig} from '../../apps/server/src/config/community.js';
import {registerCommunityRoutes} from '../../apps/server/src/community/routes.js';
import {loadQuest} from '../../apps/server/src/config/quest.js';
import {MemberAuthSchema,MemberSessionSchema,CommunityPostSchema,CommunityPostsSchema,LoungeModerationSchema} from '@trip-fit/domain';
import {digest} from '../../apps/server/src/admin/security.js';

describe('permanent PostgreSQL member storage',()=>{
 const db=new PGlite(),app=Fastify(),origin='https://dallabusan.com';
 const sql:MemberSql={query:async(text,params=[])=>(await db.query(text,params)).rows,transaction:commands=>db.transaction(async tx=>{const results:unknown[]=[];for(const c of commands)results.push((await tx.query(c.text,c.params??[])).rows);return results;})};
 const store=createPostgresCommunityStore('unused-in-injected-test',sql);
 let userId='',cookie='',csrf='',recovery='',postId='';
 const config=loadCommunityConfig(true,{NODE_ENV:'production',VERCEL:'1',COMMUNITY_ENABLED:'true',COMMUNITY_ALLOWED_ORIGINS:origin,POSTGRES_URL:'postgresql://test:unused@ep-test.us-east-1.aws.neon.tech/neondb?sslmode=require'});
 beforeAll(async()=>{await db.waitReady;registerCommunityRoutes(app,config,loadQuest(),id=>id==='fa01',store);await Promise.all([store.ready(),store.ready()]);},30000);
 afterAll(async()=>{await app.close();await store.close();await db.close();});
 const write=(url:string,body:unknown,method:'POST'|'PUT'|'DELETE'='POST')=>app.inject({url:'/api/community/'+url,method,headers:{origin,cookie,'x-csrf-token':csrf,'content-type':'application/json'},payload:JSON.stringify(body)});
 it('enables only explicit secure remote storage on Vercel',()=>{
  expect(config.enabled).toBe(true);expect(loadCommunityConfig(true,{NODE_ENV:'production',VERCEL:'1',COMMUNITY_ENABLED:'true',COMMUNITY_ALLOWED_ORIGINS:origin}).enabled).toBe(false);
  for(const url of ['postgresql://x:y@evil.test/db?sslmode=require','postgresql://x:y@ep-test.neon.tech/db','postgresql://x:y@ep-test.neon.tech.evil.test/db?sslmode=require'])expect(loadCommunityConfig(true,{NODE_ENV:'production',COMMUNITY_ENABLED:'true',COMMUNITY_ALLOWED_ORIGINS:origin,POSTGRES_URL:url}).enabled).toBe(false);
 });
 it('creates a real account through asynchronous routes without leaking secrets',async()=>{
  const r=await write('auth/register',{username:'postgres_owner',nickname:'DB traveler',password:'test-only-postgres-password'});expect(r.statusCode,r.body).toBe(200);const data=MemberAuthSchema.parse(r.json());userId=data.user?.id??'';csrf=data.csrf??'';recovery=data.recoveryCode??'';cookie=String(r.headers['set-cookie']).split(';')[0]??'';expect(cookie).toMatch(/^db_member=/);expect(String(r.headers['set-cookie'])).toContain('; Secure');expect(r.body).not.toContain('scrypt:');expect(r.body).not.toContain('postgresql:');
  const user=await store.user('postgres_owner');expect(user?.password).toMatch(/^scrypt:/);expect(user?.recovery).not.toBe(recovery);
 });
 it('preserves sessions and progress across independent store instances and rejects stale password checks',async()=>{
  const fresh=createPostgresCommunityStore('unused',sql);await fresh.ready();expect(MemberSessionSchema.parse((await app.inject({url:'/api/community/auth/session',headers:{cookie}})).json()).user?.id).toBe(userId);
  await fresh.complete(userId,'test-version','one','manual','2026-11-30T00:00:00Z');await store.complete(userId,'test-version','one','location','2026-11-30T00:01:00Z');await store.complete(userId,'test-version','one','manual','2026-11-30T00:02:00Z');expect((await fresh.progress(userId,'test-version'))[0]?.method).toBe('location');expect(await store.progress(userId,'another-version')).toEqual([]);
  expect(await store.newSession('stale-token',userId,Date.now(),'outdated-password')).toBe(false);expect(await store.session('stale-token',Date.now())).toBeNull();
 });
 it('seeds a manual demo transaction without changing an existing password or upgrading location evidence',async()=>{
  const records=[{version:'demo-test',stepId:'one',completedAt:'2026-12-03T00:00:00Z'}];
  const user=await store.provisionDemo('pg_demo','Demo','demo-hash','demo-recovery',records);
  expect((await store.progress(user.id,'demo-test'))[0]?.method).toBe('manual');
  expect((await store.progressFor(user.id,['demo-test']))[0]?.version).toBe('demo-test');
  await store.complete(user.id,'demo-test','one','location','2026-12-03T00:01:00Z');
  await store.provisionDemo('pg_demo','Demo','demo-hash','demo-recovery',records);
  expect((await store.progress(user.id,'demo-test'))[0]?.method).toBe('location');
  await expect(store.provisionDemo('pg_demo','Demo','other-hash','other',records)).rejects.toThrow('owner-account-conflict');
  expect((await store.user('pg_demo'))?.password).toBe('demo-hash');
 });
 it('serializes username uniqueness and rate windows in SQL',async()=>{
  const attempts=await Promise.allSettled([1,2].map(()=>store.register('race_owner','Race','hash','recovery')));expect(attempts.filter(r=>r.status==='fulfilled')).toHaveLength(1);
  expect(await store.takeLimit('long',1,900000,1000)).toBe(true);expect(await store.takeLimit('short',1,60000,70000)).toBe(true);expect(await store.takeLimit('long',1,900000,70000)).toBe(false);expect(await store.takeLimit('long',1,900000,901001)).toBe(true);
 });
 it('shares lounge routes across stores with unique weekly votes, owner isolation, reporting and delete cascades',async()=>{
  const fresh=createPostgresCommunityStore('unused',sql),owner=await store.register('pg_lounge_owner','Owner','hash','recovery'),reader=await store.register('pg_lounge_reader','Reader','hash','recovery');
  const input={title:'Test only course',text:'Test-only route story.',locale:'en' as const,refs:[{kind:'destination' as const,id:'one'},{kind:'destination' as const,id:'two'}]};
  const id=await store.loungeCreate(owner.id,input,'2026-12-03T00:00:00Z');
  expect((await fresh.loungeGet(id,reader.id,'2026-11-30'))?.title).toBe(input.title);
  await Promise.all([store.loungeLike(id,reader.id,'2026-11-30',true),fresh.loungeLike(id,reader.id,'2026-11-30',true)]);
  expect((await store.loungeGet(id,reader.id,'2026-11-30'))?.likes).toBe(1);expect((await store.loungeGet(id,reader.id,'2026-12-07'))?.likes).toBe(0);
  await fresh.loungeLike(id,reader.id,'2026-12-07',true);expect((await store.loungeGet(id,reader.id,'2026-12-07'))?.liked).toBe(1);
  expect(await store.loungeDelete(id,reader.id)).toBe(false);
  const comment=await fresh.loungeAddComment(id,reader.id,{text:'Test-only helpful note',locale:'en'},'2026-12-03T00:01:00Z');if(!comment)throw Error('Expected stored comment');expect((await store.loungeComments(id,owner.id,1))).toHaveLength(1);
  for(const user of [owner,await store.register('pg_report_two','Reporter','hash','recovery'),await store.register('pg_report_three','Reporter','hash','recovery')])await store.loungeReport('comment',comment,user.id,'test-only spam reason');
  expect((await fresh.loungeComments(id,owner.id,1))).toHaveLength(0);expect((await store.loungeComments(id,reader.id,1))[0]?.status).toBe('hidden');
  const queue=LoungeModerationSchema.parse(await store.loungeQueue());expect(queue.items.some(row=>row.id===comment&&row.reports===3&&row.reasons.length===3)).toBe(true);
  await store.loungeModerate('comment',comment,'published');expect((await fresh.loungeComments(id,owner.id,1))).toHaveLength(1);
  await store.deleteAccount(owner.id);expect(await fresh.loungeGet(id,reader.id,'2026-12-07')).toBeNull();expect(await fresh.loungeComment(comment)).toBeNull();expect(await fresh.loungeAddComment(id,reader.id,{text:'Parent was deleted',locale:'en'},'2026-12-03T00:02:00Z')).toBeNull();
 });
 it('persists Google identities and consumes browser-bound transactions once across store instances',async()=>{
  const fresh=createPostgresCommunityStore('unused',sql),flow={verifier:'c'.repeat(64),nonce:'d'.repeat(64),locale:'en' as const,returnTo:'day',mode:'login' as const,memberId:null,sessionHash:null};
  await store.saveGoogleFlow('state','browser',flow,Date.now()+60000);
  expect(await fresh.consumeGoogleFlow('state','wrong',Date.now())).toBeNull();
  const consumed=await Promise.all([store.consumeGoogleFlow('state','browser',Date.now()),fresh.consumeGoogleFlow('state','browser',Date.now())]);expect(consumed.filter(Boolean)).toHaveLength(1);
  const [first,second]=await Promise.all([store.registerGoogle('pg-subject','pg_google_one','One'),fresh.registerGoogle('pg-subject','pg_google_two','Two')]);
  expect(first.id).toBe(second.id);expect((await fresh.googleUser('pg-subject'))?.id).toBe(first.id);
  const other=await store.register('pg_other_google','Other','hash','recovery');expect(await store.linkGoogle(other.id,'pg-subject')).toBe(false);expect(await store.googleSubject(other.id)).toBeNull();
  await store.complete(first.id,'google-record','one','manual','2026-12-03T00:00:00Z');
  expect(await fresh.linkGoogle(first.id,'another-subject')).toBe(false);expect((await store.progress(first.id,'google-record'))).toHaveLength(1);
  await fresh.deleteAccount(first.id);expect(await store.googleUser('pg-subject')).toBeNull();expect((await store.progress(first.id,'google-record'))).toHaveLength(0);
 });
 it('keeps posts private until approval, isolates owners and returns edits to pending',async()=>{
  const r=await write('posts',{target:'course:fa01',kind:'tip',locale:'en',visitedOn:'2026-11-20',text:'Test-only pending note for PostgreSQL storage.'});expect(r.statusCode,r.body).toBe(200);const post=CommunityPostSchema.parse(r.json().post);postId=post.id;
  expect(CommunityPostsSchema.parse((await app.inject('/api/community/posts?target=course:fa01')).json()).items).toEqual([]);expect((await store.posts('course:fa01',userId,1)).items).toHaveLength(1);
  const other=await store.register('other_pg','Other','hash','hash'),otherRaw='f'.repeat(64);await store.newSession(digest(otherRaw),other.id,Date.now());expect((await app.inject({url:'/api/community/posts/'+postId,method:'DELETE',headers:{origin,cookie:'db_member='+otherRaw,'x-csrf-token':digest('member-csrf:'+otherRaw)}})).statusCode).toBe(404);
  await store.moderate(postId,'published');expect((await store.posts('course:fa01','',1)).items).toHaveLength(1);await store.report(postId,other.id,'Test-only report','2026-11-30T00:00:00Z');expect((await store.queue()).reports).toHaveLength(1);await store.moderate(postId,'hidden');expect((await store.queue()).reports).toEqual([]);
  const updated=await write('posts/'+postId,{text:'Test-only corrected PostgreSQL note.',target:post.target,kind:post.kind,locale:post.locale,visitedOn:post.visitedOn},'PUT');expect(updated.statusCode).toBe(200);expect((await store.post(postId))?.status).toBe('pending');
 });
 it('uses a recovery code once under concurrent requests and revokes old sessions',async()=>{
  const recovered=await Promise.all([1,2].map(()=>write('auth/recover',{username:'postgres_owner',recoveryCode:recovery,password:'replacement-test-pg-password'})));expect(recovered.map(r=>r.statusCode).sort()).toEqual([200,401]);const success=recovered.find(r=>r.statusCode===200);if(!success)throw Error('No successful recovery');const result=MemberAuthSchema.parse(success.json());expect(MemberSessionSchema.parse((await app.inject({url:'/api/community/auth/session',headers:{cookie}})).json()).user).toBeNull();cookie=String(success.headers['set-cookie']).split(';')[0]??'';csrf=result.csrf??'';
 });
 it('cascades deletion and rejects expired sessions',async()=>{
  const r=await write('auth/account',{password:'replacement-test-pg-password'},'DELETE');expect(r.statusCode,r.body).toBe(200);expect(await store.userById(userId)).toBeNull();expect(await store.post(postId)).toBeNull();expect(await store.progress(userId,'test-version')).toEqual([]);
  const user=await store.register('expiry_'+randomUUID().slice(0,8),'Expiry','hash','hash');await store.newSession('expired',user.id,0);expect(await store.session('expired',7*86400000)).toBeNull();
 });
 it('keeps public guidance available if storage initialization fails and redacts connection errors',async()=>{
  const broken=Fastify(),bad:MemberSql={query:async()=>{throw Error('secret-connection-password');},transaction:async()=>{throw Error('secret-connection-password');}};registerCommunityRoutes(broken,config,loadQuest(),()=>true,createPostgresCommunityStore('unused',bad));try{expect((await broken.inject('/api/community/quest')).statusCode).toBe(200);const r=await broken.inject('/api/community/auth/session');expect(r.statusCode).toBe(503);expect(r.body).not.toContain('secret-connection');}finally{await broken.close();}
 });
});
