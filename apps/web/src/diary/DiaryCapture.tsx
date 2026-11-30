import {useState} from 'react';
import type {Course,Locale} from '@trip-fit/domain';
import {useDiary} from './context.js';
import type {DiaryVisit} from './model.js';
import {diaryCopy} from '../i18n/diary.js';
export function DiaryCapture({course,locale,visits,onNavigate,pending}:{course:Course;locale:Locale;visits:DiaryVisit[];onNavigate:(path:string)=>void;pending:boolean}){
 const diary=useDiary(),c=diaryCopy(locale),[saved,setSaved]=useState(false),[busy,setBusy]=useState(false);
 return <aside className="diary-capture" data-testid="diary-capture"><h3>{c.title}</h3><p>{c.intro}</p><button disabled={!diary.owner||!diary.data.ready||!visits.length||busy||pending} onClick={()=>{setBusy(true);void diary.store.addCourse(course,visits).then(ok=>{setSaved(ok);setBusy(false);});}}>{c.collect}</button>{!diary.owner&&<p>{c.login}</p>}{saved&&<p role="status">{c.collected}</p>}{diary.data.error&&<p role="alert">{diary.data.error==='conflict'?c.conflict:c.storage}</p>}<a href={'/travel-diary?locale='+locale} onClick={e=>{if(!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.altKey){e.preventDefault();onNavigate('/travel-diary');}}}>{c.title} →</a></aside>;
}
