import Fastify from 'fastify';
import {describe,it,expect} from 'vitest';
import {createLocalJWKSet,exportJWK,generateKeyPair,SignJWT} from 'jose';
import {MemberAuthSchema,MemberSessionSchema,GoogleAuthStatusSchema} from '@trip-fit/domain';
import {loadCommunityConfig} from '../../apps/server/src/config/community.js';
import {loadGoogleAuthConfig} from '../../apps/server/src/config/google-auth.js';
import {createCommunityStore} from '../../apps/server/src/community/store.js';
import {registerCommunityRoutes} from '../../apps/server/src/community/routes.js';
import {loadQuest} from '../../apps/server/src/config/quest.js';
import {createGoogleClient,googleReturnPath,type GoogleClient} from '../../apps/server/src/community/google-auth.js';
import {digest} from '../../apps/server/src/admin/security.js';

const origin='http://localhost:5173',clientId='123456-test-client.apps.googleusercontent.com';
const community=loadCommunityConfig(false,{NODE_ENV:'development',COMMUNITY_ALLOWED_ORIGINS:origin});
const config=loadGoogleAuthConfig(community,{NODE_ENV:'development',GOOGLE_CLIENT_ID:clientId,GOOGLE_CLIENT_SECRET:'test-only-client-secret',GOOGLE_OAUTH_ORIGIN:origin});
const cookie=(value:unknown,name:string)=>String(Array.isArray(value)?value.find(v=>String(v).startsWith(name+'=')):value).split(';')[0]??'';
function boot(){
 const app=Fastify(),store=createCommunityStore(':memory:');
 const client:GoogleClient=async(code)=>{if(code==='bad')throw Error('provider-internal-secret');return {subject:code,nickname:'Google traveler'};};
 registerCommunityRoutes(app,community,loadQuest(),()=>true,store,undefined,undefined,{config,client});
 return {app,store};
}
describe('Google authorization code login',()=>{
 it('fails closed on missing credentials, unapproved origins, insecure production and tests',()=>{
  expect(config.enabled).toBe(true);
  for(const changes of [{GOOGLE_CLIENT_SECRET:''},{GOOGLE_OAUTH_ORIGIN:'https://evil.test'},{NODE_ENV:'production'},{NODE_ENV:'test'}])expect(loadGoogleAuthConfig(community,{NODE_ENV:'development',GOOGLE_CLIENT_ID:clientId,GOOGLE_CLIENT_SECRET:'test-only-client-secret',GOOGLE_OAUTH_ORIGIN:origin,...changes}).enabled).toBe(false);
  for(const unsafe of ['https://evil.test','//evil.test','course:../../evil'])expect(googleReturnPath(unsafe,'en')).toBe('/account?locale=en');
 });
 it('uses browser-bound one-use state and PKCE, rejects forgery, and returns to the selected course',async()=>{
  const {app,store}=boot();
  try{
   const start=await app.inject({url:'/api/community/auth/google/start?locale=ko&returnTo=course:fa01'});
   expect(start.statusCode).toBe(302);const url=new URL(String(start.headers.location)),flow=cookie(start.headers['set-cookie'],'db_google_flow');
   expect(url.origin).toBe('https://accounts.google.com');expect(url.searchParams.get('redirect_uri')).toBe(config.callback);expect(url.searchParams.get('scope')).toBe('openid profile');expect(url.searchParams.get('code_challenge_method')).toBe('S256');
   expect(String(start.headers['set-cookie'])).toContain('HttpOnly; SameSite=Lax');expect(start.body).not.toContain(config.clientSecret);expect(start.body).not.toContain('code_verifier');
   const callback='/api/community/auth/google/callback?'+new URLSearchParams({state:url.searchParams.get('state')??'',code:'subject-one'});
   expect(String((await app.inject({url:callback})).headers.location)).toContain('oauth=state');
   const success=await app.inject({url:callback,headers:{cookie:flow}});expect(success.headers.location).toBe(origin+'/courses/fa01?locale=ko');
   const memberCookie=cookie(success.headers['set-cookie'],'db_member'),session=MemberSessionSchema.parse((await app.inject({url:'/api/community/auth/session',headers:{cookie:memberCookie}})).json());
   expect(session.user?.nickname).toBe('Google traveler');expect(session.user?.passwordAvailable).toBe(false);expect(await store.googleSubject(session.user?.id??'')).toBe('subject-one');
   expect(String(success.headers['set-cookie'])).toContain('SameSite=Strict');expect(success.headers['cache-control']).toBe('no-store');
   expect(String((await app.inject({url:callback,headers:{cookie:flow}})).headers.location)).toContain('oauth=state');
   const again=await app.inject({url:'/api/community/auth/google/start'}),againUrl=new URL(String(again.headers.location));
   const repeat=await app.inject({url:'/api/community/auth/google/callback?'+new URLSearchParams({state:againUrl.searchParams.get('state')??'',code:'subject-one'}),headers:{cookie:cookie(again.headers['set-cookie'],'db_google_flow')}});
   const repeated=MemberSessionSchema.parse((await app.inject({url:'/api/community/auth/session',headers:{cookie:cookie(repeat.headers['set-cookie'],'db_member')}})).json());expect(repeated.user?.id).toBe(session.user?.id);
  }finally{await app.close();store.close();}
 });
 it('links only through authenticated CSRF-protected intent, preserves records, prevents stolen identities, and supports Google-only deletion',async()=>{
  const {app,store}=boot();
  try{
   const registered=await app.inject({url:'/api/community/auth/register',method:'POST',headers:{origin},payload:{username:'existing_user',nickname:'Existing',password:'test-only-password'}});
   const auth=MemberAuthSchema.parse(registered.json()),member=cookie(registered.headers['set-cookie'],'db_member'),userId=auth.user?.id??'';
   await store.complete(userId,'keep-record','one','location','2026-12-01T00:00:00Z');
   expect((await app.inject({url:'/api/community/auth/google/start',method:'POST',headers:{origin,cookie:member},payload:{mode:'link'}})).statusCode).toBe(403);
   const link=await app.inject({url:'/api/community/auth/google/start?locale=en',method:'POST',headers:{origin,cookie:member,'x-csrf-token':auth.csrf??''},payload:{mode:'link'}});
   const linkUrl=new URL(String(link.json().authorizationUrl));
   const result=await app.inject({url:'/api/community/auth/google/callback?'+new URLSearchParams({state:linkUrl.searchParams.get('state')??'',code:'linked-subject'}),headers:{cookie:cookie(link.headers['set-cookie'],'db_google_flow')}});
   expect(result.headers.location).toBe(origin+'/account?locale=en');expect(await store.googleSubject(userId)).toBe('linked-subject');
   expect((await store.progress(userId,'keep-record'))[0]?.method).toBe('location');
   expect(await store.session(digest(member.slice('db_member='.length)),Date.now())).toBeNull();
   const status=GoogleAuthStatusSchema.parse((await app.inject({url:'/api/community/auth/google',headers:{cookie:cookie(result.headers['set-cookie'],'db_member')}})).json());expect(status.linked).toBe(true);expect(status.passwordAvailable).toBe(true);
   const other=store.register('other_user','Other','hash','recovery');expect(store.linkGoogle(other.id,'linked-subject')).toBe(false);expect(store.googleSubject(other.id)).toBeNull();
   const fresh=await store.registerGoogle('fresh-subject','fresh_google','Fresh');const raw='f'.repeat(64);store.newSession(digest(raw),fresh.id,Date.now());
   const session=MemberSessionSchema.parse((await app.inject({url:'/api/community/auth/session',headers:{cookie:'db_member='+raw}})).json());
   const deletion=await app.inject({url:'/api/community/auth/google/start',method:'POST',headers:{origin,cookie:'db_member='+raw,'x-csrf-token':session.csrf??''},payload:{mode:'delete'}}),deletionUrl=new URL(String(deletion.json().authorizationUrl));
   const deleted=await app.inject({url:'/api/community/auth/google/callback?'+new URLSearchParams({state:deletionUrl.searchParams.get('state')??'',code:'fresh-subject'}),headers:{cookie:cookie(deletion.headers['set-cookie'],'db_google_flow')}});
   expect(String(deleted.headers.location)).toContain('oauth=deleted');expect(store.userById(fresh.id)).toBeNull();expect(store.googleUser('fresh-subject')).toBeNull();expect(store.userById(userId)).not.toBeNull();
  }finally{await app.close();store.close();}
 });
 it('handles cancellation, expiry, provider failures and logged-out linking without exposing codes or tokens',async()=>{
  const {app,store}=boot();
  try{
   for(const value of ['error=access_denied','code=bad']){
    const start=await app.inject({url:'/api/community/auth/google/start'}),url=new URL(String(start.headers.location));
    const r=await app.inject({url:'/api/community/auth/google/callback?state='+url.searchParams.get('state')+'&'+value,headers:{cookie:cookie(start.headers['set-cookie'],'db_google_flow')}});
    expect(r.statusCode).toBe(302);expect(String(r.headers.location)).toMatch(/oauth=(cancelled|failed)/);expect(r.body).not.toContain('provider-internal-secret');
   }
   store.saveGoogleFlow(digest('a'.repeat(64)),digest('b'.repeat(64)),{verifier:'c'.repeat(64),nonce:'d'.repeat(64),locale:'en',returnTo:'',mode:'login',memberId:null,sessionHash:null},Date.now()-1);
   expect(store.consumeGoogleFlow(digest('a'.repeat(64)),digest('b'.repeat(64)),Date.now())).toBeNull();
  }finally{await app.close();store.close();}
 });
 it('cryptographically verifies signatures, audience, issuer, expiry, nonce and authorized party before creating identities',async()=>{
  const pair=await generateKeyPair('RS256'),jwk=await exportJWK(pair.publicKey),key=createLocalJWKSet({keys:[{...jwk,kid:'test'}]});
  let encoded='';const calls:string[]=[];
  const fetcher:typeof fetch=async(input,init)=>{calls.push(String(input));const params=new URLSearchParams(String(init?.body));expect(params.get('code_verifier')).toBe('v'.repeat(64));expect(params.get('client_secret')).toBe(config.clientSecret);return new Response(JSON.stringify({id_token:encoded}));};
  const client=createGoogleClient(config,fetcher,key),nonce='n'.repeat(64);
  const sign=(claims:Record<string,unknown>={},issuer='https://accounts.google.com',audience=clientId,expires='5m')=>new SignJWT({sub:'verified-subject',nonce,name:'Traveler',...claims}).setProtectedHeader({alg:'RS256',kid:'test'}).setIssuer(issuer).setAudience(audience).setIssuedAt().setExpirationTime(expires).sign(pair.privateKey);
  encoded=await sign();expect((await client('code','v'.repeat(64),nonce)).subject).toBe('verified-subject');
  for(const token of [await sign({nonce:'wrong'}),await sign({azp:'other-client'}),await sign({},'https://evil.test'),await sign({},undefined,'other-client'),await sign({},undefined,undefined,'-1h')]){encoded=token;await expect(client('code','v'.repeat(64),nonce)).rejects.toThrow();}
  const otherPair=await generateKeyPair('RS256');encoded=await new SignJWT({sub:'forged',nonce}).setProtectedHeader({alg:'RS256',kid:'test'}).setIssuer('https://accounts.google.com').setAudience(clientId).setIssuedAt().setExpirationTime('5m').sign(otherPair.privateKey);await expect(client('code','v'.repeat(64),nonce)).rejects.toThrow();
  encoded='invalid.jwt.value';await expect(client('code','v'.repeat(64),nonce)).rejects.toThrow();expect(new Set(calls)).toEqual(new Set(['https://oauth2.googleapis.com/token']));
 });
});
