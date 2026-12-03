import {createHash,randomBytes} from 'node:crypto';
import {createRemoteJWKSet,jwtVerify,type JWTVerifyGetKey} from 'jose';
import {z} from 'zod';
import {LocaleSchema,type Locale} from '@trip-fit/domain';
import type {FastifyInstance,FastifyRequest,FastifyReply} from 'fastify';
import {GOOGLE_AUTH_ENDPOINTS,type GoogleAuthConfig} from '../config/google-auth.js';
import {digest,equal,token} from '../admin/security.js';
import type {CommunityRepository} from './store.js';

const PREFIX='/api/community/auth/google';
const Claims=z.object({sub:z.string().min(1).max(255),nonce:z.string(),name:z.string().optional(),azp:z.string().optional()});
const Query=z.strictObject({locale:LocaleSchema.default('en'),returnTo:z.string().max(90).default('')});
const readCookie=(r:FastifyRequest,name:string)=>(r.headers.cookie??'').split(';').map(s=>s.trim()).find(s=>s.startsWith(name+'='))?.slice(name.length+1)??'';
export const googleReturnPath=(returnTo:string,locale:Locale)=>{
 const path=returnTo==='lounge'?'/course-lounge':/^lounge:[a-f0-9-]{36}$/.test(returnTo)?'/course-lounge/'+returnTo.slice(7):returnTo==='day'?'/build-your-day':returnTo==='choryang'?'/quests/choryang':returnTo==='diary'?'/travel-diary':/^course:[a-z0-9-]{1,80}$/.test(returnTo)?'/courses/'+returnTo.slice(7):'/account';
 return path+'?locale='+locale;
};
export function createGoogleClient(config:GoogleAuthConfig,fetcher:typeof fetch=fetch,key:JWTVerifyGetKey=createRemoteJWKSet(new URL(GOOGLE_AUTH_ENDPOINTS.jwks),{timeoutDuration:10000})){
 return async(code:string,verifier:string,nonce:string)=>{
  const response=await fetcher(GOOGLE_AUTH_ENDPOINTS.token,{method:'POST',redirect:'error',signal:AbortSignal.timeout(10000),headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({grant_type:'authorization_code',code,client_id:config.clientId,client_secret:config.clientSecret,redirect_uri:config.callback,code_verifier:verifier})});
  if(!response.ok)throw Error('google-exchange-failed');
  const result=z.object({id_token:z.string().max(20000)}).parse(await response.json());
  const {payload}=await jwtVerify(result.id_token,key,{issuer:GOOGLE_AUTH_ENDPOINTS.issuers,audience:config.clientId,algorithms:['RS256'],requiredClaims:['sub','iat','exp','nonce'],maxTokenAge:'10m',clockTolerance:5});
  const claims=Claims.parse(payload);
  if(!equal(claims.nonce,nonce)||(claims.azp!==undefined&&claims.azp!==config.clientId)||(Array.isArray(payload.aud)&&payload.aud.length>1&&claims.azp!==config.clientId))throw Error('google-invalid-token');
  return {subject:claims.sub,nickname:(claims.name??'Busan traveler').replace(/[<>\r\n\p{Cc}]/gu,'').trim().slice(0,30)||'Busan traveler'};
 };
}
export type GoogleClient=ReturnType<typeof createGoogleClient>;
type Member=NonNullable<Awaited<ReturnType<CommunityRepository['userById']>>>;
export function registerGoogleAuth(app:FastifyInstance,config:GoogleAuthConfig,store:CommunityRepository|undefined,context:{
 authenticate:(r:FastifyRequest,reply:FastifyReply,write?:boolean)=>Promise<Member|null>;
 sessionToken:(r:FastifyRequest)=>string;clientIp:(r:FastifyRequest)=>string;
},client:GoogleClient=createGoogleClient(config)){
 const secure=config.origin.startsWith('https:'),flowName=secure?'__Host-db_google_flow':'db_google_flow';
 const flowCookie=(value:string)=>flowName+'='+value+'; Path='+(secure?'/':PREFIX)+'; HttpOnly; SameSite=Lax; Max-Age='+(value?'600':'0')+(secure?'; Secure':'');
 const memberCookie=(value:string)=>'db_member='+value+'; Path=/api/community; HttpOnly; SameSite=Strict; Max-Age='+(value?'604800':'0')+(config.origin.startsWith('https:')?'; Secure':'');
 const failure=(reply:FastifyReply,code:string,locale:Locale='en')=>reply.redirect(config.origin+'/account?'+new URLSearchParams({locale,oauth:code}));
 const available=(reply:FastifyReply)=>config.enabled&&store?true:(reply.code(503).send({error:'google-unavailable'}),false);
 app.get(PREFIX,async(r)=>{
  const raw=context.sessionToken(r),user=store&&raw?await store.session(digest(raw),Date.now()):null;
  return {enabled:config.enabled&&Boolean(store),loginUrl:config.enabled?config.origin+PREFIX+'/start':null,linked:user?Boolean(await store?.googleSubject(user.id)):false,passwordAvailable:user?user.password.startsWith('scrypt:'):false};
 });
 async function start(r:FastifyRequest,reply:FastifyReply,mode:'login'|'link'|'delete',user:Member|null){
  if(!available(reply)||!store)return;
  const q=Query.safeParse(r.query);if(!q.success)return reply.code(400).send({error:'invalid-query'});
  if(!await store.takeLimit('google:'+digest(context.clientIp(r)),20,900000,Date.now()))return reply.code(429).send({error:'try-later'});
  const state=token(),browser=token(),nonce=token(),verifier=token();
  await store.saveGoogleFlow(digest(state),digest(browser),{verifier,nonce,locale:q.data.locale,returnTo:q.data.returnTo,mode,memberId:user?.id??null,sessionHash:user?digest(context.sessionToken(r)):null},Date.now()+600000);
  reply.header('Set-Cookie',flowCookie(browser));
  const url=new URL(GOOGLE_AUTH_ENDPOINTS.authorize);url.search=new URLSearchParams({client_id:config.clientId,redirect_uri:config.callback,response_type:'code',scope:'openid profile',state,nonce,code_challenge:createHash('sha256').update(verifier).digest('base64url'),code_challenge_method:'S256',prompt:'select_account'}).toString();
  return mode==='login'?reply.redirect(url.href):{authorizationUrl:url.href};
 }
 app.get(PREFIX+'/start',async(r,reply)=>start(r,reply,'login',null));
 app.post(PREFIX+'/start',{bodyLimit:256},async(r,reply)=>{
  const user=await context.authenticate(r,reply,true);if(!user)return;
  if(r.headers.origin!==config.origin)return reply.code(400).send({error:'google-canonical-origin-required'});
  const body=z.strictObject({mode:z.enum(['link','delete'])}).safeParse(r.body);if(!body.success)return reply.code(400).send({error:'invalid-account-input'});
  if(body.data.mode==='delete'&&!await store?.googleSubject(user.id))return reply.code(409).send({error:'google-not-linked'});
  return start(r,reply,body.data.mode,user);
 });
 app.get(PREFIX+'/callback',async(r,reply)=>{
  if(!available(reply)||!store)return;
  reply.header('Set-Cookie',flowCookie(''));
  const q=z.object({state:z.string().regex(/^[a-f0-9]{64}$/),code:z.string().min(1).max(4096).optional(),error:z.string().max(100).optional()}).safeParse(r.query);
  const browser=readCookie(r,flowName);if(!q.success||!/^[a-f0-9]{64}$/.test(browser))return failure(reply,'state');
  let flow;try{flow=await store.consumeGoogleFlow(digest(q.data.state),digest(browser),Date.now());}catch{return failure(reply,'failed');}if(!flow)return failure(reply,'state');
  if(q.data.error||!q.data.code)return failure(reply,'cancelled',flow.locale);
  try{
   const identity=await client(q.data.code,flow.verifier,flow.nonce);
   let user:Member|null=null;
   if(flow.mode!=='login'){
    user=flow.sessionHash?await store.session(flow.sessionHash,Date.now()):null;
    const current=context.sessionToken(r);
    if(!user||user.id!==flow.memberId||(current&&digest(current)!==flow.sessionHash))return failure(reply,'session',flow.locale);
    if(flow.mode==='delete'){
     if(await store.googleSubject(user.id)!==identity.subject)return failure(reply,'different-account',flow.locale);
     await store.deleteAccount(user.id);reply.header('Set-Cookie',[flowCookie(''),memberCookie('')]);return failure(reply,'deleted',flow.locale);
    }
    if(!await store.linkGoogle(user.id,identity.subject))return failure(reply,'already-linked',flow.locale);
   }else{
    user=await store.googleUser(identity.subject);
    if(!user){
     // One transaction creates the identity and member, even with concurrent callbacks.
     user=await store.registerGoogle(identity.subject,'g_'+randomBytes(10).toString('hex'),identity.nickname);
    }
   }
   const previous=context.sessionToken(r);if(previous)await store.logout(digest(previous));
   if(flow.sessionHash)await store.logout(flow.sessionHash);
   const raw=token();if(!await store.newSession(digest(raw),user.id,Date.now(),user.password))return failure(reply,'session',flow.locale);
   reply.header('Set-Cookie',[flowCookie(''),memberCookie(raw)]);
   return reply.redirect(config.origin+googleReturnPath(flow.returnTo,flow.locale));
  }catch{return failure(reply,'failed',flow.locale);}
 });
}
