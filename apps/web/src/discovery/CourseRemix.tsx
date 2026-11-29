import {useState} from 'react';
import {BuilderCatalogSchema,builderPlaceKey,type Course,type Locale} from '@trip-fit/domain';
import {useGuideRequest} from '../hooks/useGuideRequest.js';
import {builderStore} from '../builder/useBuilder.js';
import {getCourseCopy} from '../i18n/courses.js';
import {discoveryCopy} from './copy.js';

function RemixChoices({course,locale,onNavigate}:{course:Course;locale:Locale;onNavigate:(path:string)=>void}){
 const c=discoveryCopy(locale),copy=getCourseCopy(locale),request=useGuideRequest('/api/course-builder?locale='+locale,BuilderCatalogSchema);
 const module=request.value?.locale===locale?request.value.modules.find(m=>m.id===course.id):undefined;
 const [removed,setRemoved]=useState<string[]>([]),[message,setMessage]=useState('');
 const refs=module?.refs.filter(ref=>!removed.includes(builderPlaceKey(ref)))??[];
 function add(){if(!module||!refs.length)return;const result=builderStore.add(refs.map(ref=>({...ref,fromModule:module.id}))),state=builderStore.getSnapshot();setMessage(result==='limit'?c.limit:state.dirty||state.problem?c.storage:result==='duplicate'?c.duplicate:c.saved);}
 return <div className="remix-choices"><p>{c.remixIntro}</p>{request.pending&&<p role="status">{copy.loading}</p>}{request.error&&<p role="alert">{copy.failed}<button onClick={request.retry}>{copy.retry}</button></p>}{!request.pending&&!request.error&&!module&&<p>{copy.missing}</p>}{module&&<><ol>{module.refs.map((ref,i)=>{const key=builderPlaceKey(ref),place=request.value?.places.find(p=>builderPlaceKey(p)===key);return <li key={key}><label><input type="checkbox" checked={!removed.includes(key)} onChange={e=>{setRemoved(s=>e.target.checked?s.filter(k=>k!==key):[...s,key]);setMessage('');}}/><span className="remix-number">{String(i+1).padStart(2,'0')}</span><span>{place?.name??ref.id}</span></label></li>;})}</ol><p className="remix-route-note">{c.routeNote}</p><div className="remix-actions"><button disabled={!refs.length} onClick={add}>{c.add} · {refs.length}</button><a href={'/build-your-day?locale='+locale} onClick={e=>{if(!e.ctrlKey&&!e.metaKey){e.preventDefault();onNavigate('/build-your-day');}}}>{c.open} →</a></div></>}{message&&<p role="status">{message}</p>}</div>;
}
export function CourseRemix(props:{course:Course;locale:Locale;onNavigate:(path:string)=>void}){const [open,setOpen]=useState(false);return <details className="course-remix" data-testid="course-remix" onToggle={e=>setOpen(e.currentTarget.open)}><summary><span><small>MAKE IT YOURS</small><strong>{discoveryCopy(props.locale).remix}</strong></span><span aria-hidden="true">＋</span></summary>{open&&<RemixChoices {...props}/>}</details>;}
