import type {Course} from '@trip-fit/domain';
import {DiarySchema,emptyDiary,mergeVisits,appendGps,type Diary,type DiaryVisit} from './model.js';
import {readDiary,writeDiary,type DiaryData,type PhotoChange} from './db.js';
type Port={read:()=>Promise<DiaryData>;write:(expected:number,d:Diary,p:PhotoChange[])=>Promise<number>};
export function createDiaryStore(owner:string,port:Port={read:()=>readDiary(owner),write:(r,d,p)=>writeDiary(owner,r,d,p)}){
 let snapshot:{diary:Diary;photos:Record<string,string>;ready:boolean;error:string}={diary:emptyDiary(),photos:{},ready:false,error:''},queue=Promise.resolve(),live=true,loadVersion=0;
 const listeners=new Set<()=>void>(),emit=()=>{for(const l of listeners)l();};
 function update(change:(d:Diary)=>Diary,photos:PhotoChange[]=[]):Promise<boolean>{
  let result=false;queue=queue.then(async()=>{
   if(!live||!snapshot.ready)return;
   try{const next=DiarySchema.parse(change(structuredClone(snapshot.diary)));if(JSON.stringify(next)===JSON.stringify(snapshot.diary)&&!photos.length){result=true;return;}
    const revision=await port.write(snapshot.diary.revision,next,photos);if(!live)return;
    const map={...snapshot.photos};for(const p of photos){if(p.data===null)delete map[p.id];else map[p.id]=p.data;}
    snapshot={diary:{...next,revision},photos:map,ready:true,error:''};result=true;
   }catch(e){snapshot={...snapshot,error:e instanceof Error?e.message:'storage'};}emit();
  });return queue.then(()=>result);
 }
 return{subscribe(fn:()=>void){listeners.add(fn);return()=>{listeners.delete(fn);};},getSnapshot:()=>snapshot,
  async load(){live=true;const version=++loadVersion;try{const data=await port.read();if(live&&version===loadVersion){snapshot={...data,ready:true,error:''};emit();}}catch{if(live&&version===loadVersion){snapshot={...snapshot,error:'storage'};emit();}}},
  close(){live=false;loadVersion++;},update,
  addCourse:(course:Course,visits:DiaryVisit[])=>update(d=>mergeVisits(d,course,visits)),
  point:(input:unknown,now:number)=>update(d=>appendGps(d,input,now)),
 };
}
