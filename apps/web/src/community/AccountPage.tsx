import { useState, type MouseEvent } from 'react';
import { CompletedCoursesSchema, CoursesResponseSchema, MemberSessionSchema, QuestProgressSchema, type Locale } from '@trip-fit/domain';
import { useGuideRequest } from '../hooks/useGuideRequest.js';
import { useMember, memberApi } from './session.js';
import { communityCopy, communityError } from './copy.js';
import {myJourneyCopy} from '../i18n/my-journey.js';
import { BadgeMark } from './BadgeMark.js';
import {accountCopy} from './account-copy.js';
import {CourseBadge} from './CourseBadge.js';
import {GoogleSignIn,GoogleNotice} from './GoogleSignIn.js';
import {AccountEntry} from './AccountEntry.js';
import {loungeCopy} from './lounge-copy.js';
import './account-badges.css';

function CompletedCourses({locale,onNavigate}:{locale:Locale;onNavigate:(path:string)=>void}){
 const request=useGuideRequest('/api/community/courses?locale='+locale,CompletedCoursesSchema),catalog=useGuideRequest('/api/courses?locale='+locale,CoursesResponseSchema),c=communityCopy(locale),copy=accountCopy(locale);
 const openCourse=(event:MouseEvent<HTMLAnchorElement>,id:string)=>{if(!event.ctrlKey&&!event.metaKey&&!event.shiftKey&&!event.altKey){event.preventDefault();onNavigate('/courses/'+id);}};
 const earned=new Map((request.value?.items??[]).map(course=>[course.id,course]));
 const badges=[...(catalog.value?.items??[])].sort((a,b)=>Number(earned.has(b.id))-Number(earned.has(a.id))||a.title.localeCompare(b.title,locale));
 return <section data-testid="completed-courses" className="account-badge-collection"><header className="account-badge-heading"><div><h2>{copy.badgeCollection}</h2><p>{copy.badgeCollectionHint}</p></div><strong data-testid="badge-count">{earned.size} / {catalog.value?.total??0}</strong></header>{request.pending||catalog.pending?<p role="status">{c.loading}</p>:request.error||catalog.error?<div role="alert"><p>{c.failed}</p><button onClick={()=>{request.retry();catalog.retry();}}>{c.retry}</button></div>:<>
  <div className="course-badge-grid" data-testid="badge-collection">{badges.map(course=>{const completion=earned.get(course.id),isEarned=Boolean(completion);return <a className={isEarned?'is-earned':'is-unearned'} key={course.id} data-testid="course-badge-card" href={'/courses/'+course.id+'?locale='+locale} onClick={event=>openCourse(event,course.id)}><CourseBadge id={course.id} title={course.title} earned={isEarned} locale={locale}/><span className="account-badge-name">{course.title}</span><strong className="account-badge-status">{isEarned?copy.badgeEarned:copy.badgeUnearned}</strong>{completion&&<small>{completion.method==='location'?c.locationRecord:c.manualRecord}</small>}</a>;})}</div>
  <details><summary>{copy.completed} ({request.value?.total??0})</summary><ol className="completed-course-list">{request.value?.items.map(course=><li key={course.id}><CourseBadge id={course.id} title={course.title} earned locale={locale}/><div><a href={'/courses/'+course.id+'?locale='+locale} onClick={event=>openCourse(event,course.id)}>{course.title}</a><small>{course.method==='location'?c.locationRecord:c.manualRecord}</small></div></li>)}</ol></details></>}</section>;
}

