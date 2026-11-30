import type {Locale} from '@trip-fit/domain';
import {useDiary} from './context.js';
import {diaryCopy} from '../i18n/diary.js';
export function DiaryDock({locale,onNavigate}:{locale:Locale;onNavigate:(path:string)=>void}){
 const d=useDiary(),c=diaryCopy(locale);if(!d.recording)return null;
 return <aside className="diary-dock" data-testid="diary-dock"><strong>● {d.paused?c.paused:c.recording}</strong><span>{c.points} · {d.data.diary.points.length}</span><button onClick={d.stop}>{c.stop}</button><a href={'/travel-diary?locale='+locale} onClick={e=>{if(!e.ctrlKey&&!e.metaKey){e.preventDefault();onNavigate('/travel-diary');}}}>{c.title} →</a></aside>;
}
