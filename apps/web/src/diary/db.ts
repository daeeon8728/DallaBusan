import {DiarySchema,PhotoSchema,emptyDiary,type Diary} from './model.js';
export type DiaryData={diary:Diary;photos:Record<string,string>};
export type PhotoChange={id:string;data:string|null};
let database:Promise<IDBDatabase>|null=null;
function open(){
 if(!database)database=new Promise((resolve,reject)=>{
  const r=indexedDB.open('dallabusan-travel-diary-v1',1);
  r.onupgradeneeded=()=>{r.result.createObjectStore('diaries');r.result.createObjectStore('photos');};
  r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(Error('storage'));r.onblocked=()=>reject(Error('storage'));
 });return database;
}
export async function readDiary(owner:string):Promise<DiaryData>{
 const db=await open();return new Promise((resolve,reject)=>{
  const tx=db.transaction(['diaries','photos'],'readonly'),doc=tx.objectStore('diaries').get(owner),photos=tx.objectStore('photos').getAll(IDBKeyRange.bound(owner+'/',owner+'/\uffff'));
  tx.oncomplete=()=>{try{const map:Record<string,string>={};for(const row of photos.result){if(typeof row==='object'&&row&&typeof row.id==='string')map[row.id]=PhotoSchema.parse(row.data);}resolve({diary:doc.result?DiarySchema.parse(doc.result):emptyDiary(),photos:map});}catch{reject(Error('storage'));}};
  tx.onerror=()=>reject(Error('storage'));
 });
}
export async function writeDiary(owner:string,expected:number,diary:Diary,changes:PhotoChange[]=[]):Promise<number>{
 for(const p of changes)if(p.data!==null)PhotoSchema.parse(p.data);
 const db=await open();return new Promise((resolve,reject)=>{
  const tx=db.transaction(['diaries','photos'],'readwrite'),docs=tx.objectStore('diaries'),r=docs.get(owner);let conflict=false;
  r.onsuccess=()=>{const current=DiarySchema.safeParse(r.result??emptyDiary());if(!current.success||current.data.revision!==expected){conflict=true;tx.abort();return;}docs.put({...diary,revision:expected+1},owner);for(const p of changes){if(p.data===null)tx.objectStore('photos').delete(owner+'/'+p.id);else tx.objectStore('photos').put({id:p.id,data:PhotoSchema.parse(p.data)},owner+'/'+p.id);}};
  tx.oncomplete=()=>resolve(expected+1);tx.onabort=()=>reject(Error(conflict?'conflict':'storage'));tx.onerror=()=>reject(Error('storage'));
 });
}
