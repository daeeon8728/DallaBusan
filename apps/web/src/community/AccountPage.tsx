import { useState } from 'react';
import { CompletedCoursesSchema, MemberAuthSchema, MemberSessionSchema, QuestProgressSchema, type Locale } from '@trip-fit/domain';
import { useGuideRequest } from '../hooks/useGuideRequest.js';
import { useMember, memberApi } from './session.js';
import { communityCopy, communityError } from './copy.js';
import {myJourneyCopy} from '../i18n/my-journey.js';
import { BadgeMark } from './BadgeMark.js';
import {accountCopy} from './account-copy.js';
import {CourseBadge} from './CourseBadge.js';
import {courseQuestCopy} from './course-quest-copy.js';
import {GoogleSignIn,GoogleNotice} from './GoogleSignIn.js';

function CompletedCourses({locale,onNavigate}:{locale:Locale;onNavigate:(path:string)=>void}){
 const request=useGuideRequest('/api/community/courses?locale='+locale,CompletedCoursesSchema),c=communityCopy(locale),copy=accountCopy(locale);
 return <section data-testid="completed-courses"><h2>{copy.completed} · {request.value?.total??0}</h2>{request.pending?<p role="status">{c.loading}</p>:request.error?<button onClick={request.retry}>{c.retry}</button>:<>
  {Boolean(request.value?.total)&&<><h3>{courseQuestCopy(locale).badge}</h3><div className="course-badge-grid">{request.value?.items.slice(0,6).map(course=><a key={course.id} data-testid="course-badge-card" href={'/courses/'+course.id+'?locale='+locale} onClick={e=>{if(!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.altKey){e.preventDefault();onNavigate('/courses/'+course.id);}}}><CourseBadge id={course.id} title={course.title} earned locale={locale}/><span>{course.title}</span></a>)}</div></>}
  <details><summary>{copy.completed} ({request.value?.total??0})</summary><ol className="completed-course-list">{request.value?.items.map(course=><li key={course.id}><CourseBadge id={course.id} title={course.title} earned locale={locale}/><div><a href={'/courses/'+course.id+'?locale='+locale} onClick={e=>{if(!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.altKey){e.preventDefault();onNavigate('/courses/'+course.id);}}}>{course.title}</a><small>{course.method==='location'?c.locationRecord:c.manualRecord}</small></div></li>)}</ol></details></>}</section>;
}

