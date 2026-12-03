import type{FastifyInstance,FastifyRequest,FastifyReply}from'fastify';import{z}from'zod';import{AdminDocumentSchema,AdminStateSchema,AdminBootstrapSchema,SiteSettingsSchema}from'@trip-fit/domain';import type{AdminConfig}from'../config/admin.js';import{AdminConflict,type AdminStore}from'./store.js';import{verifyAdminPassword,token,digest,csrf,equal}from'./security.js';import type{ManagedContent}from'./content.js';
export function registerAdminRoutes(app:FastifyInstance,config:AdminConfig,content:ManagedContent,store?:AdminStore){
 const sessionCookie=(request:FastifyRequest)=>(request.headers.cookie??'').split(';').map(s=>s.trim()).filter(s=>s.startsWith('tf_admin=')).map(s=>s.slice(9)).find(s=>/^[a-f0-9]{64}$/.test(s))??'';
 const origin=(r:FastifyRequest)=>typeof r.headers.origin==='string'&&config.origins.includes(r.headers.origin)&&(!r.headers['sec-fetch-site']||r.headers['sec-fetch-site']==='same-origin');
 const cookie=(value:string,request:FastifyRequest,remove=false)=>'tf_admin='+value+'; Path=/api/admin; HttpOnly; SameSite=Strict; Max-Age='+(remove?'0':'28800')+(request.headers.origin?.startsWith('https:')?'; Secure':'');
 const enabled=(reply:FastifyReply)=>{if(!config.enabled||!store){reply.code(503).send({error:'관리자 저장소/인증이 설정되지 않았거나 읽기 전용 배포입니다. AWS 또는 로컬 서버에서 admin:setup을 실행하세요.'});return false;}return true;};
 const authorize=(request:FastifyRequest,reply:FastifyReply,write=false)=>{if(!enabled(reply))return null;const value=sessionCookie(request);if(!value||!store?.session(digest(value),Date.now())){reply.code(401).send({error:'로그인이 필요하거나 세션이 만료되었습니다.'});return null;}if(write&&(!origin(request)||typeof request.headers['x-csrf-token']!=='string'||!equal(request.headers['x-csrf-token'],csrf(config.secret,value)))){reply.code(403).send({error:'요청 출처 또는 보안 토큰이 일치하지 않습니다.'});return null;}return value;};
 const sendError=(e:unknown,reply:FastifyReply)=>reply.code(e instanceof AdminConflict?409:400).send({error:e instanceof Error?e.message:'내용을 확인하세요.'});
 app.addHook('onSend',async(request,reply)=>{if(request.url.startsWith('/api/admin')||['/admin','/admin.html'].includes(request.url.split('?')[0]??''))reply.header('Cache-Control','no-store').header('Referrer-Policy','no-referrer').header('X-Frame-Options','DENY');});
 app.get('/api/site-settings',async(_r,reply)=>{reply.header('Cache-Control','no-store');return SiteSettingsSchema.parse(content.current().settings);});
 app.get('/api/admin/session',async(r,reply)=>{if(!enabled(reply))return;const value=sessionCookie(r);if(!value||!store?.session(digest(value),Date.now()))return reply.code(401).send({error:'로그인이 필요합니다.'});return{authenticated:true,csrf:csrf(config.secret,value)};});
 app.post('/api/admin/login',{bodyLimit:2048},async(r,reply)=>{
  if(!enabled(reply))return;
  if(!origin(r))return reply.code(403).send({error:'허용된 주소에서 로그인하세요.'});
  const body=z.strictObject({username:z.string().trim().max(64).optional(),password:z.string().min(1).max(256)}).safeParse(r.body);
  if(!body.success)return reply.code(400).send({error:'로그인 정보를 확인하세요.'});
  const key=digest(config.secret+r.ip);
  if(!store?.allowed(key,Date.now()))return reply.header('Retry-After','900').code(429).send({error:'로그인 시도가 많습니다. 15분 뒤 다시 시도하세요.'});
  store.failed(key,Date.now());
  const passwordMatches=await verifyAdminPassword(body.data.password,config.passwordHash);
  const usernameMatches=!config.username||equal(body.data.username??'',config.username);
  if(!passwordMatches||!usernameMatches)return reply.code(401).send({error:'로그인 정보를 확인하세요.'});
  store.clearAttempts(key);const previous=sessionCookie(r);if(previous)store.logout(digest(previous));
  const value=token();store.newSession(digest(value),Date.now());reply.header('Set-Cookie',cookie(value,r));
  return{authenticated:true,csrf:csrf(config.secret,value)};
 });
 app.post('/api/admin/logout',async(r,reply)=>{const value=authorize(r,reply,true);if(!value)return;store?.logout(digest(value));reply.header('Set-Cookie',cookie('',r,true));return{ok:true};});
 app.get('/api/admin/bootstrap',async(r,reply)=>{if(!authorize(r,reply)||!store)return;const templates=content.templates();return AdminBootstrapSchema.parse({state:AdminStateSchema.parse(store.state()),...templates});});
 app.get('/api/admin/state',async(r,reply)=>{if(!authorize(r,reply)||!store)return;return AdminStateSchema.parse(store.state());});
 app.put('/api/admin/draft',{bodyLimit:2*1024*1024},async(r,reply)=>{if(!authorize(r,reply,true)||!store)return;try{const body=z.strictObject({revision:z.number().int().nonnegative(),document:AdminDocumentSchema}).parse(r.body);store.save(body.document,body.revision);return AdminStateSchema.parse(store.state());}catch(e){return sendError(e,reply);}});
 app.post('/api/admin/validate',async(r,reply)=>{if(!authorize(r,reply,true)||!store)return;try{const body=z.strictObject({document:AdminDocumentSchema}).parse(r.body);return{ok:true,...content.validate(body.document)};}catch(e){return sendError(e,reply);}});
 app.post('/api/admin/publish',async(r,reply)=>{if(!authorize(r,reply,true)||!store)return;try{const body=z.strictObject({revision:z.number().int().nonnegative()}).parse(r.body);store.publish(body.revision,d=>{content.validate(d);});return AdminStateSchema.parse(store.state());}catch(e){return sendError(e,reply);}});
 app.post('/api/admin/restore',async(r,reply)=>{if(!authorize(r,reply,true)||!store)return;try{const body=z.strictObject({revision:z.number().int().nonnegative(),version:z.number().int().positive()}).parse(r.body);store.restore(body.version,body.revision);return AdminStateSchema.parse(store.state());}catch(e){return sendError(e,reply);}});
}
