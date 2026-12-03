import type {Locale} from '@trip-fit/domain';
import {loungeCopy} from './lounge-copy.js';
export function LoungeEntry({locale,onNavigate,compose=false}:{locale:Locale;onNavigate:(path:string)=>void;compose?:boolean}){const path='/course-lounge'+(compose?'?compose=1':'');return <a className="lounge-entry-link" data-testid="lounge-entry" href={path+(compose?'&':'?')+'locale='+locale} onClick={e=>{if(!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.altKey){e.preventDefault();onNavigate(path);}}}>{compose?loungeCopy(locale).share:loungeCopy(locale).title}<span aria-hidden="true">↗</span></a>;}
