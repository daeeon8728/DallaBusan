import {randomBytes} from 'node:crypto';
import {MemberAuthSchema,MemberSessionSchema,QuestResponseSchema,QuestProgressSchema,CommunityPostSchema,CommunityPostsSchema} from '@trip-fit/domain';
import {z} from 'zod';

// Explicit, disposable production smoke check. Never prints credentials or user records.
const origin=process.argv[2]??'https://dallabusan.com';
if(!['https://dallabusan.com','https://dallabusan.vercel.app'].includes(origin))throw Error('Unsupported smoke-test origin');
let cookie='',csrf='',registered=false;
const username='qa_'+Date.now().toString(36)+'_'+randomBytes(3).toString('hex'),password=randomBytes(32).toString('hex');
async function call(path:string,method='GET',body?:unknown,anonymous=false,expected=200){
 const r=await fetch(origin+'/api/community/'+path,{method,redirect:'manual',cache:'no-store',signal:AbortSignal.timeout(30000),headers:{Accept:'application/json',...(anonymous?{}:{Cookie:cookie}),...(method!=='GET'?{Origin:origin,'Content-Type':'application/json','x-csrf-token':csrf}:{})},...(body===undefined?{}:{body:JSON.stringify(body)})});
 if(r.status!==expected)throw Error(method+' '+path.split('?')[0]+' returned '+r.status+' (expected '+expected+')');
 const data:unknown=await r.json();return{data,setCookie:r.headers.get('set-cookie')};
}
function authenticate(result:{data:unknown;setCookie:string|null}){const auth=MemberAuthSchema.parse(result.data);if(!auth.user||!auth.csrf||!result.setCookie)throw Error('Missing member session');cookie=result.setCookie.split(';')[0]??'';csrf=auth.csrf;return auth;}
async function main(){
 const session=MemberSessionSchema.parse((await call('auth/session')).data);if(!session.enabled)throw Error('Production member storage is disabled');

 try{
  const owner=authenticate(await call('auth/register','POST',{username,nickname:'Deployment check',password}));registered=true;
  if(MemberSessionSchema.parse((await call('auth/session')).data).user?.id!==owner.user?.id)throw Error('Session did not persist');
  await call('auth/login','POST',{username,password:'incorrect-test-only-password'},false,401);
  await call('auth/logout','POST',{});if(MemberSessionSchema.parse((await call('auth/session')).data).user)throw Error('Logout did not revoke session');
  authenticate(await call('auth/login','POST',{username,password}));
  const quest=QuestResponseSchema.parse((await call('quest?locale=en')).data).quest;
  for(const step of quest.steps){const answer=step.choices[0]?.id;if(!answer)throw Error('Missing mission choice');QuestProgressSchema.parse((await call('quest/checkin?locale=en','POST',{stepId:step.id,answer,method:'manual'})).data);}
  if(QuestProgressSchema.parse((await call('quest/progress?locale=en')).data).badge?.method!=='manual')throw Error('Manual badge did not persist');
  const visitedOn=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul'}).format(new Date());
  const post=z.object({post:CommunityPostSchema}).parse((await call('posts','POST',{target:'course:fa01',kind:'tip',locale:'en',visitedOn,text:'[Temporary deployment check] This pending note will be deleted after the storage check.'})).data).post;
  if(post.status!=='pending')throw Error('Unapproved post became public');
  const own=CommunityPostsSchema.parse((await call('posts?target=course:fa01')).data),publicPosts=CommunityPostsSchema.parse((await call('posts?target=course:fa01','GET',undefined,true)).data);
  if(!own.items.some(p=>p.id===post.id)||publicPosts.items.some(p=>p.id===post.id))throw Error('Post visibility is incorrect');
  await call('auth/logout','POST',{});authenticate(await call('auth/login','POST',{username,password}));
  if(QuestProgressSchema.parse((await call('quest/progress')).data).badge?.method!=='manual')throw Error('Badge lost after new login');
  await call('posts/'+post.id,'DELETE',{});
  await call('auth/account','DELETE',{password});registered=false;
  if(MemberSessionSchema.parse((await call('auth/session')).data).user)throw Error('Deleted account session remains active');
  console.log(JSON.stringify({origin,registration:'passed',login:'passed',logout:'passed',sessionPersistence:'passed',questBadge:'manual',postPrivacy:'pending-only',cleanup:'passed'}));
 }catch(error){if(registered){try{authenticate(await call('auth/login','POST',{username,password}));await call('auth/account','DELETE',{password});}catch{throw Error('Disposable account cleanup requires attention');}}throw error;}
}
main().catch(e=>{console.error(e instanceof Error?e.message:'Production smoke failed');process.exitCode=1;});
