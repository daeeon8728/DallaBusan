import {lazy,Suspense,useState} from 'react';
import {z} from 'zod';
import {mapPlaceQuery,type Course,type Locale} from '@trip-fit/domain';
import {getMapLinkCopy} from '../i18n/map-links.js';
import {useGuideRequest} from '../hooks/useGuideRequest.js';
import {useMember,memberApi} from '../community/session.js';
import {communityCopy,communityError} from '../community/copy.js';
import {myJourneyCopy} from '../i18n/my-journey.js';
import {BadgeMark} from '../community/BadgeMark.js';
import {StartPicker} from './StartPicker.js';
const WalkGuide=lazy(()=>import('../courses/WalkGuide.js'));
const Visits=z.object({steps:z.array(z.object({id:z.string(),method:z.enum(['location','manual']),completedAt:z.string()}))});
export function MyJourney({course,locale,onNavigate}:{course:Course;locale:Locale;onNavigate:(s:string)=>void}){
 const member=useMember();
 return <Journey key={member.session?.user?.id??'guest'} course={course} locale={locale} onNavigate={onNavigate}/>;
}
function Journey({course,locale,onNavigate}:{course:Course;locale:Locale;onNavigate:(s:string)=>void}){
 const c=myJourneyCopy(locale),common=communityCopy(locale),member=useMember();
 const places=course.steps.map(s=>s.kind+':'+s.id).join(',');
 const request=useGuideRequest('/api/community/journey?'+new URLSearchParams({places}),Visits);
 const [attempt,setAttempt]=useState(0),[start,setStart]=useState<Course['steps'][number]['coordinates']>(null);
 const [startName,setStartName]=useState(''),[startAddress,setStartAddress]=useState('');
 const [routing,setRouting]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const visits=member.session?.user?request.value?.steps??[]:[];
 const active=course.steps.findIndex(step=>!visits.some(v=>v.id===step.kind+':'+step.id));
 const target=course.steps[active<0?0:active],first=course.steps[0];
 if(!target||!first)return null;
 async function check(method:'location'|'manual'){
   if(!target)return;
   if(!member.session?.user){onNavigate('/account?returnTo=day');return;}
   setBusy(true);setError('');
   try{
     let position:{lat:number;lng:number;accuracy:number;capturedAt:number}|undefined;
     if(method==='location'){
       if(!navigator.geolocation)throw Error('location-not-confirmed');
       position=await new Promise((resolve,reject)=>navigator.geolocation.getCurrentPosition(p=>resolve({lat:p.coords.latitude,lng:p.coords.longitude,accuracy:p.coords.accuracy,capturedAt:p.timestamp}),()=>reject(Error('location-not-confirmed')),{enableHighAccuracy:true,maximumAge:0,timeout:15000}));
     }
     await memberApi('journey?'+new URLSearchParams({places}),'POST',{id:target.kind+':'+target.id,method,...position?{position}:{}},member.session.csrf);
     request.retry();setAttempt(n=>n+1);
   }catch(e){setError(communityError(e instanceof Error?e.message:'',locale));}
   finally{setBusy(false);}
 }
 const startStop={...first,id:'custom-start',name:startName||c.selected,originalName:null,address:startAddress||null,coordinates:start};
 return <section className="my-journey" data-testid="my-journey">
   <h2>{c.title}</h2><p>{c.order}</p><p>{c.first} · {first.name}</p>
   <p role="status">{c.records} · {visits.length} / {course.steps.length}</p>
   {!member.session?.user&&<a href={'/account?returnTo=day&locale='+locale} onClick={e=>{if(!e.ctrlKey&&!e.metaKey){e.preventDefault();onNavigate('/account?returnTo=day');}}}>{c.login} →</a>}
   {member.session?.user&&request.error&&<p role="alert">{common.failed}<button onClick={request.retry}>{common.retry}</button></p>}
   {active>=0&&<>
     <h3>{active+1}. {target.name}</h3>
     {active===0&&first.coordinates&&<><StartPicker locale={locale} first={first.coordinates} point={start} pointName={startName} pointAddress={startAddress} onPick={(p,name='',address='')=>{setStart(p);setStartName(name);setStartAddress(address);setRouting(Boolean(name));}}/>
       <p>{c.privacy}</p><button disabled={!start} onClick={()=>setRouting(true)}>{c.show}</button>{start&&<a target="_blank" rel="noopener noreferrer" href={'https://www.google.com/maps/dir/?'+new URLSearchParams({api:'1',origin:start.lat+','+start.lng,destination:mapPlaceQuery(first.originalName??first.name,first.address),travelmode:'transit'})}>Google Maps · {getMapLinkCopy(locale).transit} ↗</a>}
       {routing&&start&&<Suspense fallback={<p role="status">{common.loading}</p>}><WalkGuide key={JSON.stringify([start,first.coordinates])} course={{steps:[startStop,first]}} locale={locale} activeSegment={0}/></Suspense>}
     </>}
     {active>0&&<Suspense fallback={<p role="status">{common.loading}</p>}><WalkGuide key={places+attempt} course={course} locale={locale} activeSegment={active-1}/></Suspense>}
     {error&&<p role="alert">{error}</p>}
     <div className="walk-actions"><button disabled={busy||request.pending} onClick={()=>void check('location')}>{c.check}</button><button disabled={busy||request.pending} onClick={()=>void check('manual')}>{c.manual}</button></div>
   </>}
   <ol>{course.steps.map((s,i)=>{const done=visits.find(v=>v.id===s.kind+':'+s.id);return <li key={s.kind+':'+s.id}>{i+1}. {s.name}{done&&<strong> · {done.method==='location'?common.locationRecord:common.manualRecord}</strong>}</li>;})}</ol>
   {active<0&&<div className="quest-earned" data-testid="my-route-badge"><BadgeMark earned/><h3>{c.complete}</h3><p>{visits.every(v=>v.method==='location')?common.locationRecord:common.manualRecord}</p></div>}
 </section>;
}
