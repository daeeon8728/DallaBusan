import {z} from 'zod';
import {LoungeInputSchema,LoungeCommentInputSchema,LoungeListSchema,LoungeDetailSchema,LoungeCommentsSchema,LoungeModerationSchema,loungeWeek,builderPlaceKey,LocaleSchema,type BuilderCatalog,type Locale} from '@trip-fit/domain';
import type {FastifyInstance,FastifyRequest,FastifyReply} from 'fastify';
import {digest} from '../admin/security.js';
import type {CommunityRepository} from './store.js';
const Id=z.strictObject({id:z.string().uuid()});
const Query=z.strictObject({locale:LocaleSchema.default('en'),page:z.coerce.number().int().min(1).max(1000).default(1),sort:z.enum(['new','popular']).default('new'),mine:z.enum(['true','false']).default('false')});
type Row=NonNullable<Awaited<ReturnType<CommunityRepository['loungeGet']>>>;
export function registerLoungeRoutes(app:FastifyInstance,store:CommunityRepository|undefined,context:{
 enabled:(reply:FastifyReply)=>boolean;authenticate:(r:FastifyRequest,reply:FastifyReply,write?:boolean)=>Promise<{id:string}|null>;
 sessionToken:(r:FastifyRequest)=>string;moderate:(r:FastifyRequest,reply:FastifyReply,write?:boolean)=>boolean;
 catalog:((locale:Locale)=>BuilderCatalog)|undefined;
}){
 const fail=(reply:FastifyReply,status:number,error:string)=>reply.code(status).send({error});
 async function viewer(r:FastifyRequest){const raw=context.sessionToken(r);return raw?(await store?.session(digest(raw),Date.now()))?.id??'':'';}
 function present(row:Row,userId:string,locale:Locale){
  const places=new Map(context.catalog?.(locale).places.map(p=>[builderPlaceKey(p),p])??[]),current=row.refs.map(ref=>places.get(builderPlaceKey(ref))),available=current.every(p=>p!==undefined);
  return {id:row.id,title:row.title,text:row.text,locale:row.locale,refs:row.refs,nickname:row.nickname,own:row.authorId===userId,status:row.status,createdAt:row.createdAt,likes:row.likes,liked:row.liked>0,commentCount:row.commentCount,available,places:available?current.filter(p=>p!==undefined):[]};
 }
 async function readable(r:FastifyRequest,reply:FastifyReply){
  if(!context.enabled(reply)||!store)return null;
  const id=Id.safeParse(r.params),q=Query.safeParse(r.query);if(!id.success||!q.success){fail(reply,400,'invalid-query');return null;}
  const userId=await viewer(r),week=loungeWeek(Date.now()),row=await store.loungeGet(id.data.id,userId,week);
  if(!row){fail(reply,404,'missing-post');return null;}
  const route=present(row,userId,q.data.locale);if(!route.available&&!route.own){fail(reply,404,'missing-course');return null;}
  return {route,week,row,userId,q:q.data};
 }
 app.get('/api/community/lounge',async(r,reply)=>{
  if(!context.enabled(reply)||!store)return;
  const q=Query.safeParse(r.query);if(!q.success)return fail(reply,400,'invalid-query');
  const userId=await viewer(r),week=loungeWeek(Date.now());if(q.data.mine==='true'&&!userId)return fail(reply,401,'login-required');
  const rows=await store.loungeList(userId,week,q.data.page,q.data.sort,q.data.mine==='true');
  const items=rows.slice(0,12).map(row=>present(row,userId,q.data.locale)).filter(row=>row.available||row.own);
  const ranked=await store.loungeList(userId,week,1,'popular',false),featured=ranked.map(row=>present(row,userId,q.data.locale)).find(row=>row.available&&row.likes>0)??null;
  return LoungeListSchema.parse({items,featured,page:q.data.page,hasMore:rows.length>12,week});
 });
 app.post('/api/community/lounge',{bodyLimit:12288},async(r,reply)=>{
  const user=await context.authenticate(r,reply,true);if(!user||!store)return;
  const body=LoungeInputSchema.safeParse(r.body);if(!body.success)return fail(reply,400,'invalid-post');
  const places=new Set(context.catalog?.(body.data.locale).places.map(builderPlaceKey));
  if(body.data.refs.some(ref=>!places.has(builderPlaceKey(ref))))return fail(reply,409,'course-unavailable');
  if(!await store.takeLimit('lounge-create:'+user.id,5,3600000,Date.now()))return fail(reply,429,'try-later');
  return {id:await store.loungeCreate(user.id,body.data,new Date().toISOString())};
 });
 app.get('/api/community/lounge/:id',async(r,reply)=>{const result=await readable(r,reply);if(result)return LoungeDetailSchema.parse({route:result.route,week:result.week});});
 app.delete('/api/community/lounge/:id',async(r,reply)=>{const user=await context.authenticate(r,reply,true);if(!user||!store)return;const id=Id.safeParse(r.params);if(!id.success)return fail(reply,400,'invalid-post');return await store.loungeDelete(id.data.id,user.id)?{ok:true}:fail(reply,404,'missing-post');});
 app.post('/api/community/lounge/:id/like',{bodyLimit:256},async(r,reply)=>{
  const user=await context.authenticate(r,reply,true);if(!user||!store)return;const result=await readable(r,reply);if(!result)return;
  const body=z.strictObject({liked:z.boolean(),week:z.string()}).safeParse(r.body);if(!body.success)return fail(reply,400,'invalid-post');
  if(body.data.week!==result.week)return fail(reply,409,'week-changed');
  if(!result.route.available||result.row.status!=='published')return fail(reply,409,'course-unavailable');
  if(result.route.own)return fail(reply,409,'own-course-like');
  if(!await store.takeLimit('lounge-like:'+user.id,60,60000,Date.now()))return fail(reply,429,'try-later');
  await store.loungeLike(result.row.id,user.id,result.week,body.data.liked);return {ok:true};
 });
 app.get('/api/community/lounge/:id/comments',async(r,reply)=>{const result=await readable(r,reply);if(!result||!store)return;const rows=await store.loungeComments(result.row.id,result.userId,result.q.page);return LoungeCommentsSchema.parse({items:rows.slice(0,20).map(row=>({id:row.id,text:row.text,locale:row.locale,nickname:row.nickname,own:row.authorId===result.userId,status:row.status,createdAt:row.createdAt})),page:result.q.page,hasMore:rows.length>20});});
 app.post('/api/community/lounge/:id/comments',{bodyLimit:6144},async(r,reply)=>{const user=await context.authenticate(r,reply,true);if(!user||!store)return;const result=await readable(r,reply);if(!result)return;const body=LoungeCommentInputSchema.safeParse(r.body);if(!body.success)return fail(reply,400,'invalid-post');if(!result.route.available||result.row.status!=='published')return fail(reply,409,'course-unavailable');if(!await store.takeLimit('lounge-comment:'+user.id,10,600000,Date.now()))return fail(reply,429,'try-later');const id=await store.loungeAddComment(result.row.id,user.id,body.data,new Date().toISOString());return id?{id}:fail(reply,409,'course-unavailable');});
 app.delete('/api/community/lounge-comments/:id',async(r,reply)=>{const user=await context.authenticate(r,reply,true);if(!user||!store)return;const id=Id.safeParse(r.params);if(!id.success)return fail(reply,400,'invalid-post');return await store.loungeDeleteComment(id.data.id,user.id)?{ok:true}:fail(reply,404,'missing-post');});
 for(const kind of ['route','comment']as const)app.post(kind==='route'?'/api/community/lounge/:id/report':'/api/community/lounge-comments/:id/report',{bodyLimit:2048},async(r,reply)=>{
  const user=await context.authenticate(r,reply,true);if(!user||!store)return;
  const id=Id.safeParse(r.params),body=z.strictObject({reason:z.string().trim().min(5).max(300)}).safeParse(r.body);if(!id.success||!body.success)return fail(reply,400,'invalid-report');
  const row=kind==='route'?await store.loungeGet(id.data.id,user.id,loungeWeek(Date.now())):await store.loungeComment(id.data.id);if(!row||row.status!=='published'||row.authorId===user.id)return fail(reply,404,'missing-post');
  if(kind==='comment'){const parent=await store.loungeComment(id.data.id);if(!parent||(await store.loungeGet(parent.routeId,'',loungeWeek(Date.now())))?.status!=='published')return fail(reply,404,'missing-post');}
  if(!await store.takeLimit('lounge-report:'+user.id,10,3600000,Date.now()))return fail(reply,429,'try-later');
  await store.loungeReport(kind,id.data.id,user.id,body.data.reason);return {ok:true};
 });
 app.get('/api/admin/community/lounge',async(r,reply)=>{if(context.moderate(r,reply)&&store)return LoungeModerationSchema.parse(await store.loungeQueue());});
 app.post('/api/admin/community/lounge/:id',{bodyLimit:512},async(r,reply)=>{if(!context.moderate(r,reply,true)||!store)return;const id=Id.safeParse(r.params),body=z.strictObject({kind:z.enum(['route','comment']),status:z.enum(['published','hidden'])}).safeParse(r.body);if(!id.success||!body.success)return fail(reply,400,'invalid-post');return await store.loungeModerate(body.data.kind,id.data.id,body.data.status)?{ok:true}:fail(reply,404,'missing-post');});
}
