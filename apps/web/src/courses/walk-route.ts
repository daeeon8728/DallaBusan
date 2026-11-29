import {z} from 'zod';
import type {CoursePoint} from '@trip-fit/domain';

const position = z.tuple([z.number().min(128).max(130), z.number().min(34).max(36)])
  .transform(([lng,lat]): [number,number] => [lat,lng]);
const step = z.object({
  mode:z.literal('walking'), name:z.string(), distance:z.number().nonnegative(),
  maneuver:z.object({type:z.string(),modifier:z.string().optional()}),
  geometry:z.object({type:z.literal('LineString'),coordinates:z.array(position).min(2)})
});
const legSchema = z.object({distance:z.number().nonnegative(),duration:z.number().nonnegative(),steps:z.array(step).min(1)});
const result = z.object({code:z.literal('Ok'),routes:z.array(z.object({legs:z.array(legSchema).length(1)})).min(1),
  waypoints:z.array(z.object({distance:z.number().nonnegative().max(100)})).length(2)});
export type WalkLeg=z.infer<typeof legSchema>;
const cache=new Map<string,WalkLeg>();
let nextRequestAt=0;

export async function fetchWalk(from:CoursePoint,to:CoursePoint,signal:AbortSignal){
  const key=[from,to].map(p=>p.lng+','+p.lat).join(';');
  const cached=cache.get(key);
  if(cached)return cached;
  // The FOSSGIS foot graph is selected by routed-foot, including its /driving URL suffix.
  const delay=Math.max(0,nextRequestAt-Date.now());
  nextRequestAt=Date.now()+delay+1100;
  if(delay)await new Promise(resolve=>setTimeout(resolve,delay));
  signal.throwIfAborted();
  const url='https://routing.openstreetmap.de/routed-foot/route/v1/driving/'+key+'?steps=true&geometries=geojson&overview=false';
  const response=await fetch(url,{signal:AbortSignal.any([signal,AbortSignal.timeout(20000)]),credentials:'omit'});
  if(!response.ok)throw Error('Walking route unavailable');
  const route=result.parse(await response.json()).routes[0]?.legs[0];
  if(!route)throw Error('Missing walking leg');
  if(cache.size>=40)cache.delete(cache.keys().next().value??'');
  cache.set(key,route);
  return route;
}
