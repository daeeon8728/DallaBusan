import {useEffect,useMemo,useState,useSyncExternalStore,type ReactNode} from 'react';
import {useMember} from '../community/session.js';
import {createDiaryStore} from './store.js';
import {DiaryContext} from './context.js';
import {MAX_POINTS} from './model.js';
export function DiaryProvider({children}:{children:ReactNode}){
 const member=useMember(),owner=member.session?.user?.id??null;
 const store=useMemo(()=>createDiaryStore(owner??'guest'),[owner]),data=useSyncExternalStore(store.subscribe,store.getSnapshot);
 const [intent,setIntent]=useState<{owner:string|null;enabled:boolean}>({owner:null,enabled:false}),[paused,setPaused]=useState(false),[gpsStatus,setGpsStatus]=useState<'waiting'|'good'|'error'|'limit'>('waiting');
 const recording=intent.enabled&&intent.owner===owner&&Boolean(owner);
 useEffect(()=>{if(owner)void store.load();return()=>store.close();},[owner,store]);
 function start(){if(!owner||!data.ready||data.error)return;setGpsStatus('waiting');setPaused(false);setIntent({owner,enabled:true});}
 function stop(){setIntent({owner,enabled:false});setPaused(false);}
 useEffect(()=>{
  if(!recording)return;
  let watch:number|null=null,closed=false,segment=crypto.randomUUID();
  function clear(){if(watch!==null){navigator.geolocation.clearWatch(watch);watch=null;}}
  function begin(){
   if(closed||document.hidden)return;
   if(!navigator.geolocation){setGpsStatus('error');setIntent({owner,enabled:false});return;}
   segment=crypto.randomUUID();
   watch=navigator.geolocation.watchPosition(position=>{
    if(closed||document.hidden)return;
    if(position.coords.accuracy>50){setGpsStatus('waiting');return;}
    const input={lat:position.coords.latitude,lng:position.coords.longitude,at:position.timestamp,accuracy:position.coords.accuracy,segment};
    void store.point(input,Date.now()).then(ok=>{if(closed)return;if(!ok){setIntent({owner,enabled:false});return;}if(store.getSnapshot().diary.points.length>=MAX_POINTS){setGpsStatus('limit');setIntent({owner,enabled:false});}else setGpsStatus('good');});
   },error=>{if(closed)return;setGpsStatus('error');if(error.code===1)setIntent({owner,enabled:false});},{enableHighAccuracy:true,maximumAge:0,timeout:20000});
  }
  function visibility(){clear();setPaused(document.hidden);if(!document.hidden)begin();}
  begin();document.addEventListener('visibilitychange',visibility);
  return()=>{closed=true;clear();document.removeEventListener('visibilitychange',visibility);};
 },[recording,owner,store]);
 return <DiaryContext.Provider value={{store,data,recording,paused,gpsStatus,start,stop,owner}}>{children}</DiaryContext.Provider>;
}
