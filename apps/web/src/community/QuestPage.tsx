import { lazy,Suspense,useState,useRef,useCallback } from 'react';
import { QuestResponseSchema, QuestProgressSchema, type Locale, type Quest } from '@trip-fit/domain';
import { useGuideRequest } from '../hooks/useGuideRequest.js';
import { useMember, memberApi } from './session.js';
import { communityCopy, communityError } from './copy.js';
import { CourseCommunity } from './CourseCommunity.js';

import {journeyCopy} from './journey-copy.js';
import {QuestFood} from './QuestFood.js';
import {questWalkCopy} from './quest-walk-copy.js';
const QuestWalk=lazy(()=>import('./QuestWalk.js').then(m=>({default:m.QuestWalk})));

function Missions({quest,locale,onNavigate}:{quest:Quest;locale:Locale;onNavigate:(path:string)=>void}) {
  const c=communityCopy(locale),member=useMember(),request=useGuideRequest('/api/community/quest/progress?locale='+locale,QuestProgressSchema);
  const [answers,setAnswers]=useState<Record<string,string>>({}),[busy,setBusy]=useState(''),[error,setError]=useState(''),[saved,setSaved]=useState<ReturnType<typeof QuestProgressSchema.parse>|null>(null);
  const nearby=useRef<GeolocationPosition|null>(null);
  const rememberPosition=useCallback((p:GeolocationPosition|null)=>{nearby.current=p;},[]);
  const progress=saved??request.value;
  const active=quest.steps.findIndex(step=>!progress?.steps.some(p=>p.stepId===step.id));
  const walk=questWalkCopy(locale),journey=journeyCopy(locale);
  const foodUnlocked=Boolean(progress?.steps.length);
  async function complete(stepId:string,method:'location'|'manual',now:number) {
    if(!member.session?.user){onNavigate('/account?returnTo=choryang');return;}
    setBusy(stepId);setError('');
    try {
      let position:{lat:number;lng:number;accuracy:number;capturedAt:number}|undefined;
      if(method==='location') {
        if(!navigator.geolocation)throw Error('location-not-confirmed');
        const recent=nearby.current;
        if(recent&&now-recent.timestamp<=15000){
          position={lat:recent.coords.latitude,lng:recent.coords.longitude,accuracy:recent.coords.accuracy,capturedAt:recent.timestamp};
        }else position=await new Promise((resolve,reject)=>navigator.geolocation.getCurrentPosition(p=>resolve({lat:p.coords.latitude,lng:p.coords.longitude,accuracy:p.coords.accuracy,capturedAt:p.timestamp}),()=>reject(Error('location-not-confirmed')),{enableHighAccuracy:true,maximumAge:0,timeout:10000}));
      }
      const response=await memberApi('quest/checkin?locale='+locale,'POST',{stepId,answer:answers[stepId]??'',method,...position?{position}:{}},member.session.csrf);
      setSaved(QuestProgressSchema.parse(response));
    }catch(e){if(e instanceof Error&&e.message==='login-required')void member.reload();setError(communityError(e instanceof Error?e.message:'',locale));}finally{setBusy('');}
  }
  return <section className="quest-missions"><nav className="quest-flow"><a href="#quest-walking">{journey.walk}</a>{active>=0&&<a href={'#mission-'+quest.steps[active]?.id}>{journey.check}</a>}<a href="#quest-food">{journey.food}</a><a href="#quest-earned">{journey.badge}</a></nav><p className="quest-progress" role="status">{journey.progress} · {progress?.steps.length??0} / {quest.steps.length}</p>{!member.session?.user&&<div className="quest-signin"><p>{journey.intro}</p><a href={'/account?returnTo=choryang&locale='+locale} onClick={e=>{if(!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.altKey){e.preventDefault();onNavigate('/account?returnTo=choryang');}}}>{journey.signIn} →</a></div>}{active>=0&&<Suspense fallback={<p role="status">{c.loading}</p>}><QuestWalk quest={quest} locale={locale} active={active} onPosition={rememberPosition}/></Suspense>}<p>{c.locationNote}</p>{error&&<p role="alert">{error}</p>}{member.session?.user&&request.error&&<p role="alert">{c.failed}<button onClick={request.retry}>{c.retry}</button></p>}
    <ol>{quest.steps.map((step,i)=>{const done=progress?.steps.find(s=>s.stepId===step.id),previous=i===0||quest.steps.slice(0,i).every(s=>progress?.steps.some(p=>p.stepId===s.id));return <li key={step.id} className="quest-mission" id={'mission-'+step.id} data-testid={'mission-'+step.id}><span className="quest-number">0{i+1}</span><div><h2>{step.name}</h2><p>{step.address}</p><div className="community-actions"><a href={'https://www.google.com/maps/search/?'+new URLSearchParams({api:'1',query:step.coordinates.lat+','+step.coordinates.lng})} target="_blank" rel="noopener noreferrer">{c.map} ↗</a><a href={step.sourceUrl} target="_blank" rel="noopener noreferrer">{c.source} ↗</a></div><fieldset disabled={Boolean(busy)}><legend>{step.question}</legend>{step.choices.map(choice=><label className="community-check" key={choice.id}><input type="radio" name={step.id} value={choice.id} checked={answers[step.id]===choice.id} onChange={()=>setAnswers(a=>({...a,[step.id]:choice.id}))}/>{choice.text}</label>)}</fieldset>
      {done&&<aside className="quest-story"><strong>{done.method==='location'?c.locationRecord:c.manualRecord}</strong><p>{done.story}</p>{quest.foodId&&<a href="#quest-food">{journey.food} ↓</a>} <a href={active>=0?'#quest-walking':'#quest-earned'}>{active>=0?walk.next:quest.badgeName} ↑</a></aside>}
      {member.session?.user?<><div className="community-actions"><button disabled={Boolean(busy)||!answers[step.id]||!previous} onClick={()=>void complete(step.id,'location',Date.now())}>{busy===step.id?c.loading:c.location}</button><button disabled={Boolean(busy)||!answers[step.id]||!previous} onClick={()=>void complete(step.id,'manual',Date.now())}>{c.manual}</button></div>{!previous&&<p>{c.previous}</p>}</>:<a href={'/account?returnTo=choryang&locale='+locale} onClick={e=>{e.preventDefault();onNavigate('/account?returnTo=choryang');}}>{c.loginHint}</a>}
    </div></li>;})}</ol>
    {quest.foodId&&<section className="quest-food" id="quest-food" data-testid="quest-food"><h2>{c.food}</h2>{foodUnlocked?<><QuestFood id={quest.foodId} locale={locale}/><p>{quest.foodNote}</p><a href={'/food/'+quest.foodId+'?locale='+locale} onClick={e=>{if(!e.ctrlKey&&!e.metaKey){e.preventDefault();onNavigate('/food/'+quest.foodId);}}}>{c.foodDetail} ↗</a></>:<p>{walk.locked}</p>}</section>}
    <section className="quest-earned" id="quest-earned" data-testid="quest-badge"><BadgeMark earned={Boolean(progress?.badge)}/><h2>{progress?.badge?.name??quest.badgeName}</h2>{progress?.badge?<><strong>{progress.badge.method==='location'?c.locationRecord:c.manualRecord}</strong><p>{new Intl.DateTimeFormat(locale,{timeZone:'Asia/Seoul',dateStyle:'medium'}).format(new Date(progress.badge.earnedAt))}</p><a href="#quest-notes">{c.posts} ↓</a></>:<p>{c.noBadge}</p>}</section>
  </section>;
}
export function QuestPage({locale,onNavigate}:{locale:Locale;onNavigate:(path:string)=>void}) {
  const c=communityCopy(locale),member=useMember(),request=useGuideRequest('/api/community/quest?locale='+locale,QuestResponseSchema),quest=request.value?.quest;
  return <article className="community-page quest-page section-wrap"><p className="eyebrow blue">DALLABUSAN / CHORYANG</p>{request.error?<div role="alert">{c.failed}<button onClick={request.retry}>{c.retry}</button></div>:!quest?<p role="status">{c.loading}</p>:<><header className="quest-intro"><h1>{quest.title}</h1><p>{quest.intro}</p><p className="quest-notice">{quest.notice}</p><small>{quest.sourceReviewedOn}</small></header><Missions key={locale+quest.version+(member.session?.user?.id??'guest')} quest={quest} locale={locale} onNavigate={onNavigate}/>
    <div id="quest-notes"><CourseCommunity target="quest:choryang" locale={locale} onNavigate={onNavigate}/></div>
  </>}</article>;
}
import { BadgeMark } from './BadgeMark.js';
