import {useCallback,useEffect,useMemo,useState} from 'react';
import {latLngBounds} from 'leaflet';
import {MapContainer} from 'react-leaflet/MapContainer';
import {Polyline} from 'react-leaflet/Polyline';
import {CircleMarker} from 'react-leaflet/CircleMarker';
import {Tooltip} from 'react-leaflet/Tooltip';
import {useMap} from 'react-leaflet/hooks';
import type {Course,Locale} from '@trip-fit/domain';
import {EnglishBasemap} from './EnglishBasemap.js';
import {fetchWalk,type WalkLeg} from './walk-route.js';
import {walkCopy} from '../i18n/walk.js';
import 'leaflet/dist/leaflet.css';

type Point=[number,number];
type Stop=Pick<Course['steps'][number],'name'|'originalName'|'address'|'coordinates'|'kind'|'id'>;

function Camera({path,focus}:{path:Point[];focus:Point|null}){
 const map=useMap();
 useEffect(()=>{
   if(focus)map.setView(focus,17,{animate:false});
   else map.fitBounds(latLngBounds(path),{padding:[28,28],maxZoom:17,animate:false});
 },[map,path,focus]);
 return null;
}
function instruction(step:WalkLeg['steps'][number],copy:ReturnType<typeof walkCopy>){
 const {type,modifier}=step.maneuver;
 if(type==='depart')return copy.depart;
 if(type==='arrive')return copy.arrive;
 switch(modifier){
   case 'uturn':return copy.uturn;
   case 'sharp left':return copy.sharpLeft;
   case 'sharp right':return copy.sharpRight;
   case 'slight left':return copy.slightLeft;
   case 'slight right':return copy.slightRight;
   case 'left':return type==='fork'?copy.keepLeft:copy.left;
   case 'right':return type==='fork'?copy.keepRight:copy.right;
   default:return copy.straight;
 }
}
function LegMap({leg,locale,number}:{leg:WalkLeg;locale:Locale;number:number}){
 const c=walkCopy(locale);
 const path=useMemo(()=>leg.steps.flatMap(step=>step.geometry.coordinates),[leg]);
 const [focus,setFocus]=useState<Point|null>(null);
 const [location,setLocation]=useState<Point|null>(null);
 const [tracking,setTracking]=useState(false);
 const [geoError,setGeoError]=useState(false);
 const [tileError,setTileError]=useState(false);
 const onTileError=useCallback(()=>setTileError(true),[]);
 useEffect(()=>{
   if(!tracking||!navigator.geolocation)return;
   let active=true,firstFix=true;
   const id=navigator.geolocation.watchPosition(pos=>{
     if(!active)return;
     const point:Point=[pos.coords.latitude,pos.coords.longitude];
     setLocation(point);
     if(firstFix){setFocus(point);firstFix=false;}
   },()=>{if(active){setGeoError(true);setTracking(false);setLocation(null);}},
   {enableHighAccuracy:true,timeout:15000,maximumAge:10000});
   return ()=>{active=false;navigator.geolocation.clearWatch(id);};
 },[tracking]);
 const fmt=(value:number,unit:'meter'|'kilometer'|'minute')=>new Intl.NumberFormat(locale,{style:'unit',unit,unitDisplay:'short',maximumFractionDigits:1}).format(value);
 const distance=(meters:number)=>meters<1000?fmt(Math.round(meters),'meter'):fmt(meters/1000,'kilometer');
 return <>
   <p><strong>{distance(leg.distance)}</strong> · {c.estimate} {fmt(Math.max(1,Math.round(leg.duration/60)),'minute')}</p>
   <MapContainer center={path[0]} zoom={15} className="course-map-canvas" scrollWheelZoom={false}>
     <EnglishBasemap onFailure={onTileError}/><Camera path={path} focus={focus}/>
     <Polyline positions={path} pathOptions={{color:'#075e71',weight:6}}/>
     {[path[0],path.at(-1)].map((point,i)=>point&&<CircleMarker key={i} center={point} radius={8} pathOptions={{fillColor:'white',fillOpacity:1,color:'#075e71'}}><Tooltip permanent direction="top">{number+i}</Tooltip></CircleMarker>)}
     {location&&<CircleMarker center={location} radius={7} pathOptions={{color:'white',fillColor:'#2674ec',fillOpacity:1}}><Tooltip>{c.locate}</Tooltip></CircleMarker>}
     {focus&&!tracking&&<CircleMarker center={focus} radius={5} pathOptions={{color:'#c14e17'}}/>}
   </MapContainer>
   {tileError&&<p role="status">{c.tileError}</p>}
   <div className="walk-actions"><button onClick={()=>setFocus(null)}>{c.fit}</button>
   <button aria-pressed={tracking} onClick={()=>{
     setGeoError(!navigator.geolocation);
     if(tracking){setTracking(false);setLocation(null);setFocus(null);}
     else setTracking(Boolean(navigator.geolocation));
   }}>{c.locate}</button></div>
   {geoError&&<p role="status">{c.noLocation}</p>}
   <details><summary>{c.title} ({leg.steps.length})</summary>
     <ol className="walk-instructions">{leg.steps.map((step,i)=><li key={i}><button onClick={()=>setFocus(step.geometry.coordinates[0]??null)}>{instruction(step,c)} {step.name} · {distance(step.distance)}</button></li>)}</ol>
   </details>
 </>;
}
function Segment({from,to,locale,index}:{from:Stop;to:Stop;locale:Locale;index:number}){
 const c=walkCopy(locale);
 const [leg,setLeg]=useState<WalkLeg|null>(null),[failed,setFailed]=useState(false),[attempt,setAttempt]=useState(0);
 const a=from.coordinates,b=to.coordinates;
 useEffect(()=>{
   if(!a||!b)return;
   const controller=new AbortController();
   fetchWalk(a,b,controller.signal).then(value=>{if(!controller.signal.aborted)setLeg(value);})
     .catch(()=>{if(!controller.signal.aborted)setFailed(true);});
   return ()=>controller.abort();
 },[a,b,attempt]);
 return <>
   <h3>{from.name} → {to.name}</h3>
   {leg?<LegMap leg={leg} locale={locale} number={index+1}/>:failed||!a||!b?<p role="status">{c.error} {a&&b&&<button onClick={()=>{setFailed(false);setAttempt(n=>n+1);}}>{c.retry}</button>}</p>:<p role="status">{c.loading}</p>}
   <details className="walk-local"><summary>{c.show}</summary><p lang="ko">여기로 걸어가고 싶은데, 어느 쪽으로 가면 될까요?</p><strong>{to.originalName||to.name}</strong>{to.address&&<p>{to.address}</p>}</details>
 </>;
}
export default function WalkGuide({course,locale,activeSegment}:{course:{steps:Stop[]};locale:Locale;activeSegment?:number}){
 const itinerary=JSON.stringify(course.steps.map(s=>[s.kind,s.id,s.coordinates?.lat,s.coordinates?.lng]));
 const storageKey='dallabusan.walk.current.v1';
 const [storedIndex,setIndex]=useState(()=>{
   try{
     const saved=JSON.parse(localStorage.getItem(storageKey)??'null');
     if(saved?.itinerary===itinerary&&Number.isInteger(saved.index)&&saved.index>=0&&saved.index<course.steps.length-1)return Number(saved.index);
   }catch{/* Browsing without storage still supports the walk. */}
   return 0;
 });
 function move(next:number){
   setIndex(next);
   try{localStorage.setItem(storageKey,JSON.stringify({itinerary,index:next}));}catch{/* Storage is optional. */}
 }
 const index=activeSegment??storedIndex;
 const c=walkCopy(locale),from=course.steps[index],to=course.steps[index+1];
 if(!from||!to)return null;
 return <section className="walk-guide" data-testid="walk-guide">
   {activeSegment===undefined&&<nav className="walk-actions" aria-label={c.title}><button disabled={!index} onClick={()=>move(index-1)}>← {c.prev}</button><strong>{index+1} / {course.steps.length-1}</strong><button disabled={index+2>=course.steps.length} onClick={()=>move(index+1)}>{c.next} →</button></nav>}
   <Segment key={index} from={from} to={to} locale={locale} index={index}/>
   <small><a href="https://routing.openstreetmap.de/about.html">OSRM / FOSSGIS</a> · <a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a> · <a href="https://www.openstreetmap.org/fixthemap">Fix the map</a></small>
 </section>;
}
