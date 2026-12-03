import { randomUUID } from 'node:crypto';
import {isIP} from 'node:net';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { BuilderRefsSchema, type BuilderRef, CompletedCoursesSchema, CommunityPostInputSchema, CommunityTargetSchema, LocaleSchema, QuestCheckinSchema, QuestProgressSchema, ModerationQueueSchema, type Locale } from '@trip-fit/domain';
import {defineCourseQuest,publicCourseQuest,courseQuestStorageVersion,type QuestCourse} from './course-quests.js';
import { hashAdminPassword as hashPassword, verifyAdminPassword as verifyPassword, token, digest, equal, csrf as adminCsrf } from '../admin/security.js';
import type { AdminStore } from '../admin/store.js';
import type { AdminConfig } from '../config/admin.js';
import type { CommunityConfig } from '../config/community.js';
import { publicQuest, type QuestSource } from '../config/quest.js';
import type { CommunityRepository } from './store.js';
import {registerGoogleAuth,type GoogleClient} from './google-auth.js';
import type {GoogleAuthConfig} from '../config/google-auth.js';
import {registerLoungeRoutes} from './lounge-routes.js';
import type {BuilderCatalog} from '@trip-fit/domain';
const Username = z.string().trim().toLowerCase().regex(/^[a-z0-9_]{4,24}$/);
const Password = z.string().min(8).max(128);
const Nickname = z.string().trim().min(2).max(30).refine(s => !/[<>\r\n]/.test(s));
const LocaleQuery = z.strictObject({ locale: LocaleSchema.default('en') });
const Id = z.strictObject({ id: z.string().uuid() });
const sessionToken = (r: FastifyRequest) => (r.headers.cookie ?? '').split(';').map(v => v.trim()).find(v => /^db_member=[a-f0-9]{64}$/.test(v))?.slice(10) ?? '';
const memberCsrf = (raw: string) => digest('member-csrf:' + raw);
const publicUser = (u: {
    id: string;
    username: string;
    nickname: string;
},demo=false) => ({ id: u.id, username: u.username, nickname: u.nickname,...demo?{demo:true as const}:{} });
export function distanceMeters(a: {
    lat: number;
    lng: number;
}, b: {
    lat: number;
    lng: number;
}) {
    const rad = Math.PI / 180, dLat = (b.lat - a.lat) * rad, dLng = (b.lng - a.lng) * rad;
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
    return 6371000 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(Math.max(0, 1 - h)));
}
export function registerCommunityRoutes(app: FastifyInstance, config: CommunityConfig, quest: QuestSource, courseExists: (id: string) => boolean, store?: CommunityRepository, moderator?: {
    config: AdminConfig;
    store: AdminStore;
}, availability: {quest:()=>boolean;food:()=>boolean;place?:(ref:BuilderRef)=>{lat:number;lng:number}|null;courses?:(locale:Locale)=>QuestCourse[];builder?:(locale:Locale)=>BuilderCatalog} = { quest: () => true, food: () => true },google?:{config:GoogleAuthConfig;client?:GoogleClient}) {
    const userPublic=async(user:{id:string;username:string;nickname:string;password:string})=>({...publicUser(user,Boolean((await store?.progress(user.id,'journal-demo-v1'))?.length)),passwordAvailable:user.password.startsWith('scrypt:')});
    const visitKey=(ref:BuilderRef,point:{lat:number;lng:number})=>digest(ref.kind+':'+ref.id+':'+point.lat+','+point.lng);
    const courseQuests=(locale:Locale,id?:string)=>(availability.courses?.(locale)??[]).filter(course=>!id||course.id===id).flatMap(course=>{const defined=defineCourseQuest(course,ref=>availability.place?.(ref)??null);return defined?[defined]:[];});
    const error = (reply: FastifyReply, status: number, code: string) => reply.code(status).send({ error: code });
    const enabled = (reply: FastifyReply) => config.enabled && store ? true : (error(reply, 503, 'community-unavailable'), false);
    const origin = (r: FastifyRequest) => typeof r.headers.origin === 'string' && config.origins.includes(r.headers.origin) && (!r.headers['sec-fetch-site'] || r.headers['sec-fetch-site'] === 'same-origin');
    const cookie = (raw: string, r: FastifyRequest) => 'db_member=' + raw + '; Path=/api/community; HttpOnly; SameSite=Strict; Max-Age=' + (raw ? '604800' : '0') + (r.headers.origin?.startsWith('https:') ? '; Secure' : '');
    const clientIp=(r:FastifyRequest)=>{const value=r.headers['x-vercel-forwarded-for'];const ip=typeof value==='string'?value.split(',')[0]?.trim():undefined;return config.vercel&&ip&&isIP(ip)?ip:r.ip;};
    const authenticate = async (r: FastifyRequest, reply: FastifyReply, write = false) => {
        if (!enabled(reply))
            return null;
        const raw = sessionToken(r), user = raw ? await store?.session(digest(raw), Date.now()) : null;
        if (!user) {
            error(reply, 401, 'login-required');
            return null;
        }
        if (write && (!origin(r) || typeof r.headers['x-csrf-token'] !== 'string' || !equal(r.headers['x-csrf-token'], memberCsrf(raw)))) {
            error(reply, 403, 'invalid-origin-or-csrf');
            return null;
        }
        return user;
    };
    const validTarget = (target: string) => target === 'quest:choryang' || courseExists(target.slice(7));
    const progress = async (userId: string, locale: Locale) => {
        const steps = (await store?.progress(userId, quest.version) ?? []).map(p => ({ ...p, story: quest.steps.find(s => s.id === p.stepId)?.stories[locale] ?? '' }));
        const complete = quest.steps.every(s => steps.some(p => p.stepId === s.id));
        return QuestProgressSchema.parse({ steps, badge: complete ? { name: quest.badgeName[locale], method: steps.every(s => s.method === 'location') ? 'location' : 'manual', earnedAt: steps.map(s => s.completedAt).sort().at(-1) } : null });
    };
    app.addHook('preHandler',async(r,reply)=>{
        const path=r.url.split('?')[0]??'';
        if(config.enabled&&store&&(path.startsWith('/api/community/')&&path!=='/api/community/quest'||path.startsWith('/api/admin/community'))){
            try{await store.ready();}catch{return error(reply,503,'community-unavailable');}
        }
    });
    app.addHook('onSend', async (r, reply) => { if (r.url.startsWith('/api/community') || r.url.startsWith('/api/admin/community'))
        reply.header('Cache-Control', 'no-store').header('Referrer-Policy', 'no-referrer'); });
    if(google)registerGoogleAuth(app,google.config,store,{authenticate,sessionToken,clientIp},google.client);
    app.get('/api/community/quest', async (r, reply) => { if (!availability.quest())
        return error(reply, 404, 'quest-unavailable'); const query = LocaleQuery.safeParse(r.query); if (!query.success)
        return error(reply, 400, 'invalid-query'); return { quest: publicQuest(quest, query.data.locale, availability.food()) }; });
    const journeyQuery=z.strictObject({places:z.string().max(2000)});
    function journeyPlaces(input:unknown){
        const query=journeyQuery.safeParse(input);
        if(!query.success)return null;
        const refs=BuilderRefsSchema.safeParse(query.data.places.split(',').map(value=>{
            const [kind,id]=value.split(':');return {kind,id};
        }));
        if(!refs.success||!refs.data.length)return null;
        const places=refs.data.map(ref=>{
            const point=availability.place?.(ref);
            return point?{id:ref.kind+':'+ref.id,point,key:visitKey(ref,point)}:null;
        });
        return places.every(p=>p!==null)?places:null;
    }
    const visitVersion='my-places-v1';
    // Explicit opt-in manual demonstration journal, scoped to the signed-in member.
    // This grants no administrator role and never writes location-verified records.
    app.post('/api/community/journal/demo',{bodyLimit:256},async(r,reply)=>{
        const user=await authenticate(r,reply,true);if(!user||!store)return;
        if(!z.strictObject({confirmation:z.literal('manual-demo-records')}).safeParse(r.body).success)return error(reply,400,'invalid-demo-confirmation');
        if(!await store.takeLimit('demo:'+user.id,2,60000,Date.now()))return error(reply,429,'try-later');
        const now=new Date().toISOString(),records=new Map<string,{version:string;stepId:string;completedAt:string}>();
        for(const course of availability.courses?.('en')??[])for(const step of course.steps){
            if(step.kind==='note'||!step.id)continue;
            const ref={kind:step.kind,id:step.id},point=availability.place?.(ref);if(!point)continue;
            const key=visitKey(ref,point);records.set(key,{version:visitVersion,stepId:key,completedAt:now});
        }
        const quests=courseQuests('en'),placeCount=records.size;
        for(const course of quests)for(const step of course.steps){const version=courseQuestStorageVersion(course);records.set(version+':'+step.id,{version,stepId:step.id,completedAt:now});}
        await store.provisionDemo(user.username,user.nickname,user.password,user.recovery,[...records.values(),
            ...quest.steps.map(s=>({version:quest.version,stepId:s.id,completedAt:now})),
            {version:'journal-demo-v1',stepId:'manual-demo-records',completedAt:now},
        ]);
        return {ok:true,demo:true,questSteps:quest.steps.length,places:placeCount,courseQuests:quests.length};
    });
    app.get('/api/community/courses',async(r,reply)=>{
        const user=await authenticate(r,reply);if(!user||!store)return;
        const query=LocaleQuery.safeParse(r.query);if(!query.success)return error(reply,400,'invalid-query');
        const quests=courseQuests(query.data.locale),records=await store.progressFor(user.id,quests.map(courseQuestStorageVersion));
        const items=quests.flatMap(course=>{
            const progress=publicCourseQuest(course,records.filter(row=>row.version===courseQuestStorageVersion(course)));
            return progress.badge?[{id:course.courseId,title:course.title,completedAt:progress.badge.earnedAt,method:progress.badge.method}]:[];
        });
        return CompletedCoursesSchema.parse({items,total:items.length});
    });
    app.get('/api/community/courses/:id/quest',async(r,reply)=>{
        const id=z.strictObject({id:z.string().max(80)}).safeParse(r.params),query=LocaleQuery.safeParse(r.query);
        if(!id.success||!query.success)return error(reply,400,'invalid-query');
        const course=courseQuests(query.data.locale,id.data.id)[0];if(!course)return error(reply,404,'course-quest-unavailable');
        const raw=sessionToken(r),user=config.enabled&&raw?await store?.session(digest(raw),Date.now()):null;
        return publicCourseQuest(course,user?await store?.progress(user.id,courseQuestStorageVersion(course))??[]:[]);
    });
    app.post('/api/community/courses/:id/quest',{bodyLimit:2048},async(r,reply)=>{
        const user=await authenticate(r,reply,true);if(!user||!store)return;
        const id=z.strictObject({id:z.string().max(80)}).safeParse(r.params),query=LocaleQuery.safeParse(r.query);
        const body=z.strictObject({version:z.string().regex(/^[a-f0-9]{64}$/),stepId:z.string().max(100),observed:z.literal(true),method:z.enum(['manual','location']),position:QuestCheckinSchema.shape.position}).safeParse(r.body);
        if(!id.success||!query.success||!body.success)return error(reply,400,'invalid-checkin');
        const course=courseQuests(query.data.locale,id.data.id)[0];if(!course)return error(reply,404,'course-quest-unavailable');
        if(course.version!==body.data.version)return error(reply,409,'course-quest-changed');
        const index=course.steps.findIndex(step=>step.id===body.data.stepId),step=course.steps[index];if(!step)return error(reply,404,'missing-step');
        if(!await store.takeLimit('course-quest:'+user.id,60,60000,Date.now()))return error(reply,429,'try-later');
        const version=courseQuestStorageVersion(course),done=await store.progress(user.id,version);
        if(course.steps.slice(0,index).some(previous=>!done.some(row=>row.stepId===previous.id)))return error(reply,409,'previous-step-required');
        if(body.data.method==='location'){
            const point=body.data.position,now=Date.now();
            if(!point||point.accuracy>40||now-point.capturedAt>60000||point.capturedAt-now>10000||distanceMeters(point,step.point)>40)return error(reply,422,'location-not-confirmed');
        }
        await store.complete(user.id,version,step.id,body.data.method,new Date().toISOString());
        return publicCourseQuest(course,await store.progress(user.id,version));
    });
    app.get('/api/community/journey',async(r,reply)=>{
        const user=await authenticate(r,reply);if(!user||!store)return;
        const places=journeyPlaces(r.query);if(!places)return error(reply,400,'invalid-journey');
        const records=await store.progress(user.id,visitVersion);
        return {steps:places.flatMap(p=>{
            const done=records.find(row=>row.stepId===p.key);
            return done?[{id:p.id,method:done.method,completedAt:done.completedAt}]:[];
        })};
    });
    app.post('/api/community/journey', {bodyLimit:2048},async(r,reply)=>{
        const user=await authenticate(r,reply,true);if(!user||!store)return;
        const places=journeyPlaces(r.query);
        const body=z.strictObject({id:z.string().max(100),method:z.enum(['location','manual']),position:QuestCheckinSchema.shape.position}).safeParse(r.body);
        if(!places||!body.success)return error(reply,400,'invalid-journey');
        const place=places.find(p=>p.id===body.data.id);if(!place)return error(reply,404,'missing-step');
        if(!await store.takeLimit('journey:'+user.id,30,60000,Date.now()))return error(reply,429,'try-later');
        if(body.data.method==='location'){
            const p=body.data.position,now=Date.now();
            if(!p||p.accuracy>40||now-p.capturedAt>60000||p.capturedAt-now>10000||distanceMeters(p,place.point)>40)return error(reply,422,'location-not-confirmed');
        }
        await store.complete(user.id,visitVersion,place.key,body.data.method,new Date().toISOString());
        return {ok:true};
    });
    app.get('/api/community/auth/session', async (r) => { const raw = sessionToken(r), user = config.enabled && raw ? await store?.session(digest(raw), Date.now()) : null; return { enabled: config.enabled && Boolean(store), user: user ? await userPublic(user) : null, csrf: user ? memberCsrf(raw) : null }; });
    let authInFlight = 0;
    for (const action of ['register', 'login', 'recover'] as const) {
        app.post('/api/community/auth/' + action, { bodyLimit: 2048 }, async (r, reply) => {
            if (!enabled(reply) || !store)
                return;
            if (!origin(r))
                return error(reply, 403, 'invalid-origin-or-csrf');
            if (authInFlight >= 4 || !await store.takeLimit('auth-ip:' + digest(clientIp(r)), 60, 900000, Date.now()))
                return error(reply, 429, 'try-later');
            const body = (action === 'register' ? z.strictObject({ username: Username, nickname: Nickname, password: Password }) : action === 'recover' ? z.strictObject({ username: Username, recoveryCode: z.string().regex(/^[a-f0-9]{64}$/), password: Password }) : z.strictObject({ username: Username, password: z.string().min(1).max(128) })).safeParse(r.body);
            if (!body.success)
                return error(reply, 400, 'invalid-account-input');
            if(!await store.takeLimit('auth-account:'+digest(clientIp(r)+':'+body.data.username),8,900000,Date.now()))return error(reply,429,'try-later');
            if(authInFlight>=4)return error(reply,429,'try-later');
            authInFlight++;
            try {
                const existing = await store.user(body.data.username);
                let user = existing, recoveryCode: string | undefined;
                if (action === 'register') {
                    if (existing)
                        return error(reply, 409, 'username-unavailable');
                    recoveryCode = token();
                    const nickname = 'nickname' in body.data && typeof body.data.nickname === 'string' ? body.data.nickname : '';
                    const passwordHash = await hashPassword(body.data.password);
                    // Recheck after async password hashing to handle concurrent registrations.
                    if (await store.user(body.data.username))
                        return error(reply, 409, 'username-unavailable');
                    user = await store.register(body.data.username, nickname, passwordHash, digest(recoveryCode));
                }
                else if (action === 'recover') {
                    if (!existing || !('recoveryCode' in body.data) || typeof body.data.recoveryCode !== 'string' || !equal(existing.recovery, digest(body.data.recoveryCode)))
                        return error(reply, 401, 'invalid-credentials');
                    recoveryCode = token();
                    if (!await store.changePassword(existing.id, await hashPassword(body.data.password), digest(recoveryCode), existing.recovery))
                        return error(reply, 401, 'invalid-credentials');
                    user=await store.userById(existing.id);
                }
                else {
                    const dummy = 'scrypt:' + '0'.repeat(32) + ':' + '0'.repeat(128);
                    const matches = await verifyPassword(body.data.password, existing?.password ?? dummy);
                    if (!existing || !matches || (await store.userById(existing.id))?.password !== existing.password)
                        return error(reply, 401, 'invalid-credentials');
                }
                if (!user)
                    return error(reply, 401, 'invalid-credentials');
                const previous = sessionToken(r);
                if (previous)
                    await store.logout(digest(previous));
                const raw = token();
                if(!await store.newSession(digest(raw), user.id, Date.now(),user.password))return error(reply,401,'invalid-credentials');
                reply.header('Set-Cookie', cookie(raw, r));
                return { enabled: true, user: await userPublic(user), csrf: memberCsrf(raw), ...(recoveryCode ? { recoveryCode } : {}) };
            }
            catch(e){return error(reply,e instanceof Error&&e.message==='username-unavailable'?409:503,e instanceof Error&&e.message==='username-unavailable'?'username-unavailable':'community-unavailable');}
            finally {
                authInFlight--;
            }
        });
    }
    app.post('/api/community/auth/logout', async (r, reply) => { const user = await authenticate(r, reply, true); if (!user || !store)
        return; await store.logout(digest(sessionToken(r))); reply.header('Set-Cookie', cookie('', r)); return { ok: true }; });
    app.delete('/api/community/auth/account', { bodyLimit: 1024 }, async (r, reply) => { const user = await authenticate(r, reply, true); if (!user || !store)
        return; const body = z.strictObject({ password: z.string().min(1).max(128) }).safeParse(r.body); if (!body.success)
        return error(reply, 400, 'invalid-account-input'); if (!await store.takeLimit('auth:' + digest(clientIp(r)), 12, 900000, Date.now()))
        return error(reply, 429, 'try-later'); if (!await verifyPassword(body.data.password, user.password))
        return error(reply, 401, 'invalid-credentials'); await store.deleteAccount(user.id); reply.header('Set-Cookie', cookie('', r)); return { ok: true }; });
    app.get('/api/community/quest/progress', async (r, reply) => { const user = await authenticate(r, reply); if (!user)
        return; const q = LocaleQuery.safeParse(r.query); if (!q.success)
        return error(reply, 400, 'invalid-query'); return progress(user.id, q.data.locale); });
    app.post('/api/community/quest/checkin', { bodyLimit: 2048 }, async (r, reply) => {
        const user = await authenticate(r, reply, true);
        if (!user || !store)
            return;
        if (!availability.quest())
            return error(reply, 404, 'quest-unavailable');
        const q = LocaleQuery.safeParse(r.query), body = QuestCheckinSchema.safeParse(r.body);
        if (!body.success || !q.success)
            return error(reply, 400, 'invalid-checkin');
        if (!await store.takeLimit('checkin:' + user.id, 60, 60000, Date.now()))
            return error(reply, 429, 'try-later');
        const index = quest.steps.findIndex(s => s.id === body.data.stepId), step = quest.steps[index];
        if (!step)
            return error(reply, 404, 'missing-step');
        const done = await store.progress(user.id, quest.version);
        if (quest.steps.slice(0, index).some(s => !done.some(p => p.stepId === s.id)))
            return error(reply, 409, 'previous-step-required');
        if (!step.choices.some(c => c.id === body.data.answer) || (step.answer !== '-1' && body.data.answer !== step.answer))
            return error(reply, 422, 'try-answer-again');
        if (body.data.method === 'location') {
            const p = body.data.position, now = Date.now();
            if (!p || p.accuracy > 40 || now - p.capturedAt > 60000 || p.capturedAt - now > 10000 || distanceMeters(p, step.coordinates) > 40)
                return error(reply, 422, 'location-not-confirmed');
        }
        // Only completion method/time are persisted. Raw positions are never written or returned.
        await store.complete(user.id, quest.version, step.id, body.data.method, new Date().toISOString());
        return progress(user.id, q.data.locale);
    });
    app.get('/api/community/posts', async (r, reply) => { if (!enabled(reply) || !store)
        return; const q = z.strictObject({ target: CommunityTargetSchema, page: z.coerce.number().int().min(1).max(10000).default(1) }).safeParse(r.query); if (!q.success)
        return error(reply, 400, 'invalid-query'); if (!validTarget(q.data.target))
        return error(reply, 404, 'missing-course'); const raw = sessionToken(r), user = raw ? await store.session(digest(raw), Date.now()) : null; return await store.posts(q.data.target, user?.id ?? '', q.data.page); });
    for (const method of ['POST', 'PUT'] as const)
        app.route({ method, url: '/api/community/posts' + (method === 'PUT' ? '/:id' : ''), bodyLimit: 8192, handler: async (r, reply) => {
                const user = await authenticate(r, reply, true);
                if (!user || !store)
                    return;
                const body = CommunityPostInputSchema.safeParse(r.body), params = Id.safeParse(r.params);
                if (!body.success || (method === 'PUT' && !params.success))
                    return error(reply, 400, 'invalid-post');
                if (!validTarget(body.data.target))
                    return error(reply, 404, 'missing-course');
                const date = body.data.visitedOn, day = new Date(date + 'T00:00:00Z');
                if (!Number.isFinite(day.getTime()) || day.toISOString().slice(0, 10) !== date || date > new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Seoul' }) || date < '2000-01-01')
                    return error(reply, 400, 'invalid-visit-date');
                let id: string = randomUUID(), createdAt = new Date().toISOString();
                if (method === 'PUT' && params.success) {
                    const old = await store.post(params.data.id);
                    if (!old || old.authorId !== user.id)
                        return error(reply, 404, 'missing-post');
                    if (old.target !== body.data.target)
                        return error(reply, 400, 'target-cannot-change');
                    id = old.id;
                    createdAt = old.createdAt;
                }
                if (!await store.takeLimit('post:' + user.id, 10, 600000, Date.now()))
                    return error(reply, 429, 'try-later');
                await store.savePost({ ...body.data, id, authorId: user.id, createdAt, updatedAt: new Date().toISOString() });
                return { post: await store.post(id) };
            } });
    app.delete('/api/community/posts/:id', async (r, reply) => { const user = await authenticate(r, reply, true); if (!user || !store)
        return; const params = Id.safeParse(r.params); if (!params.success)
        return error(reply, 400, 'invalid-post'); const post = await store.post(params.data.id); if (!post || post.authorId !== user.id)
        return error(reply, 404, 'missing-post'); await store.deletePost(post.id); return { ok: true }; });
    app.post('/api/community/posts/:id/report', { bodyLimit: 2048 }, async (r, reply) => { const user = await authenticate(r, reply, true); if (!user || !store)
        return; const params = Id.safeParse(r.params), body = z.strictObject({ reason: z.string().trim().min(5).max(300) }).safeParse(r.body); if (!params.success || !body.success)
        return error(reply, 400, 'invalid-report'); const post = await store.post(params.data.id); if (!post || post.status !== 'published')
        return error(reply, 404, 'missing-post'); if (!await store.takeLimit('report:' + user.id, 10, 3600000, Date.now()))
        return error(reply, 429, 'try-later'); await store.report(post.id, user.id, body.data.reason, new Date().toISOString()); return { ok: true }; });
    const moderate = (r: FastifyRequest, reply: FastifyReply, write = false) => {
        if (!enabled(reply))
            return false;
        if (!moderator?.config.enabled)
            return error(reply, 503, 'moderation-unavailable'), false;
        const raw = (r.headers.cookie ?? '').split(';').map(s => s.trim()).find(s => /^tf_admin=[a-f0-9]{64}$/.test(s))?.slice(9) ?? '';
        if (!raw || !moderator.store.session(digest(raw), Date.now()))
            return error(reply, 401, 'login-required'), false;
        if (write && (typeof r.headers.origin !== 'string' || !moderator.config.origins.includes(r.headers.origin) || (r.headers['sec-fetch-site'] && r.headers['sec-fetch-site'] !== 'same-origin') || typeof r.headers['x-csrf-token'] !== 'string' || !equal(r.headers['x-csrf-token'], adminCsrf(moderator.config.secret, raw))))
            return error(reply, 403, 'invalid-origin-or-csrf'), false;
        return true;
    };
    registerLoungeRoutes(app,store,{enabled,authenticate,sessionToken,moderate,catalog:availability.builder});
    app.get('/api/admin/community', async (r, reply) => { if (!moderate(r, reply) || !store)
        return; return ModerationQueueSchema.parse(await store.queue()); });
    app.post('/api/admin/community/:id', { bodyLimit: 1024 }, async (r, reply) => { if (!moderate(r, reply, true) || !store)
        return; const params = Id.safeParse(r.params), body = z.strictObject({ status: z.enum(['published', 'hidden']) }).safeParse(r.body); if (!params.success || !body.success)
        return error(reply, 400, 'invalid-post'); if (!await store.post(params.data.id))
        return error(reply, 404, 'missing-post'); await store.moderate(params.data.id, body.data.status); return { ok: true }; });
}
