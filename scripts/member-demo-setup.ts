import {randomBytes} from 'node:crypto';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {MemberAuthSchema,MemberSessionSchema,CompletedCoursesSchema,QuestProgressSchema} from '@trip-fit/domain';

// Explicit operator action against an existing app; never download database secrets.
const origin=process.argv[2],username=process.argv[3];
if(!origin||!['http://127.0.0.1:3001','https://dallabusan.com','https://www.dallabusan.com','https://dallabusan.vercel.app'].includes(origin)||!username||!/^[a-z0-9_]{4,24}$/.test(username))throw Error('Provide an approved app origin and valid username.');
const chunks:Buffer[]=[];let size=0;
for await(const chunk of process.stdin){const bytes=Buffer.isBuffer(chunk)?chunk:Buffer.from(String(chunk));size+=bytes.length;if(size>1024)throw Error('Input too long.');chunks.push(bytes);}
const password=Buffer.concat(chunks).toString('utf8').replace(/\r?\n$/,'');
if(password.length<8||password.length>128||/[\r\n]/.test(password))throw Error('Password must have 8–128 characters.');
let cookie='',csrf='';
async function call(path:string,method='GET',body?:unknown){
 const response=await fetch(origin+'/api/community/'+path,{method,redirect:'error',signal:AbortSignal.timeout(30000),headers:{Accept:'application/json',Cookie:cookie,...method==='GET'?{}:{Origin:origin,'Content-Type':'application/json','x-csrf-token':csrf}},...body===undefined?{}:{body:JSON.stringify(body)}});
 const data:unknown=await response.json();return{status:response.status,data,cookie:response.headers.get('set-cookie')};
}
function authenticated(result:Awaited<ReturnType<typeof call>>){
 if(result.status!==200)throw Error('Account authentication failed ('+result.status+'); existing accounts are never overwritten.');
 const parsed=MemberAuthSchema.parse(result.data);if(!parsed.user||!parsed.csrf||!result.cookie)throw Error('Missing session.');
 cookie=result.cookie.split(';')[0]??'';csrf=parsed.csrf;return parsed;
}
const initial=MemberSessionSchema.parse((await call('auth/session')).data);if(!initial.enabled)throw Error('Member storage is unavailable.');
let login=await call('auth/login','POST',{username,password}),created=false;
if(login.status===401){
 login=await call('auth/register','POST',{username,nickname:'dallaBusan Demo',password});
 const auth=authenticated(login);created=true;
 if(auth.recoveryCode){await mkdir(resolve('var/admin'),{recursive:true});await writeFile(resolve('var/admin','member-recovery-'+randomBytes(8).toString('hex')+'.txt'),origin+'\n'+username+'\n'+auth.recoveryCode+'\n',{flag:'wx',mode:0o600});}
}else authenticated(login);
const seeded=await call('journal/demo','POST',{confirmation:'manual-demo-records'});if(seeded.status!==200)throw Error('Manual demo setup failed ('+seeded.status+').');
const before=CompletedCoursesSchema.parse((await call('courses?locale=en')).data);
if((await call('auth/logout','POST',{})).status!==200)throw Error('Logout failed.');
authenticated(await call('auth/login','POST',{username,password}));
const session=MemberSessionSchema.parse((await call('auth/session')).data),courses=CompletedCoursesSchema.parse((await call('courses?locale=en')).data),quest=QuestProgressSchema.parse((await call('quest/progress?locale=en')).data);
if(!session.user?.demo||courses.total!==before.total||courses.total<1||quest.steps.length!==3||quest.badge?.method!=='manual'||courses.items.some(c=>c.method!=='manual'))throw Error('Demo records did not persist as manual records.');
await call('auth/logout','POST',{});
console.log(JSON.stringify({origin,created,login:'passed',sessionPersistence:'passed',manualQuestSteps:quest.steps.length,completedCourses:courses.total,demo:true,locationVerified:false}));
