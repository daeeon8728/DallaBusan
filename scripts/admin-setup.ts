import {readFile,writeFile,mkdir,chmod,access} from 'node:fs/promises';
import {resolve} from 'node:path';
import {randomBytes} from 'node:crypto';
import {parseEnv,parseArgs} from 'node:util';
import {DatabaseSync} from 'node:sqlite';
import {hashAdminPassword} from '../apps/server/src/admin/security.js';

const {values:args}=parseArgs({options:{username:{type:'string'},'password-stdin':{type:'boolean'},'reset-credentials':{type:'boolean'}}});
const root=process.cwd(),filename=resolve(root,'.env');
let original='';try{original=await readFile(filename,'utf8');}catch(e){if(!(e instanceof Error&&'code'in e&&e.code==='ENOENT'))throw e;}
const values=parseEnv(original);
if(values.ADMIN_PASSWORD_HASH?.trim()&&!args['reset-credentials']){
 console.log('관리자 인증은 이미 설정되어 있습니다. 기존 인증과 환경 변수는 변경하지 않았습니다. 변경하려면 --reset-credentials를 명시하세요.');
}else{
 const username=args.username?.trim()||values.ADMIN_USERNAME?.trim()||'owner';
 if(!/^[A-Za-z0-9._-]{3,64}$/.test(username))throw Error('관리자 아이디는 영문·숫자·점·밑줄·하이픈 3~64자를 사용하세요.');
 let password:string;
 if(args['password-stdin']){
  const chunks:Buffer[]=[];let size=0;
  for await(const chunk of process.stdin){const bytes=Buffer.isBuffer(chunk)?chunk:Buffer.from(String(chunk));size+=bytes.length;if(size>1024)throw Error('비밀번호 입력이 너무 깁니다.');chunks.push(bytes);}
  password=Buffer.concat(chunks).toString('utf8').replace(/\r?\n$/,'');
  if(password.length<8||password.length>256||/[\r\n]/.test(password))throw Error('비밀번호는 줄바꿈 없는 8~256자를 입력하세요.');
 }else password=randomBytes(24).toString('base64url');
 const directory=resolve(root,values.ADMIN_STORAGE_DIR||'var/admin');await mkdir(directory,{recursive:true,mode:0o700});
 const settings:Record<string,string>={ADMIN_ENABLED:'true',ADMIN_USERNAME:username,ADMIN_PASSWORD_HASH:await hashAdminPassword(password),ADMIN_SESSION_SECRET:randomBytes(32).toString('hex'),ADMIN_ALLOWED_ORIGINS:'http://127.0.0.1:5173,http://localhost:5173,http://127.0.0.1:3001,http://localhost:3001',ADMIN_STORAGE_DIR:'var/admin',ADMIN_IMAGE_HOSTS:''};
 let next=original;
 for(const [key,value]of Object.entries(settings)){
  const credential=['ADMIN_ENABLED','ADMIN_USERNAME','ADMIN_PASSWORD_HASH','ADMIN_SESSION_SECRET'].includes(key);
  if(values[key]?.trim()&&(!credential||!args['reset-credentials']))continue;
  const line=key+'='+value,pattern=new RegExp('^'+key+'=.*$','gm');
  next=pattern.test(next)?next.replace(pattern,()=>line):next.replace(/\s*$/,'')+'\n'+line+'\n';
 }
 // Revoke authentication only; never replace content, drafts or publication history.
 const databaseFile=resolve(directory,'content.sqlite');let exists=false;
 try{await access(databaseFile);exists=true;}catch(e){if(!(e instanceof Error&&'code'in e&&e.code==='ENOENT'))throw e;}
 if(exists){const db=new DatabaseSync(databaseFile);try{db.exec('DELETE FROM sessions; DELETE FROM attempts;');}finally{db.close();}}
 if(!args['password-stdin']){
  const passwordFile=resolve(directory,'initial-password-'+randomBytes(6).toString('hex')+'.txt');
  await writeFile(passwordFile,'dallaBusan 관리자\n아이디: '+username+'\n비밀번호: '+password+'\n\n로컬 접속: http://127.0.0.1:3001/admin\nGit이나 공개 배포 파일에 넣지 마세요.\n',{flag:'wx',mode:0o600});
  console.log('생성된 인증정보 파일: '+passwordFile);
 }
 await writeFile(filename,next,{mode:0o600});try{await chmod(filename,0o600);}catch{/* Windows may not support POSIX permission bits. */}
 console.log('관리자 인증을 설정했습니다. 기존 API 키·콘텐츠·원본 DB는 보존했습니다. 비밀번호 원문은 .env에 저장하지 않았습니다.');
 console.log('서버 재시작 후 /admin 에서 로그인하세요. 운영 환경에서는 ADMIN_ALLOWED_ORIGINS를 실제 HTTPS 주소로 지정하세요.');
}
