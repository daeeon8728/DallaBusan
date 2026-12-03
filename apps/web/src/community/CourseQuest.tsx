import {useState} from 'react';
import {CourseQuestResponseSchema,type Course,type Locale} from '@trip-fit/domain';
import {useGuideRequest} from '../hooks/useGuideRequest.js';
import {useMember,memberApi} from './session.js';
import {communityCopy,communityError} from './copy.js';
import {courseQuestCopy} from './course-quest-copy.js';
import {CourseBadge} from './CourseBadge.js';

function Missions({course,locale,onNavigate}:{course:Course;locale:Locale;onNavigate:(path:string)=>void}){
 const member=useMember(),c=communityCopy(locale),copy=courseQuestCopy(locale);
 const path='courses/'+encodeURIComponent(course.id)+'/quest?locale='+locale;
 const request=useGuideRequest('/api/community/'+path,CourseQuestResponseSchema);
 const [saved,setSaved]=useState<ReturnType<typeof CourseQuestResponseSchema.parse>|null>(null),[busy,setBusy]=useState(''),[error,setError]=useState(''),[observed,setObserved]=useState<Record<string,boolean>>({});
 const quest=saved??request.value;
 async function check(stepId:string,method:'manual'|'location'){
  if(!quest||!member.session?.user)return;
  setBusy(stepId);setError('');
  try{
   let position:{lat:number;lng:number;accuracy:number;capturedAt:number}|undefined;
   if(method==='location'){
    if(!navigator.geolocation)throw Error('location-not-confirmed');
    position=await new Promise((resolve,reject)=>navigator.geolocation.getCurrentPosition(p=>resolve({lat:p.coords.latitude,lng:p.coords.longitude,accuracy:p.coords.accuracy,capturedAt:p.timestamp}),()=>reject(Error('location-not-confirmed')),{enableHighAccuracy:true,maximumAge:0,timeout:10000}));
   }
   setSaved(CourseQuestResponseSchema.parse(await memberApi(path,'POST',{version:quest.version,stepId,observed:true,method,...position?{position}:{}},member.session.csrf)));
  }catch(e){const code=e instanceof Error?e.message:'';setError(code==='course-quest-changed'?copy.changed:communityError(code,locale));if(code==='course-quest-changed'){setSaved(null);request.retry();}}finally{setBusy('');}
 }
 return <section className="course-quest" data-testid="course-quest" id="course-quest">
  <header><div><p className="eyebrow blue">DALLABUSAN / QUEST</p><h2>{copy.title}</h2><p>{copy.intro}</p></div><CourseBadge id={course.id} title={course.title} earned={Boolean(quest?.badge)} locale={locale}/></header>
  {error&&<p role="alert">{error}</p>}{request.error?<p role="alert">{c.failed}<button onClick={request.retry}>{c.retry}</button></p>:!quest?<p role="status">{c.loading}</p>:<>
   <p role="status">{copy.progress} · {quest.progress.length} / {quest.steps.length}</p>
   {!member.session?.user&&<a className="quest-entry" href={'/account?'+new URLSearchParams({returnTo:'course:'+course.id,locale})} onClick={e=>{if(!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.altKey){e.preventDefault();onNavigate('/account?returnTo='+encodeURIComponent('course:'+course.id));}}}>{c.loginHint} →</a>}
   {member.session?.user?.demo&&<p role="note">{c.manualRecord}</p>}
   <ol>{quest.steps.map((step,index)=>{
    const done=quest.progress.find(row=>row.stepId===step.id),previous=quest.steps.slice(0,index).every(before=>quest.progress.some(row=>row.stepId===before.id));
    return <li key={step.id} data-testid="course-quest-mission"><span className="quest-number">{String(index+1).padStart(2,'0')}</span><div><h3>{step.name}</h3><p>{copy.mission}</p>
     {done?<p className="course-quest-done">✓ {done.method==='location'?c.locationRecord:c.manualRecord}</p>:null}
     {member.session?.user&&<><label className="community-check"><input type="checkbox" checked={Boolean(observed[step.id])} onChange={e=>setObserved(old=>({...old,[step.id]:e.target.checked}))}/>{copy.observed}</label><div className="community-actions">
      <button disabled={Boolean(busy)||!previous||!observed[step.id]||done?.method==='location'} onClick={()=>void check(step.id,'location')}>{busy===step.id?c.loading:c.location}</button>
      <button disabled={Boolean(busy)||!previous||!observed[step.id]||Boolean(done)} onClick={()=>void check(step.id,'manual')}>{c.manual}</button>
     </div>{!previous&&<small>{c.previous}</small>}</>}
    </div></li>;
   })}</ol>
   <aside className="course-quest-earned" data-testid="course-quest-badge"><CourseBadge id={course.id} title={course.title} earned={Boolean(quest.badge)} locale={locale}/><div><h3>{copy.badge} · {course.title}</h3><p>{quest.badge?copy.earned:copy.locked}</p>{quest.badge&&<p>{quest.badge.method==='location'?c.locationRecord:c.manualRecord}</p>}</div></aside>
   <p className="guide-note">{c.locationNote}</p>
  </>}
 </section>;
}
export function CourseQuest(props:{course:Course;locale:Locale;onNavigate:(path:string)=>void}){const member=useMember();return <Missions key={props.course.id+props.locale+(member.session?.user?.id??'guest')} {...props}/>;}
