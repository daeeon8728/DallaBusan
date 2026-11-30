import {lazy,Suspense,useState} from 'react';
import {z} from 'zod';
import {mapPlaceQuery,type Course,type Locale,type BuilderPlace} from '@trip-fit/domain';
import {getMapLinkCopy} from '../i18n/map-links.js';
import {useGuideRequest} from '../hooks/useGuideRequest.js';
import {useMember,memberApi} from '../community/session.js';
import {communityCopy,communityError} from '../community/copy.js';
import {myJourneyCopy} from '../i18n/my-journey.js';
import {BadgeMark} from '../community/BadgeMark.js';
import {DEPARTURE_KEY,restoreDeparture,type Departure} from './departure.js';
import {StartPicker} from './StartPicker.js';
import {TripKit} from './TripKit.js';
import {DiaryCapture} from '../diary/DiaryCapture.js';
const WalkGuide=lazy(()=>import('../courses/WalkGuide.js'));
const Visits=z.object({steps:z.array(z.object({id:z.string(),method:z.enum(['location','manual']),completedAt:z.string()}))});
type JourneyProps={course:Course;locale:Locale;onNavigate:(s:string)=>void;places:BuilderPlace[];onInsert:(after:string,place:BuilderPlace)=>boolean};
export function MyJourney(props:JourneyProps){
 const member=useMember();
 return <Journey key={member.session?.user?.id??'guest'} {...props}/>;
}
function Journey({course,locale,onNavigate,places:catalogPlaces,onInsert}:JourneyProps){
 const c=myJourneyCopy(locale),common=communityCopy(locale),member=useMember();
 const places=course.steps.map(s=>s.kind+':'+s.id).join(',');
 const request=useGuideRequest('/api/community/journey?'+new URLSearchParams({places}),Visits);
 const [attempt,setAttempt]=useState(0),[departure,setDeparture]=useState<Departure|null>(restoreDeparture);
 const [routing,setRouting]=useState(()=>Boolean(departure)),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const [remembered,setRemembered]=useState(()=>Boolean(departure));
 const [savedVisit,setSavedVisit]=useState(''),[storageFailed,setStorageFailed]=useState(false);
 const start=departure?.coordinates??null,startName=departure?.name??'',startAddress=departure?.address??'';
 function pickStart(point:Course['steps'][number]['coordinates'],name='',address=''){
   if(!point)return;
   const next:Departure={version:1,coordinates:point,name:name||c.selected,address};
   setDeparture(next);setRouting(Boolean(name));setStorageFailed(false);setRemembered(Boolean(name));
   try{if(name)sessionStorage.setItem(DEPARTURE_KEY,JSON.stringify(next));else sessionStorage.removeItem(DEPARTURE_KEY);}
   catch{setStorageFailed(true);setRemembered(false);}
 }
 function clearStart(){
   setDeparture(null);setRouting(false);setStorageFailed(false);setRemembered(false);
   try{sessionStorage.removeItem(DEPARTURE_KEY);}catch{setStorageFailed(true);setRemembered(false);}
 }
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
     setSavedVisit(target.name);request.retry();setAttempt(n=>n+1);
   }catch(e){setError(communityError(e instanceof Error?e.message:'',locale));}
   finally{setBusy(false);}
 }
 const startStop={...first,id:'custom-start',name:startName||c.selected,originalName:null,address:startAddress||null,coordinates:start};
 return <section className="my-journey" data-testid="my-journey" id="my-journey">
   <h2>{c.title}</h2><p>{c.order}</p><p>{c.first} · {first.name}</p>
   <p role="status">{c.records} · {visits.length} / {course.steps.length}</p>
   {!member.session?.user&&<a href={'/account?returnTo=day&locale='+locale} onClick={e=>{if(!e.ctrlKey&&!e.metaKey){e.preventDefault();onNavigate('/account?returnTo=day');}}}>{c.login} →</a>}
   {member.session?.user&&request.error&&<p role="alert">{common.failed}<button onClick={request.retry}>{common.retry}</button></p>}
   {active>=0&&<>
     <h3>{active+1}. {target.name}</h3>
     {active===0&&first.coordinates&&<><StartPicker locale={locale} first={first.coordinates} point={start} pointName={startName} pointAddress={startAddress} onPick={pickStart}/>
       <p>{c.privacy}</p>{start&&<>{remembered&&<small>{c.remember}</small>}<button onClick={clearStart}>{c.clear}</button></>}{storageFailed&&<p role="status">{c.storage}</p>}<button disabled={!start} onClick={()=>setRouting(true)}>{c.show}</button>{start&&<a target="_blank" rel="noopener noreferrer" href={'https://www.google.com/maps/dir/?'+new URLSearchParams({api:'1',origin:start.lat+','+start.lng,destination:mapPlaceQuery(first.originalName??first.name,first.address),travelmode:'transit'})}>Google Maps · {getMapLinkCopy(locale).transit} ↗</a>}
       {routing&&start&&<Suspense fallback={<p role="status">{common.loading}</p>}><WalkGuide key={JSON.stringify([start,first.coordinates])} course={{steps:[startStop,first]}} locale={locale} activeSegment={0}/></Suspense>}
     </>}
     {active>0&&<Suspense fallback={<p role="status">{common.loading}</p>}><WalkGuide key={places+attempt} course={course} locale={locale} activeSegment={active-1}/></Suspense>}
     {error&&<p role="alert">{error}</p>}
     <div className="walk-actions"><button disabled={busy||request.pending} onClick={()=>void check('location')}>{c.check}</button><button disabled={busy||request.pending} onClick={()=>void check('manual')}>{c.manual}</button></div>
   </>}
   {savedVisit&&!request.pending&&<aside className="visit-saved" role="status"><strong>{c.saved} · {savedVisit}</strong>{active>=0&&<p><a href="#my-journey">{c.continueWalk} → {target.name}</a></p>}</aside>}
   <ol>{course.steps.map(s=>{const done=visits.find(v=>v.id===s.kind+':'+s.id);return <li key={s.kind+':'+s.id}>{s.name}{done&&<strong> · {done.method==='location'?common.locationRecord:common.manualRecord}</strong>}</li>;})}</ol>
   {active<0&&<div className="quest-earned" data-testid="my-route-badge"><BadgeMark earned/><h3>{c.complete}</h3><p>{visits.every(v=>v.method==='location')?common.locationRecord:common.manualRecord}</p></div>}
   <DiaryCapture course={course} locale={locale} visits={visits} onNavigate={onNavigate} pending={request.pending||Boolean(request.error)}/>
   <TripKit course={course} locale={locale} target={active<0?null:target} visits={visits} places={catalogPlaces} onInsert={onInsert} recordsNotice={!member.session?common.loading:member.session.user?(request.pending?common.loading:request.error?common.failed:''):''}/>
 </section>;
}
