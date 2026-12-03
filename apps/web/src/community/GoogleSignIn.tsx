import {useEffect,useRef,useState} from 'react';
import {z} from 'zod';
import {GoogleAuthStatusSchema,type Locale} from '@trip-fit/domain';
import {useGuideRequest} from '../hooks/useGuideRequest.js';
import {useMember,memberApi} from './session.js';
import {googleCopy} from './google-copy.js';
import {communityCopy} from './copy.js';
import './google-signin.css';

export function GoogleSignIn({locale,returnTo}:{locale:Locale;returnTo:string}){
 const member=useMember(),c=googleCopy(locale),common=communityCopy(locale);
 const request=useGuideRequest('/api/community/auth/google?viewer='+encodeURIComponent(member.session?.user?.id??'guest'),GoogleAuthStatusSchema);
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),controller=useRef<AbortController|null>(null);
 useEffect(()=>()=>controller.current?.abort(),[]);
 const status=request.value;
 async function start(mode:'link'|'delete'){
  if(mode==='delete'&&!window.confirm(c.confirm))return;
  controller.current?.abort();const current=new AbortController();controller.current=current;setBusy(true);setError('');
  try{
   const result=z.strictObject({authorizationUrl:z.string().url()}).parse(await memberApi('auth/google/start?'+new URLSearchParams({locale,returnTo}),'POST',{mode},member.session?.csrf,current.signal));
   const url=new URL(result.authorizationUrl);
   if(url.origin!=='https://accounts.google.com'||url.pathname!=='/o/oauth2/v2/auth')throw Error('invalid-authorization-url');
   if(!current.signal.aborted)window.location.assign(url.href);
  }catch{if(!current.signal.aborted){setError(c.failed);setBusy(false);}}
 }
 if(!status?.enabled||!status.loginUrl)return request.error?<p className="google-auth-error" role="status">{c.failed} <button onClick={request.retry}>{common.retry}</button></p>:null;
 const loginUrl=status.loginUrl+'?'+new URLSearchParams({locale,returnTo});
 const localOrigin=new URL(status.loginUrl).origin===window.location.origin;
 return <section className="google-signin" data-testid="google-signin">
  {error&&<p role="alert">{error}</p>}
  {!member.session?.user?<><a className="google-signin-button" href={loginUrl}>{c.signIn}</a><p>{c.note}</p><p>{({ko:'Google 고유 식별자와 이름을 저장하며, 이름은 공개 닉네임으로 사용합니다. 이메일·연락처·Google 비밀번호는 받지 않습니다.',en:'We store your Google account identifier and name; your name becomes your public nickname. We do not receive your email, contacts or Google password.',ja:'Googleの識別子と名前を保存し、名前を公開ニックネームに使用します。メール・連絡先・Googleのパスワードは取得しません。','zh-CN':'我们保存Google账号标识及姓名，姓名将用作公开昵称。不获取邮箱、通讯录或Google密码。','zh-TW':'我們儲存Google帳號識別碼及姓名，姓名將用作公開暱稱。不取得信箱、通訊錄或Google密碼。'})[locale]}</p></>:!localOrigin?<a className="google-signin-button" href={new URL('/account?'+new URLSearchParams({locale}),status.loginUrl).href}>{c.signIn}</a>:<>
   {status.linked?<p role="status">✓ {c.linked}</p>:<><button className="google-signin-button" disabled={busy} onClick={()=>void start('link')}>{busy?common.loading:c.link}</button><p>{c.note}</p></>}
   {status.linked&&!status.passwordAvailable&&<button className="google-delete" disabled={busy} onClick={()=>void start('delete')}>{busy?common.loading:c.remove}</button>}
  </>}
 </section>;
}
export function GoogleNotice({locale}:{locale:Locale}){
 const code=new URLSearchParams(window.location.search).get('oauth'),c=googleCopy(locale);
 if(!code)return null;
 const message=code==='deleted'?c.deleted:code==='already-linked'?c.conflict:code==='different-account'?c.different:code==='state'||code==='session'?c.state:c.failed;
 return <p className="google-notice" role={code==='deleted'?'status':'alert'}>{message}</p>;
}
