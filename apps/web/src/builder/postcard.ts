import type {Course,Locale} from '@trip-fit/domain';
import {tripKitCopy} from '../i18n/trip-kit.js';
import type {VisitRecord} from './trip-kit-model.js';

function lines(ctx:CanvasRenderingContext2D,text:string,x:number,y:number,width:number,lineHeight:number,max=3){
 let row='',count=0;
 for(const char of Array.from(text)){
  if(ctx.measureText(row+char).width>width&&row){if(count===max-1){row=row.slice(0,-1)+'…';break;}ctx.fillText(row,x,y+count*lineHeight);count++;row='';}
  row+=char;
 }
 ctx.fillText(row,x,y+count*lineHeight);
}
export async function makePostcard(course:Course,locale:Locale,visits:VisitRecord[],caption:string):Promise<Blob>{
 const c=tripKitCopy(locale),canvas=document.createElement('canvas');canvas.width=1080;canvas.height=430+course.steps.length*180;
 const ctx=canvas.getContext('2d');if(!ctx)throw Error('canvas-unavailable');
 const visited=course.steps.filter(s=>visits.some(v=>v.id===s.kind+':'+s.id)).length;
 ctx.fillStyle='#f4f5eb';ctx.fillRect(0,0,1080,canvas.height);ctx.fillStyle='#123c42';ctx.fillRect(0,0,1080,285);
 ctx.fillStyle='#b6dacf';ctx.font='bold 28px sans-serif';ctx.fillText('DALLABUSAN / YOUR DAY, YOUR WAY',64,70);
 ctx.fillStyle='#ffffff';ctx.font='bold 44px sans-serif';lines(ctx,visited?c.postcardVisited:c.postcardPlanned,64,138,950,54,2);
 ctx.font='28px sans-serif';ctx.fillStyle='#d5e9df';ctx.fillText(c.recorded+' · '+visited+' / '+course.steps.length,64,245);
 course.steps.forEach((s,i)=>{
  const y=350+i*180,visit=visits.find(v=>v.id===s.kind+':'+s.id);
  ctx.fillStyle=visit?'#167362':'#e0e9df';ctx.beginPath();ctx.arc(94,y+8,30,0,Math.PI*2);ctx.fill();
  ctx.fillStyle=visit?'#ffffff':'#123c42';ctx.font='bold 26px sans-serif';ctx.fillText(String(i+1),i>=9?77:86,y+17);
  ctx.fillStyle='#123c42';ctx.font='bold 32px sans-serif';lines(ctx,s.name,150,y,860,42,2);
  ctx.font='24px sans-serif';ctx.fillStyle='#45625d';lines(ctx,visit?visit.method==='location'?c.location:c.manual:c.planned,150,y+95,860,32,2);
 });
 ctx.fillStyle='#123c42';ctx.font='26px sans-serif';lines(ctx,caption.trim().slice(0,80),64,canvas.height-92,950,36,2);
 return new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(Error('image-failed')),'image/png'));
}
export function saveFile(blob:Blob,name:string){
 const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),10000);
}
