import {BuilderRefsSchema,builderPlaceKey,builderDistanceKm,type BuilderRef,type BuilderPlace,type Course} from '@trip-fit/domain';

export type VisitRecord={id:string;method:'location'|'manual'};
export function sharedRoute(hash:string,places:BuilderPlace[]):BuilderRef[]|null{
 try{
  if(hash.length>2000)return null;
  const params=new URLSearchParams(hash.replace(/^#/, ''));if(params.getAll('route').length!==1)return null;
  const raw=params.get('route');
  if(!raw)return null;
  const refs=BuilderRefsSchema.parse(raw.split(',').map(key=>{const [kind,id,...rest]=key.split(':');return rest.length?{}:{kind,id};}));
  const publicKeys=new Set(places.map(builderPlaceKey));
  return refs.length&&refs.every(ref=>publicKeys.has(builderPlaceKey(ref)))?refs:null;
 }catch{return null;}
}
export function routeShareUrl(origin:string,locale:string,course:Course){
 const parsed=BuilderRefsSchema.safeParse(course.steps.map(s=>({kind:s.kind,id:s.id})));
 if(!parsed.success||!parsed.data.length)return null;
 const refs=parsed.data;
 const url=new URL('/build-your-day',origin);url.searchParams.set('locale',locale);
 url.hash=new URLSearchParams({route:refs.map(builderPlaceKey).join(',')}).toString();return url.href;
}
export function nearbyBreaks(target:Course['steps'][number],course:Course,places:BuilderPlace[]){
 const point=target.coordinates;if(!point)return [];
 const chosen=new Set(course.steps.map(s=>s.kind+':'+s.id));
 return places.flatMap(place=>{
  if(place.kind!=='food'||!place.coordinates||chosen.has(builderPlaceKey(place)))return [];
  const km=builderDistanceKm(point,place.coordinates);
  return km<=2?[{place,km}]:[];
 }).sort((a,b)=>a.km-b.km||builderPlaceKey(a.place).localeCompare(builderPlaceKey(b.place))).slice(0,3);
}
export function escapeHtml(value:string){return value.replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]??''));}
export function pocketHtml(course:Course,locale:string,visits:VisitRecord[],copy:{offline:string;offlineNote:string;planned:string;manual:string;location:string;noAddress:string}){
 const h=escapeHtml;
 return '<!doctype html><html lang="'+h(locale)+'"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'"><title>DallaBusan · '+h(copy.offline)+'</title><style>body{font:18px/1.7 system-ui,sans-serif;background:#f4f8f5;color:#133f40;max-width:700px;margin:24px auto;padding:20px}li{background:white;padding:20px;margin:16px 0;border-radius:16px;overflow-wrap:anywhere}h1{font-size:30px}small{display:block}p{white-space:pre-wrap}ol{padding-left:28px}</style><header><b>DALLABUSAN / MY BUSAN</b><h1>'+h(copy.offline)+'</h1><p>'+h(copy.offlineNote)+'</p></header><ol>'+course.steps.map(s=>{
  const visit=visits.find(v=>v.id===s.kind+':'+s.id);
  return '<li><b>'+h(s.name)+'</b>'+(s.originalName?'<p lang="ko">'+h(s.originalName)+'</p>':'')+'<p>'+h(s.address??copy.noAddress)+'</p>'+(s.coordinates?'<small>'+s.coordinates.lat.toFixed(6)+', '+s.coordinates.lng.toFixed(6)+'</small>':'')+'<small>'+h(visit?visit.method==='location'?copy.location:copy.manual:copy.planned)+'</small></li>';
 }).join('')+'</ol></html>';
}