function MemberBadges({locale}:{locale:Locale}) {
  const c=communityCopy(locale),request=useGuideRequest('/api/community/quest/progress?locale='+locale,QuestProgressSchema);
  return <section><h2>{c.badge}</h2>{request.pending?<p role="status">{c.loading}</p>:request.error?<button onClick={request.retry}>{c.retry}</button>:request.value?.badge?<div className="quest-earned"><BadgeMark earned={true}/><strong>{request.value.badge.name}</strong><p>{request.value.badge.method==='location'?c.locationRecord:c.manualRecord}</p><time>{new Intl.DateTimeFormat(locale,{timeZone:'Asia/Seoul',dateStyle:'medium'}).format(new Date(request.value.badge.earnedAt))}</time></div>:<p>{c.noBadge}</p>}</section>;
}
export function AccountPage({locale,onNavigate}:{locale:Locale;onNavigate:(path:string)=>void}) {
  const c=communityCopy(locale),member=useMember();
  const returnId=new URLSearchParams(window.location.search).get('returnTo');
  const returnCourse=returnId?.startsWith('course:')?returnId.slice(7):'';
  const returnPath=returnId==='day'?'/build-your-day':returnId==='choryang'?'/quests/choryang':returnId==='diary'?'/travel-diary':/^[a-z0-9-]{1,80}$/.test(returnCourse)?'/courses/'+returnCourse:null;
  const [mode,setMode]=useState<'login'|'register'|'recover'>('login'),[username,setUsername]=useState(''),[nickname,setNickname]=useState(''),[password,setPassword]=useState(''),[code,setCode]=useState(''),[consent,setConsent]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
  async function action(work:()=>Promise<void>) {setBusy(true);setError('');try{await work();}catch(e){setError(e instanceof Error&&e.message==='invalid-account-input'?accountCopy(locale).invalid:communityError(e instanceof Error?e.message:'',locale));}finally{setBusy(false);}}
  return <section className="community-page section-wrap"><h1>{c.account}</h1><GoogleNotice locale={locale}/>{error&&<p role="alert">{error}</p>}{member.session===null?<p role="status">{c.loading}</p>:!member.session.enabled?<div role="alert"><p>{c.unavailable}</p><button onClick={()=>void action(member.reload)}>{c.retry}</button></div>:member.session.user?<>
    <p>{member.session.user.nickname} (@{member.session.user.username})</p>
    <GoogleSignIn key={member.session.user.id} locale={locale} returnTo={returnId??''}/>
    {member.session.user.demo&&<p role="note">{accountCopy(locale).demo}</p>}
    {member.recovery&&<aside className="community-recovery" role="status"><h2>{c.recovery}</h2><p>{c.keepCode}</p><code>{member.recovery}</code><button onClick={()=>{member.setRecovery('');if(returnPath)onNavigate(returnPath);}}>{c.savedCode}</button></aside>}
    <button disabled={busy} onClick={()=>void action(async()=>{await memberApi('auth/logout','POST',{},member.session?.csrf);member.setRecovery('');member.setSession(MemberSessionSchema.parse(await memberApi('auth/session')));})}>{c.logout}</button>
    <p><a href={'/build-your-day?locale='+locale} onClick={e=>{if(!e.ctrlKey&&!e.metaKey){e.preventDefault();onNavigate('/build-your-day');}}}>{myJourneyCopy(locale).records} →</a></p>
    <MemberBadges key={member.session.user.id+locale} locale={locale}/>
    <CompletedCourses key={'courses-'+member.session.user.id+locale} locale={locale} onNavigate={onNavigate}/>
    {member.session.user.passwordAvailable!==false&&<details><summary>{c.deleteAccount}</summary><form onSubmit={e=>{e.preventDefault();if(window.confirm(c.confirmDelete))void action(async()=>{await memberApi('auth/account','DELETE',{password},member.session?.csrf);setPassword('');member.setRecovery('');await member.reload();});}}><label>{c.password}<input type="password" autoComplete="current-password" required value={password} onChange={e=>setPassword(e.target.value)}/></label><button disabled={busy}>{c.deleteAccount}</button></form></details>}
    <a href={'/quests/choryang?locale='+locale} onClick={e=>{if(!e.ctrlKey&&!e.metaKey){e.preventDefault();onNavigate('/quests/choryang');}}}>{c.quests} ↗</a>
  </>:<><GoogleSignIn key="guest" locale={locale} returnTo={returnId??''}/><nav className="community-tabs" aria-label={c.account}>{(['login','register','recover'] as const).map(value=><button key={value} aria-pressed={value===mode} onClick={()=>{setMode(value);setPassword('');setCode('');setError('');}}>{c[value]}</button>)}</nav><p>{c.privacy}</p><form onSubmit={e=>{e.preventDefault();void action(async()=>{const result=MemberAuthSchema.parse(await memberApi('auth/'+mode,'POST',{username,password,...mode==='register'?{nickname}:{},...mode==='recover'?{recoveryCode:code}:{}}));member.setSession({enabled:result.enabled,user:result.user,csrf:result.csrf});member.setRecovery(result.recoveryCode??'');setPassword('');setCode('');if(returnPath&&!result.recoveryCode)onNavigate(returnPath);});}}>
    <label>{c.username}<input name="username" autoComplete="username" autoCapitalize="none" spellCheck={false} pattern="[a-z0-9_]{4,24}" minLength={4} maxLength={24} required value={username} onChange={e=>setUsername(e.target.value.trim().toLowerCase())}/></label>
    {mode==='register'&&<label>{c.nickname}<input autoComplete="nickname" required minLength={2} maxLength={30} value={nickname} onChange={e=>setNickname(e.target.value)}/></label>}
    <label>{mode==='login'?accountCopy(locale).password:c.password}<input name="password" type="password" autoComplete={mode==='login'?'current-password':'new-password'} minLength={mode==='login'?1:8} maxLength={128} required value={password} onChange={e=>setPassword(e.target.value)}/></label>
    {mode==='recover'&&<label>{c.recovery}<input autoComplete="off" spellCheck={false} minLength={64} maxLength={64} required value={code} onChange={e=>setCode(e.target.value)}/></label>}
    {mode==='register'&&<label className="community-check"><input type="checkbox" required checked={consent} onChange={e=>setConsent(e.target.checked)}/>{c.consent}</label>}
    <button disabled={busy}>{busy?c.loading:c[mode]}</button>
  </form></>}</section>;
}
