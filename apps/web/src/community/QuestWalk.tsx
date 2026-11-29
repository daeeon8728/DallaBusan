import {lazy,Suspense,useCallback,useEffect,useState} from 'react';
import type {Locale,Quest} from '@trip-fit/domain';
import {MapContainer} from 'react-leaflet/MapContainer';
import {CircleMarker} from 'react-leaflet/CircleMarker';
import {Tooltip} from 'react-leaflet/Tooltip';
import {EnglishBasemap} from '../courses/EnglishBasemap.js';
import {journeyCopy} from './journey-copy.js';
import {questWalkCopy} from './quest-walk-copy.js';
import 'leaflet/dist/leaflet.css';
const WalkGuide=lazy(()=>import('../courses/WalkGuide.js'));

export function QuestWalk({quest,locale,active,onPosition}:{quest:Quest;locale:Locale;active:number;onPosition:(p:GeolocationPosition|null)=>void}){
 const c=questWalkCopy(locale),step=quest.steps[active];
 const [enabled,setEnabled]=useState(false),[position,setPosition]=useState<GeolocationPosition|null>(null);
 const [failed,setFailed]=useState(false),[clock,setClock]=useState(Date.now);
 const [tileFailed,setTileFailed]=useState(false);
 const mapFailure=useCallback(()=>setTileFailed(true),[]);
 useEffect(()=>{
   if(!enabled)return;
   if(!navigator.geolocation){return;}
   const id=navigator.geolocation.watchPosition(p=>{setPosition(p);onPosition(p);setClock(Date.now());setFailed(false);},()=>{setFailed(true);setPosition(null);onPosition(null);},
     {enableHighAccuracy:true,timeout:15000,maximumAge:5000});
   const timer=setInterval(()=>setClock(Date.now()),5000);
   return ()=>{navigator.geolocation.clearWatch(id);clearInterval(timer);onPosition(null);};
 },[enabled,onPosition]);
 if(!step)return null;
 const radians=(n:number)=>n*Math.PI/180;
 const a=position?Math.sin(radians(position.coords.latitude-step.coordinates.lat)/2)**2+
   Math.cos(radians(position.coords.latitude))*Math.cos(radians(step.coordinates.lat))*
   Math.sin(radians(position.coords.longitude-step.coordinates.lng)/2)**2:0;
 const meters=position?6371000*2*Math.atan2(Math.sqrt(a),Math.sqrt(Math.max(0,1-a))):null;
 const fresh=position&&clock-position.timestamp<=60000&&position.timestamp-clock<=10000;
 const near=Boolean(enabled&&fresh&&position&&position.coords.accuracy<=40&&meters!==null&&meters<=40);
 const steps=quest.steps.map(s=>({...s,originalName:null,kind:'destination' as const}));
 return <section className="quest-walk" id="quest-walking" data-testid="quest-walk">
   <h2>{c.title}</h2>
   {active===0?<><p>{c.first} · {step.name}</p>
     <MapContainer center={[step.coordinates.lat,step.coordinates.lng]} zoom={16} className="course-map-canvas" scrollWheelZoom={false}>
       <EnglishBasemap onFailure={mapFailure}/><CircleMarker center={[step.coordinates.lat,step.coordinates.lng]} radius={9}><Tooltip permanent>{step.name}</Tooltip></CircleMarker>
     </MapContainer>{tileFailed&&<p role="status">{journeyCopy(locale).mapError}</p>}</>:<Suspense fallback={<p role="status">…</p>}><WalkGuide key={quest.version+locale} course={{steps}} locale={locale} activeSegment={active-1}/></Suspense>}
   <button onClick={()=>{setPosition(null);onPosition(null);setFailed(!navigator.geolocation);setEnabled(!enabled&&Boolean(navigator.geolocation));}} aria-pressed={enabled}>{enabled?c.stop:c.start}</button>
   <div role="status" aria-live="polite">
     {failed?c.denied:near?<strong>{c.near}</strong>:enabled&&fresh&&position&&meters!==null?<p>{c.distance} · {new Intl.NumberFormat(locale,{style:'unit',unit:'meter',maximumFractionDigits:0}).format(meters)} {position.coords.accuracy>40&&c.accuracy}</p>:null}
   </div>
   {near&&<a className="quest-arrived" href={'#mission-'+step.id}>{c.check} ↓</a>}
 </section>;
}
