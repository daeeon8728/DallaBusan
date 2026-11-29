import { randomUUID } from 'node:crypto';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { CommunityPostInputSchema, CommunityTargetSchema, LocaleSchema, QuestCheckinSchema, QuestProgressSchema, ModerationQueueSchema, type Locale } from '@trip-fit/domain';
import { hashAdminPassword as hashPassword, verifyAdminPassword as verifyPassword, token, digest, equal, csrf as adminCsrf } from '../admin/security.js';
import type { AdminStore } from '../admin/store.js';
import type { AdminConfig } from '../config/admin.js';
import type { CommunityConfig } from '../config/community.js';
import { publicQuest, type QuestSource } from '../config/quest.js';
import type { CommunityStore } from './store.js';

const Username = z.string().trim().toLowerCase().regex(/^[a-z0-9_]{4,24}$/);
const Password = z.string().min(12).max(128);
const Nickname = z.string().trim().min(2).max(30).refine(s => !/[<>\r\n]/.test(s));
const LocaleQuery = z.strictObject({ locale: LocaleSchema.default('en') });
const Id = z.strictObject({ id: z.string().uuid() });
const sessionToken = (r: FastifyRequest) => (r.headers.cookie ?? '').split(';').map(v => v.trim()).find(v => /^db_member=[a-f0-9]{64}$/.test(v))?.slice(10) ?? '';
const memberCsrf = (raw: string) => digest('member-csrf:' + raw);
const publicUser = (u: { id: string; username: string; nickname: string }) => ({ id: u.id, username: u.username, nickname: u.nickname });
export function distanceMeters(a: {lat:number;lng:number}, b: {lat:number;lng:number}) {
  const rad = Math.PI / 180, dLat = (b.lat-a.lat)*rad, dLng = (b.lng-a.lng)*rad;
  const h = Math.sin(dLat/2)**2 + Math.cos(a.lat*rad)*Math.cos(b.lat*rad)*Math.sin(dLng/2)**2;
  return 6371000 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(Math.max(0,1-h)));
}
export function registerCommunityRoutes(app: FastifyInstance, config: CommunityConfig, quest: QuestSource, courseExists: (id:string)=>boolean, store?: CommunityStore, moderator?: { config: AdminConfig; store: AdminStore }, availability={quest:()=>true,food:()=>true}) {
  const error = (reply:FastifyReply, status:number, code:string) => reply.code(status).send({ error:code });
  const enabled = (reply:FastifyReply) => config.enabled && store ? true : (error(reply,503,'community-unavailable'),false);
  const origin = (r:FastifyRequest) => typeof r.headers.origin === 'string' && config.origins.includes(r.headers.origin) && (!r.headers['sec-fetch-site'] || r.headers['sec-fetch-site'] === 'same-origin');
  const cookie = (raw:string,r:FastifyRequest) => 'db_member='+raw+'; Path=/api/community; HttpOnly; SameSite=Strict; Max-Age='+(raw?'604800':'0')+(r.headers.origin?.startsWith('https:')?'; Secure':'');
  const authenticate = (r:FastifyRequest,reply:FastifyReply,write=false) => {
    if (!enabled(reply)) return null;
    const raw=sessionToken(r), user=raw?store?.session(digest(raw),Date.now()):null;
    if (!user) { error(reply,401,'login-required'); return null; }
    if (write && (!origin(r) || typeof r.headers['x-csrf-token']!=='string' || !equal(r.headers['x-csrf-token'],memberCsrf(raw)))) { error(reply,403,'invalid-origin-or-csrf'); return null; }
    return user;
  };
  const validTarget=(target:string) => target==='quest:choryang' || courseExists(target.slice(7));
  const progress=(userId:string,locale:Locale) => {
    const steps=(store?.progress(userId,quest.version)??[]).map(p=>({...p,story:quest.steps.find(s=>s.id===p.stepId)?.stories[locale]??''}));
    const complete=quest.steps.every(s=>steps.some(p=>p.stepId===s.id));
    return QuestProgressSchema.parse({steps,badge:complete?{name:quest.badgeName[locale],method:steps.every(s=>s.method==='location')?'location':'manual',earnedAt:steps.map(s=>s.completedAt).sort().at(-1)}:null});
  };
  app.addHook('onSend',async(r,reply)=>{if(r.url.startsWith('/api/community')||r.url.startsWith('/api/admin/community'))reply.header('Cache-Control','no-store').header('Referrer-Policy','no-referrer');});
  app.get('/api/community/quest',async(r,reply)=>{if(!availability.quest())return error(reply,404,'quest-unavailable');const query=LocaleQuery.safeParse(r.query);if(!query.success)return error(reply,400,'invalid-query');return{quest:publicQuest(quest,query.data.locale,availability.food())};});
  app.get('/api/community/auth/session',async(r)=>{const raw=sessionToken(r),user=config.enabled&&raw?store?.session(digest(raw),Date.now()):null;return{enabled:config.enabled&&Boolean(store),user:user?publicUser(user):null,csrf:user?memberCsrf(raw):null};});
  let authInFlight=0;
  for (const action of ['register','login','recover'] as const) {
    app.post('/api/community/auth/'+action,{bodyLimit:2048},async(r,reply)=>{
      if(!enabled(reply)||!store)return;
      if(!origin(r))return error(reply,403,'invalid-origin-or-csrf');
      if(authInFlight>=4||!store.takeLimit('auth:'+digest(r.ip),12,900000,Date.now()))return error(reply,429,'try-later');
      const body=(action==='register'?z.strictObject({username:Username,nickname:Nickname,password:Password}):action==='recover'?z.strictObject({username:Username,recoveryCode:z.string().regex(/^[a-f0-9]{64}$/),password:Password}):z.strictObject({username:Username,password:z.string().min(1).max(128)})).safeParse(r.body);
      if(!body.success)return error(reply,400,'invalid-account-input');
      authInFlight++;
      try {
        const existing=store.user(body.data.username);
        let user=existing,recoveryCode:string|undefined;
        if(action==='register') {
          if(existing)return error(reply,409,'username-unavailable');
          recoveryCode=token();
          const nickname='nickname' in body.data&&typeof body.data.nickname==='string'?body.data.nickname:'';
          const passwordHash=await hashPassword(body.data.password);
          // Recheck after async password hashing to handle concurrent registrations.
          if(store.user(body.data.username))return error(reply,409,'username-unavailable');
          user=store.register(body.data.username,nickname,passwordHash,digest(recoveryCode));
        } else if(action==='recover') {
          if(!existing||!('recoveryCode' in body.data)||typeof body.data.recoveryCode!=='string'||!equal(existing.recovery,digest(body.data.recoveryCode)))return error(reply,401,'invalid-credentials');
          recoveryCode=token();if(!store.changePassword(existing.id,await hashPassword(body.data.password),digest(recoveryCode),existing.recovery))return error(reply,401,'invalid-credentials');
        } else {
          const dummy='scrypt:'+ '0'.repeat(32)+':'+ '0'.repeat(128);
          const matches=await verifyPassword(body.data.password,existing?.password??dummy);
          if(!existing||!matches||store.userById(existing.id)?.password!==existing.password)return error(reply,401,'invalid-credentials');
        }
        if(!user)return error(reply,401,'invalid-credentials');
        const previous=sessionToken(r);if(previous)store.logout(digest(previous));
        const raw=token();store.newSession(digest(raw),user.id,Date.now());reply.header('Set-Cookie',cookie(raw,r));
        return {enabled:true,user:publicUser(user),csrf:memberCsrf(raw),...(recoveryCode?{recoveryCode}:{})};
      } finally { authInFlight--; }
    });
  }
  app.post('/api/community/auth/logout',async(r,reply)=>{const user=authenticate(r,reply,true);if(!user||!store)return;store.logout(digest(sessionToken(r)));reply.header('Set-Cookie',cookie('',r));return{ok:true};});
  app.delete('/api/community/auth/account',{bodyLimit:1024},async(r,reply)=>{const user=authenticate(r,reply,true);if(!user||!store)return;const body=z.strictObject({password:z.string().min(1).max(128)}).safeParse(r.body);if(!body.success)return error(reply,400,'invalid-account-input');if(!store.takeLimit('auth:'+digest(r.ip),12,900000,Date.now()))return error(reply,429,'try-later');if(!await verifyPassword(body.data.password,user.password))return error(reply,401,'invalid-credentials');store.deleteAccount(user.id);reply.header('Set-Cookie',cookie('',r));return{ok:true};});
  app.get('/api/community/quest/progress',async(r,reply)=>{const user=authenticate(r,reply);if(!user)return;const q=LocaleQuery.safeParse(r.query);if(!q.success)return error(reply,400,'invalid-query');return progress(user.id,q.data.locale);});
  app.post('/api/community/quest/checkin',{bodyLimit:2048},async(r,reply)=>{
    const user=authenticate(r,reply,true);if(!user||!store)return;
    if(!availability.quest())return error(reply,404,'quest-unavailable');
    const q=LocaleQuery.safeParse(r.query),body=QuestCheckinSchema.safeParse(r.body);if(!body.success||!q.success)return error(reply,400,'invalid-checkin');
    if(!store.takeLimit('checkin:'+user.id,60,60000,Date.now()))return error(reply,429,'try-later');
    const index=quest.steps.findIndex(s=>s.id===body.data.stepId),step=quest.steps[index];if(!step)return error(reply,404,'missing-step');
    const done=store.progress(user.id,quest.version);if(quest.steps.slice(0,index).some(s=>!done.some(p=>p.stepId===s.id)))return error(reply,409,'previous-step-required');
    if(!step.choices.some(c=>c.id===body.data.answer)||(step.answer!=='-1'&&body.data.answer!==step.answer))return error(reply,422,'try-answer-again');
    if(body.data.method==='location') {
      const p=body.data.position,now=Date.now();
      if(!p||p.accuracy>40||now-p.capturedAt>60000||p.capturedAt-now>10000||distanceMeters(p,step.coordinates)>40)return error(reply,422,'location-not-confirmed');
    }
    // Only completion method/time are persisted. Raw positions are never written or returned.
    store.complete(user.id,quest.version,step.id,body.data.method,new Date().toISOString());return progress(user.id,q.data.locale);
  });
  app.get('/api/community/posts',async(r,reply)=>{if(!enabled(reply)||!store)return;const q=z.strictObject({target:CommunityTargetSchema,page:z.coerce.number().int().min(1).max(10000).default(1)}).safeParse(r.query);if(!q.success)return error(reply,400,'invalid-query');if(!validTarget(q.data.target))return error(reply,404,'missing-course');const raw=sessionToken(r),user=raw?store.session(digest(raw),Date.now()):null;return store.posts(q.data.target,user?.id??'',q.data.page);});
  for(const method of ['POST','PUT'] as const)app.route({method,url:'/api/community/posts'+(method==='PUT'?'/:id':''),bodyLimit:8192,handler:async(r,reply)=>{
    const user=authenticate(r,reply,true);if(!user||!store)return;const body=CommunityPostInputSchema.safeParse(r.body),params=Id.safeParse(r.params);
    if(!body.success||(method==='PUT'&&!params.success))return error(reply,400,'invalid-post');
    if(!validTarget(body.data.target))return error(reply,404,'missing-course');
    const date=body.data.visitedOn,day=new Date(date+'T00:00:00Z');if(!Number.isFinite(day.getTime())||day.toISOString().slice(0,10)!==date||date>new Date().toLocaleDateString('en-CA',{timeZone:'Asia/Seoul'})||date<'2000-01-01')return error(reply,400,'invalid-visit-date');
    let id:string=randomUUID(),createdAt=new Date().toISOString();
    if(method==='PUT'&&params.success){const old=store.post(params.data.id);if(!old||old.authorId!==user.id)return error(reply,404,'missing-post');if(old.target!==body.data.target)return error(reply,400,'target-cannot-change');id=old.id;createdAt=old.createdAt;}
    if(!store.takeLimit('post:'+user.id,10,600000,Date.now()))return error(reply,429,'try-later');
    store.savePost({...body.data,id,authorId:user.id,createdAt,updatedAt:new Date().toISOString()});return{post:store.post(id)};
  }});
  app.delete('/api/community/posts/:id',async(r,reply)=>{const user=authenticate(r,reply,true);if(!user||!store)return;const params=Id.safeParse(r.params);if(!params.success)return error(reply,400,'invalid-post');const post=store.post(params.data.id);if(!post||post.authorId!==user.id)return error(reply,404,'missing-post');store.deletePost(post.id);return{ok:true};});
  app.post('/api/community/posts/:id/report',{bodyLimit:2048},async(r,reply)=>{const user=authenticate(r,reply,true);if(!user||!store)return;const params=Id.safeParse(r.params),body=z.strictObject({reason:z.string().trim().min(5).max(300)}).safeParse(r.body);if(!params.success||!body.success)return error(reply,400,'invalid-report');const post=store.post(params.data.id);if(!post||post.status!=='published')return error(reply,404,'missing-post');if(!store.takeLimit('report:'+user.id,10,3600000,Date.now()))return error(reply,429,'try-later');store.report(post.id,user.id,body.data.reason,new Date().toISOString());return{ok:true};});
  const moderate=(r:FastifyRequest,reply:FastifyReply,write=false)=>{
    if(!enabled(reply))return false;
    if(!moderator?.config.enabled)return error(reply,503,'moderation-unavailable'),false;
    const raw=(r.headers.cookie??'').split(';').map(s=>s.trim()).find(s=>/^tf_admin=[a-f0-9]{64}$/.test(s))?.slice(9)??'';
    if(!raw||!moderator.store.session(digest(raw),Date.now()))return error(reply,401,'login-required'),false;
    if(write&&(typeof r.headers.origin!=='string'||!moderator.config.origins.includes(r.headers.origin)||(r.headers['sec-fetch-site']&&r.headers['sec-fetch-site']!=='same-origin')||typeof r.headers['x-csrf-token']!=='string'||!equal(r.headers['x-csrf-token'],adminCsrf(moderator.config.secret,raw))))return error(reply,403,'invalid-origin-or-csrf'),false;
    return true;
  };
  app.get('/api/admin/community',async(r,reply)=>{if(!moderate(r,reply)||!store)return;return ModerationQueueSchema.parse(store.queue());});
  app.post('/api/admin/community/:id',{bodyLimit:1024},async(r,reply)=>{if(!moderate(r,reply,true)||!store)return;const params=Id.safeParse(r.params),body=z.strictObject({status:z.enum(['published','hidden'])}).safeParse(r.body);if(!params.success||!body.success)return error(reply,400,'invalid-post');if(!store.post(params.data.id))return error(reply,404,'missing-post');store.moderate(params.data.id,body.data.status);return{ok:true};});
}
