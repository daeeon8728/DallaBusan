import {useCallback,useEffect,useState} from 'react';
import {MapContainer} from 'react-leaflet/MapContainer';
import {Marker} from 'react-leaflet/Marker';
import {useMap,useMapEvents} from 'react-leaflet/hooks';
import {divIcon} from 'leaflet';
import {EnglishBasemap} from '../courses/EnglishBasemap.js';
import {StartSearch} from './StartSearch.js';
import {walkCopy} from '../i18n/walk.js';
import {myJourneyCopy} from '../i18n/my-journey.js';
import type {CoursePoint,Locale} from '@trip-fit/domain';
import 'leaflet/dist/leaflet.css';
const pin=divIcon({className:'course-map-pin',html:'<span>●</span>',iconSize:[36,36],iconAnchor:[18,36]});
function SelectPoint({point,onPick}:{point:CoursePoint|null;onPick:(p:CoursePoint)=>void}){
 const map=useMap();
 useMapEvents({click:e=>onPick({lat:e.latlng.lat,lng:e.latlng.lng})});
 useEffect(()=>{if(point)map.setView([point.lat,point.lng],16,{animate:false});},[map,point]);
 return point?<Marker position={[point.lat,point.lng]} icon={pin}/>:null;
}
export function StartPicker({locale,first,onPick,point,pointName,pointAddress}:{locale:Locale;first:CoursePoint;onPick:(p:CoursePoint,name?:string,address?:string)=>void;point:CoursePoint|null;pointName:string;pointAddress:string}){
 const c=myJourneyCopy(locale),[error,setError]=useState(false),[mapError,setMapError]=useState(false);
 const [expanded,setExpanded]=useState(()=>!point);
 const mapFailure=useCallback(()=>setMapError(true),[]);
 function locate(){
   if(!navigator.geolocation){setError(true);return;}
   navigator.geolocation.getCurrentPosition(p=>{onPick({lat:p.coords.latitude,lng:p.coords.longitude});setError(false);},()=>setError(true),{enableHighAccuracy:true,timeout:15000,maximumAge:0});
 }
 return <><details className="journey-start" open={expanded} onToggle={e=>setExpanded(e.currentTarget.open)}>
   <summary>{c.start}</summary><StartSearch key={locale} locale={locale} onSelect={result=>{onPick(result.coordinates,result.name,result.address);setExpanded(false);}}/><p>{c.pick}</p><button onClick={locate}>{c.locate}</button>
   {error&&<p role="status">{c.error}</p>}
   <MapContainer center={[first.lat,first.lng]} zoom={13} className="course-map-canvas" scrollWheelZoom={false}>
     <EnglishBasemap onFailure={mapFailure}/><SelectPoint point={point} onPick={onPick}/>
   </MapContainer>{mapError&&<p role="status">{walkCopy(locale).tileError}</p>}
   </details>{point&&<div className="selected-start" role="status"><strong>{pointName||c.selected}</strong>{pointAddress&&<p>{pointAddress}</p>}<small>{point.lat.toFixed(5)}, {point.lng.toFixed(5)}</small></div>}</>;
}
