/// <reference types="geojson" />
import {Map as GLMap,LngLatBounds,setWorkerUrl} from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import {COURSE_MAP} from '../config/course-map.js';
import type {GpsPoint} from './model.js';
setWorkerUrl(workerUrl);
export async function filmMap(points:GpsPoint[],signal:AbortSignal){
 if(!points.length)return null;
 const host=document.createElement('div');host.style.cssText='position:fixed;left:-10000px;top:0;width:720px;height:720px';document.body.append(host);
 let map:GLMap|null=null;
 try{
  map=new GLMap({container:host,style:COURSE_MAP.style,interactive:false,attributionControl:false,pixelRatio:1,canvasContextAttributes:{preserveDrawingBuffer:true},fadeDuration:0});
  const bounds=new LngLatBounds();for(const p of points)bounds.extend([p.lng,p.lat]);map.fitBounds(bounds,{padding:70,maxZoom:16,animate:false});
  await new Promise<void>((resolve,reject)=>{
   const timeout=setTimeout(()=>done(Error('map-timeout')),12000),abort=()=>done(Error('aborted'));
   function done(error?:Error){clearTimeout(timeout);signal.removeEventListener('abort',abort);if(error)reject(error);else resolve();}
   signal.addEventListener('abort',abort,{once:true});map?.once('idle',()=>done());map?.once('error',()=>done(Error('map-unavailable')));if(signal.aborted)done(Error('aborted'));
  });signal.throwIfAborted();
  const canvas=document.createElement('canvas');canvas.width=720;canvas.height=720;const ctx=canvas.getContext('2d');if(!ctx)throw Error('canvas');ctx.drawImage(map.getCanvas(),0,0,720,720);
  const projection=new globalThis.Map<string,{x:number;y:number}>();for(const p of points)projection.set(p.lng+','+p.lat,map.project([p.lng,p.lat]));
  return {canvas,projection};
 }catch{signal.throwIfAborted();return null;}finally{map?.remove();host.remove();}
}
