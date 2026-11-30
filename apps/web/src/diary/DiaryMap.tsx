import {useEffect,useState,useCallback} from 'react';
import {latLngBounds} from 'leaflet';
import {MapContainer} from 'react-leaflet/MapContainer';
import {Polyline} from 'react-leaflet/Polyline';
import {useMap} from 'react-leaflet/hooks';
import {EnglishBasemap} from '../courses/EnglishBasemap.js';
import type {GpsPoint} from './model.js';
import 'leaflet/dist/leaflet.css';
function Camera({points}:{points:GpsPoint[]}){const map=useMap();useEffect(()=>{map.fitBounds(latLngBounds(points.map(p=>[p.lat,p.lng])),{padding:[24,24],maxZoom:16});},[map,points]);return null;}
export default function DiaryMap({points}:{points:GpsPoint[]}){
 const [failed,setFailed]=useState(false);const fail=useCallback(()=>setFailed(true),[]),first=points[0];if(!first)return null;
 const segments:[number,number][][]=[];let last:GpsPoint|undefined;
 for(const p of points){if(!last||last.segment!==p.segment||p.at-last.at>120000)segments.push([]);segments.at(-1)?.push([p.lat,p.lng]);last=p;}
 return <div data-testid="diary-map"><MapContainer center={[first.lat,first.lng]} zoom={13} className="course-map-canvas" scrollWheelZoom={false}><EnglishBasemap onFailure={fail}/><Camera points={points}/>{segments.map((line,i)=><Polyline key={i} positions={line} pathOptions={{color:'#08745e',weight:5}}/>)}</MapContainer>{failed&&<small>GPS · © OpenStreetMap contributors · OpenFreeMap</small>}</div>;
}
