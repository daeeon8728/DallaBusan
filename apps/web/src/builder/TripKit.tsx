import {useEffect,useRef,useState} from 'react';
import {builderPlaceKey,type Course,type Locale,type BuilderPlace} from '@trip-fit/domain';
import {tripKitCopy} from '../i18n/trip-kit.js';
import {nearbyBreaks,pocketHtml,routeShareUrl,type VisitRecord} from './trip-kit-model.js';
import {makePostcard,saveFile} from './postcard.js';
import './trip-kit.css';

export function TripKit({course,locale,target,visits,places,onInsert,recordsNotice}:{course:Course;locale:Locale;target:Course['steps'][number]|null;visits:VisitRecord[];places:BuilderPlace[];onInsert:(after:string,place:BuilderPlace)=>boolean;recordsNotice:string}){
 const c=tripKitCopy(locale),[open,setOpen]=useState(''),[notice,setNotice]=useState(''),[caption,setCaption]=useState(''),[image,setImage]=useState<{url:string;stamp:string}|null>(null),[busy,setBusy]=useState(false),dialog=useRef<HTMLDialogElement>(null);
 useEffect(()=>()=>{if(image)URL.revokeObjectURL(image.url);},[image]);
 const stamp=JSON.stringify([locale,course.steps.map(s=>[s.kind,s.id,s.name]),visits,caption]),currentImage=image?.stamp===stamp?image.url:null;
 const url=routeShareUrl(window.location.origin,locale,course),breaks=target?nearbyBreaks(target,course,places):[];
 const features=[['share',c.share,'↗'],['offline',c.offline,'↓'],['help',c.help,'가'],['break',c.break,'＋'],['postcard',c.postcard,'▧']];
 async function copy(){if(!url)return;try{await navigator.clipboard.writeText(url);setNotice(c.copied);}catch{setNotice(c.copyFallback);}}
 async function share(){if(!url)return;try{await navigator.share({title:'DallaBusan',url});}catch(e){if(!(e instanceof DOMException&&e.name==='AbortError'))setNotice(c.copyFallback);}}
 async function postcard(){setBusy(true);setNotice('');try{setImage({url:URL.createObjectURL(await makePostcard(course,locale,visits,caption)),stamp});}catch{setNotice(c.failed);}finally{setBusy(false);}}
 return <section className="trip-kit" data-testid="trip-kit"><header><span className="eyebrow">DALLABUSAN / TRAVEL KIT</span><h3>{c.title}</h3><p>{c.intro}</p></header>
  <div className="trip-kit-tabs">{features.map(([id,title,icon])=><button key={id} aria-expanded={open===id} aria-controls={'trip-kit-'+id} onClick={()=>{setOpen(open===id?'':id??'');setNotice('');}}><span aria-hidden="true">{icon}</span>{title}</button>)}</div>
  <div id="trip-kit-share" hidden={open!=='share'} className="trip-kit-panel"><h4>{c.share}</h4><p>{c.shareNote}</p>{!url&&<p>{c.invalid}</p>}<label>{c.routeLink}<textarea readOnly value={url??''} onFocus={e=>e.target.select()}/></label><button disabled={!url} onClick={()=>void copy()}>{c.copy}</button>{typeof navigator.share==='function'&&<button disabled={!url} onClick={()=>void share()}>{c.native}</button>}</div>
  <div id="trip-kit-offline" hidden={open!=='offline'} className="trip-kit-panel"><h4>{c.offline}</h4><p>{c.offlineNote}</p>{recordsNotice&&<p>{recordsNotice}</p>}<button disabled={Boolean(recordsNotice)} onClick={()=>{try{saveFile(new Blob([pocketHtml(course,locale,visits,c)],{type:'text/html;charset=utf-8'}),'dallabusan-pocket.html');}catch{setNotice(c.failed);}}}>{c.download}</button></div>
  <div id="trip-kit-help" hidden={open!=='help'} className="trip-kit-panel"><h4>{c.help}</h4><p>{c.helpNote}</p><button disabled={!target} onClick={()=>dialog.current?.showModal()}>{c.help} ↗</button></div>
  <dialog ref={dialog} className="local-help" aria-labelledby="local-help-title"><button autoFocus onClick={()=>dialog.current?.close()}>{c.close} ×</button><h2 id="local-help-title">{c.help}</h2>{target&&<><p lang="ko" className="korean-question">실례합니다.<br/>여기로 가려면 어느 쪽으로 가야 하나요?</p><strong lang={target.originalName?'ko':locale}>{target.originalName??target.name}</strong><p>{target.address??c.noAddress}</p>{!target.originalName&&<small>{c.noOriginal}</small>}</>}</dialog>
  <div id="trip-kit-break" hidden={open!=='break'} className="trip-kit-panel"><h4>{c.break}</h4><p>{c.breakNote}</p>{target&&<p>{c.breakAnchor} · <strong>{target.name}</strong></p>}{breaks.length?breaks.map(({place,km})=><article className="break-choice" key={builderPlaceKey(place)}><strong>{place.name}</strong><p>{place.menu}</p><small>{new Intl.NumberFormat(locale,{maximumFractionDigits:1}).format(km)} km · {place.address}</small><button disabled={course.steps.length>=12} onClick={()=>{if(target)setNotice(onInsert(target.kind+':'+target.id,place)?c.inserted:c.limit);}}>{c.after}</button>{course.steps.length>=12&&<small>{c.limit}</small>}</article>):<p>{c.noBreak}</p>}</div>
  <div id="trip-kit-postcard" hidden={open!=='postcard'} className="trip-kit-panel"><h4>{c.postcard}</h4><p>{c.postcardNote}</p><label>{c.caption}<input maxLength={80} value={caption} onChange={e=>setCaption(e.target.value)}/></label>{recordsNotice&&<p>{recordsNotice}</p>}<button disabled={busy||Boolean(recordsNotice)} onClick={()=>void postcard()}>{c.make}</button>{currentImage&&!recordsNotice&&<><img src={currentImage} alt={c.imageAlt}/><a className="trip-kit-download" href={currentImage} download="dallabusan-postcard.png">{c.saveImage} ↓</a></>}</div>
  {notice&&<p role="status">{notice}</p>}
 </section>;
}