function MemberBadges({locale}:{locale:Locale}) {
  const c=communityCopy(locale),request=useGuideRequest('/api/community/quest/progress?locale='+locale,QuestProgressSchema);
  return <section><h2>{c.badge}</h2>{request.pending?<p role="status">{c.loading}</p>:request.error?<button onClick={request.retry}>{c.retry}</button>:request.value?.badge?<div className="quest-earned"><BadgeMark earned={true}/><strong>{request.value.badge.name}</strong><p>{request.value.badge.method==='location'?c.locationRecord:c.manualRecord}</p><time>{new Intl.DateTimeFormat(locale,{timeZone:'Asia/Seoul',dateStyle:'medium'}).format(new Date(request.value.badge.earnedAt))}</time></div>:<p>{c.noBadge}</p>}</section>;
}
export function AccountPage({locale,onNavigate}:{locale:Locale;onNavigate:(path:string)=>void}) {
  const c=communityCopy(locale),member=useMember();
  const returnId=new URLSearchParams(window.location.search).get('returnTo');
  const returnCourse=returnId?.startsWith('course:')?returnId.slice(7):'';
  const returnPath=returnId==='lounge'?'/course-lounge':returnId?.startsWith('lounge:')&&/^[a-f0-9-]{36}$/.test(returnId.slice(7))?'/course-lounge/'+returnId.slice(7):returnId==='day'?'/build-your-day':returnId==='choryang'?'/quests/choryang':returnId==='diary'?'/travel-diary':/^[a-z0-9-]{1,80}$/.test(returnCourse)?'/courses/'+returnCourse:null;
  const [password,setPassword]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
  async function action(work:()=>Promise<void>) {setBusy(true);setError('');try{await work();}catch(e){setError(e instanceof Error&&e.message==='invalid-account-input'?accountCopy(locale).invalid:communityError(e instanceof Error?e.message:'',locale));}finally{setBusy(false);}}
  return <section className={"community-page section-wrap account-page "+(member.session?.user?"is-member":"is-guest")}>{member.session?.user&&<header className="account-member-header"><span className="account-avatar" aria-hidden="true">{member.session.user.nickname.slice(0,2)}</span><div><h1>{c.account}</h1><p>{member.session.user.nickname}</p></div></header>}<GoogleNotice locale={locale}/>{error&&<p role="alert">{error}</p>}{member.session===null?<p role="status">{c.loading}</p>:!member.session.enabled?<div role="alert"><p>{c.unavailable}</p><button onClick={()=>void action(member.reload)}>{c.retry}</button></div>:member.session.user?<>
    <p>{member.session.user.nickname} (@{member.session.user.username})</p>
    <GoogleSignIn key={member.session.user.id} locale={locale} returnTo={returnId??''}/>
    {member.session.user.demo&&<p role="note">{accountCopy(locale).demo}</p>}
    {member.recovery&&<aside className="community-recovery" role="status"><h2>{c.recovery}</h2><p>{c.keepCode}</p><code>{member.recovery}</code><button onClick={()=>{member.setRecovery('');if(returnPath)onNavigate(returnPath);}}>{c.savedCode}</button></aside>}
    <button disabled={busy} onClick={()=>void action(async()=>{await memberApi('auth/logout','POST',{},member.session?.csrf);member.setRecovery('');member.setSession(MemberSessionSchema.parse(await memberApi('auth/session')));})}>{c.logout}</button>
    <div className="account-quick-links"><a href={'/course-lounge?locale='+locale} onClick={e=>{if(!e.ctrlKey&&!e.metaKey){e.preventDefault();onNavigate('/course-lounge');}}}>{loungeCopy(locale).title} →</a><a href={'/build-your-day?locale='+locale} onClick={e=>{if(!e.ctrlKey&&!e.metaKey){e.preventDefault();onNavigate('/build-your-day');}}}>{myJourneyCopy(locale).records} →</a></div>
    <MemberBadges key={member.session.user.id+locale} locale={locale}/>
    <CompletedCourses key={'courses-'+member.session.user.id+locale} locale={locale} onNavigate={onNavigate}/>
    {member.session.user.passwordAvailable!==false&&<details><summary>{c.deleteAccount}</summary><form onSubmit={e=>{e.preventDefault();if(window.confirm(c.confirmDelete))void action(async()=>{await memberApi('auth/account','DELETE',{password},member.session?.csrf);setPassword('');member.setRecovery('');await member.reload();});}}><label>{c.password}<input type="password" autoComplete="current-password" required value={password} onChange={e=>setPassword(e.target.value)}/></label><button disabled={busy}>{c.deleteAccount}</button></form></details>}
    <a href={'/quests/choryang?locale='+locale} onClick={e=>{if(!e.ctrlKey&&!e.metaKey){e.preventDefault();onNavigate('/quests/choryang');}}}>{c.quests} ↗</a>
  </>:<AccountEntry locale={locale} returnId={returnId??''} returnPath={returnPath} onNavigate={onNavigate}/>}</section>;
}
