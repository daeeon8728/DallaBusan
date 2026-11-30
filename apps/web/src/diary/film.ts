import type {Locale} from '@trip-fit/domain';
import {diaryCopy} from '../i18n/diary.js';
import {busanDate,diaryDays,dayNumber,dayStats,type Diary,type GpsPoint} from './model.js';
import {filmScenes,type Scene} from './film-plan.js';
export {filmScenes} from './film-plan.js';
export function filmMime(){if(typeof MediaRecorder==='undefined')return null;return ['video/mp4;codecs=avc1.42E01E','video/mp4','video/webm;codecs=vp9','video/webm;codecs=vp8','video/webm'].find(type=>MediaRecorder.isTypeSupported(type))??null;}
function text(ctx:CanvasRenderingContext2D,value:string,x:number,y:number,width:number,size:number,max=3){
 ctx.font='bold '+size+'px sans-serif';let row='',line=0;
 for(const char of Array.from(value)){if(ctx.measureText(row+char).width>width&&row){if(line===max-1){row=row.slice(0,-1)+'…';break;}ctx.fillText(row,x,y+line*size*1.3);line++;row='';}row+=char;}ctx.fillText(row,x,y+line*size*1.3);
}
function fallbackProjection(points:GpsPoint[]){
 // Mercator coordinates preserve the relative shape without inventing a road map.
 const values=points.map(p=>({x:p.lng*Math.PI/180,y:Math.log(Math.tan(Math.PI/4+p.lat*Math.PI/360))}));
 const minX=Math.min(...values.map(p=>p.x)),maxX=Math.max(...values.map(p=>p.x)),minY=Math.min(...values.map(p=>p.y)),maxY=Math.max(...values.map(p=>p.y));
 const scale=Math.min(580/Math.max(.00001,maxX-minX),580/Math.max(.00001,maxY-minY));
 return new Map(points.map((p,i)=>{const v=values[i];return[p.lng+','+p.lat,{x:360+(v?v.x-(maxX+minX)/2:0)*scale,y:360-(v?v.y-(maxY+minY)/2:0)*scale}];}));
}
export async function createFilm(diary:Diary,photos:Record<string,string>,locale:Locale,day:string,signal:AbortSignal,onProgress:(value:number)=>void){
 const mime=filmMime();if(!mime)throw Error('unsupported');const scenes=filmScenes(diary,day);if(!scenes.length)throw Error('empty');
 const c=diaryCopy(locale),canvas=document.createElement('canvas');canvas.width=720;canvas.height=1280;const ctx=canvas.getContext('2d');if(!ctx)throw Error('unsupported');
 const points=diary.points.filter(p=>!day||busanDate(p.at)===day),map=points.length?await(await import('./film-map.js')).filmMap(points,signal):null;
 const projection=map?.projection??fallbackProjection(points),images=new Map<string,HTMLImageElement>();
 for(const scene of scenes){const entry=scene.entry;if(entry&&photos[entry.id]){const image=new Image();image.src=photos[entry.id]??'';await image.decode();images.set(entry.id,image);signal.throwIfAborted();}}
 const firstDay=diaryDays(diary)[0]??'',km=(metres:number)=>new Intl.NumberFormat(locale,{maximumFractionDigits:2}).format(metres/1000)+' km';
 function draw(scene:Scene,progress:number){
  if(!ctx)return;ctx.globalAlpha=1;ctx.fillStyle='#f5f4e9';ctx.fillRect(0,0,720,1280);ctx.fillStyle='#123f45';ctx.fillRect(0,0,720,220);ctx.fillStyle='#bdded2';text(ctx,'DALLABUSAN / MY JOURNEY',44,65,640,22,1);ctx.fillStyle='white';text(ctx,scene.date?'Day '+dayNumber(firstDay,scene.date)+' · '+scene.date:diary.title,44,122,632,34,2);
  if(scene.kind==='intro'||scene.kind==='day'){
   ctx.fillStyle='#133e43';text(ctx,scene.kind==='day'?'Day '+dayNumber(firstDay,scene.date):'MY BUSAN',44,435,632,76,2);text(ctx,scene.kind==='day'?scene.date:diary.title,44,620,632,36,3);ctx.fillStyle='#538678';ctx.fillRect(44,800,632*progress,8);
  }
  if(scene.kind==='trail'){
   if(map)ctx.drawImage(map.canvas,0,280,720,720);else{ctx.fillStyle='#e3ede5';ctx.fillRect(0,280,720,720);ctx.strokeStyle='#c8dbcf';ctx.lineWidth=1;for(let n=0;n<720;n+=60){ctx.beginPath();ctx.moveTo(n,280);ctx.lineTo(n,1000);ctx.moveTo(0,n+280);ctx.lineTo(720,n+280);ctx.stroke();}}
   const dayPoints=points.filter(p=>busanDate(p.at)===scene.date),count=Math.max(1,Math.ceil(dayPoints.length*progress));ctx.strokeStyle='#08765f';ctx.lineWidth=7;ctx.lineJoin='round';ctx.beginPath();let last:GpsPoint|undefined;
   for(const p of dayPoints.slice(0,count)){const xy=projection.get(p.lng+','+p.lat);if(!xy)continue;if(last&&last.segment===p.segment&&p.at-last.at<=120000)ctx.lineTo(xy.x,xy.y+280);else ctx.moveTo(xy.x,xy.y+280);last=p;}ctx.stroke();const end=dayPoints[count-1],xy=end?projection.get(end.lng+','+end.lat):null;if(xy){ctx.fillStyle='#d37937';ctx.beginPath();ctx.arc(xy.x,xy.y+280,11,0,Math.PI*2);ctx.fill();}
   ctx.fillStyle='#173f44';text(ctx,c.trail,44,1060,632,32,2);text(ctx,km(dayStats(diary,scene.date).metres),44,1150,632,34,1);ctx.font='16px sans-serif';ctx.fillText(map?'© OpenStreetMap contributors · OpenFreeMap':'GPS · '+c.gaps,24,1250,670);
  }
  if(scene.kind==='photo'&&scene.entry){
   const e=scene.entry,image=images.get(e.id);if(image){const scale=Math.max(720/image.naturalWidth,740/image.naturalHeight),w=image.naturalWidth*scale,h=image.naturalHeight*scale;ctx.save();ctx.beginPath();ctx.rect(0,230,720,740);ctx.clip();ctx.drawImage(image,(720-w)/2,230+(740-h)/2,w,h);ctx.restore();}else{ctx.fillStyle='#d8e8df';ctx.fillRect(0,230,720,740);ctx.fillStyle='#1b6158';text(ctx,e.name,44,510,632,48,5);}
   ctx.fillStyle='#173f44';text(ctx,e.name,40,1020,640,30,2);ctx.font='20px sans-serif';ctx.fillText(e.method==='location'?c.location:c.manual,40,1120,640);text(ctx,e.note,40,1180,640,22,2);
  }
  if(scene.kind==='end'){
   const stats=dayStats(diary,day||undefined);ctx.fillStyle='#143f45';text(ctx,'MY BUSAN / '+c.distance,44,355,632,32,2);text(ctx,km(stats.metres),44,500,632,72,1);
   const rows=[c.places+' · '+stats.places,c.food+' · '+stats.food,c.badges+' · '+stats.badges];rows.forEach((row,i)=>text(ctx,row,44,680+i*100,632,36,2));text(ctx,c.gaps,44,1090,632,20,5);
  }
  ctx.fillStyle='#dda870';ctx.fillRect(0,1272,720*progress,8);
 }
 const initial=scenes[0];if(!initial)throw Error('empty');draw(initial,0);
 const stream=canvas.captureStream(24),chunks:Blob[]=[];let recorder:MediaRecorder|null=null;
 try{
  recorder=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:4000000});const current=recorder;let failed=false;
  const stopped=new Promise<Blob>(resolve=>{current.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};current.onerror=()=>{failed=true;resolve(new Blob());};current.onstop=()=>resolve(new Blob(chunks,{type:current.mimeType}));});
  const total=scenes.reduce((sum,s)=>sum+s.duration,0);current.start(250);
  await new Promise<void>((resolve,reject)=>{
   let frame=0;const start=performance.now(),abort=()=>finish(Error('aborted')),visibility=()=>{if(document.hidden)finish(Error('hidden'));};
   function finish(error?:Error){cancelAnimationFrame(frame);signal.removeEventListener('abort',abort);document.removeEventListener('visibilitychange',visibility);if(error)reject(error);else resolve();}
   function tick(now:number){if(signal.aborted||document.hidden||failed){finish(Error('aborted'));return;}const elapsed=(now-start)/1000;let offset=0;for(const scene of scenes){if(elapsed<offset+scene.duration){draw(scene,Math.min(1,(elapsed-offset)/scene.duration));break;}offset+=scene.duration;}onProgress(Math.min(100,Math.floor(elapsed/total*100)));if(elapsed>=total){draw({kind:'end',date:day,entry:null,duration:3},1);finish();}else frame=requestAnimationFrame(tick);}
   signal.addEventListener('abort',abort,{once:true});document.addEventListener('visibilitychange',visibility);frame=requestAnimationFrame(tick);
  });current.stop();const blob=await stopped;signal.throwIfAborted();if(!blob.size)throw Error('empty');return{blob,extension:blob.type.includes('mp4')?'mp4':'webm',seconds:total};
 }finally{if(recorder&&recorder.state!=='inactive')recorder.stop();stream.getTracks().forEach(t=>t.stop());for(const image of images.values())image.src='';}
}
