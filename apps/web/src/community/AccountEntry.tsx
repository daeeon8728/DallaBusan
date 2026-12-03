import {useState} from 'react';
import {MemberAuthSchema,type Locale} from '@trip-fit/domain';
import {useMember,memberApi} from './session.js';
import {communityCopy,communityError} from './copy.js';
import {accountCopy} from './account-copy.js';
import {authCopy} from './auth-copy.js';
import {GoogleSignIn} from './GoogleSignIn.js';
import './account-entry.css';
export function AccountEntry({locale,returnId,returnPath,onNavigate}:{locale:Locale;returnId:string;returnPath:string|null;onNavigate:(path:string)=>void}){
 const member=useMember(),c=communityCopy(locale),copy=authCopy(locale);
 const [mode,setMode]=useState<'login'|'register'|'recover'>('login'),[username,setUsername]=useState(''),[nickname,setNickname]=useState(''),[password,setPassword]=useState(''),[code,setCode]=useState(''),[consent,setConsent]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[visible,setVisible]=useState(false);
 function change(value:typeof mode){setMode(value);setPassword('');setCode('');setError('');setVisible(false);}
 async function submit(){
  setBusy(true);setError('');
  try{const result=MemberAuthSchema.parse(await memberApi('auth/'+mode,'POST',{username,password,...mode==='register'?{nickname}:{},...mode==='recover'?{recoveryCode:code}:{}}));member.setSession({enabled:result.enabled,user:result.user,csrf:result.csrf});member.setRecovery(result.recoveryCode??'');setPassword('');setCode('');if(returnPath&&!result.recoveryCode)onNavigate(returnPath);}
  catch(e){const error=e instanceof Error?e.message:'';setError(error==='invalid-account-input'?accountCopy(locale).invalid:communityError(error,locale));}finally{setBusy(false);}
 }
 return <div className="account-layout" data-testid="account-entry">
  <aside className="account-story"><div className="account-story-shade"/><div className="account-story-content"><p className="account-kicker">DALLABUSAN / YOUR NEXT CHAPTER</p><h2>{copy.hero}</h2><p>{copy.intro}</p><ul>{[copy.share,copy.badges,copy.people].map((item,i)=><li key={item}><span aria-hidden="true">{['↗','✦','◎'][i]}</span>{item}</li>)}</ul><a href={'/courses?locale='+locale} onClick={e=>{if(!e.ctrlKey&&!e.metaKey){e.preventDefault();onNavigate('/courses');}}}>{copy.browse} <span aria-hidden="true">→</span></a></div><small className="account-photo-credit">Gamcheon Culture Village · Bernard Gagnon · CC0</small></aside>
  <div className="account-form-card"><header><p className="account-kicker">A LITTLE CLOSER TO BUSAN</p><h1>{mode==='register'?copy.join:mode==='recover'?copy.recover:copy.welcome}</h1><p>{copy.browseNote}</p></header>
   <nav className="account-mode-tabs" aria-label={c.account}>{(['login','register']as const).map(value=><button type="button" disabled={busy} key={value} aria-pressed={mode===value} onClick={()=>change(value)}>{c[value]}</button>)}</nav>
   {mode!=='recover'&&<GoogleSignIn key="guest" locale={locale} returnTo={returnId}/>}
   <div className="account-divider"><span>{mode==='recover'?c.recover:copy.divider}</span></div>
   {error&&<p role="alert" className="account-form-error">{error}</p>}
   <form onSubmit={e=>{e.preventDefault();void submit();}}>
    <label>{c.username}<input name="username" autoComplete="username" autoCapitalize="none" spellCheck={false} pattern="[a-z0-9_]{4,24}" minLength={4} maxLength={24} required value={username} onChange={e=>setUsername(e.target.value.trim().toLowerCase())}/></label>
    {mode==='register'&&<label>{c.nickname}<input name="nickname" autoComplete="nickname" required minLength={2} maxLength={30} value={nickname} onChange={e=>setNickname(e.target.value)}/></label>}
    <div className="account-password"><label>{mode==='login'?accountCopy(locale).password:c.password}<input name="password" type={visible?'text':'password'} autoComplete={mode==='login'?'current-password':'new-password'} minLength={mode==='login'?1:8} maxLength={128} required value={password} onChange={e=>setPassword(e.target.value)}/></label><button type="button" aria-label={visible?copy.hide:copy.show} aria-pressed={visible} onClick={()=>setVisible(!visible)}><svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.6"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>{visible&&<path d="m3 3 18 18"/>}</svg></button></div>
    {mode==='recover'&&<label>{c.recovery}<input autoComplete="off" spellCheck={false} minLength={64} maxLength={64} required value={code} onChange={e=>setCode(e.target.value)}/></label>}
    {mode==='register'&&<label className="community-check account-consent"><input type="checkbox" required checked={consent} onChange={e=>setConsent(e.target.checked)}/><span>{c.consent}</span></label>}
    <button className="account-submit" disabled={busy}>{busy?c.loading:c[mode]} <span aria-hidden="true">→</span></button>
   </form>
   <div className="account-form-footer"><button type="button" disabled={busy} onClick={()=>change(mode==='recover'?'login':'recover')}>{mode==='recover'?c.login:c.recover}</button><p>{c.privacy}</p></div>
  </div>
 </div>;
}
