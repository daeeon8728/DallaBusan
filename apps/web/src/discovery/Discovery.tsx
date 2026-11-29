import {useState,type MouseEvent} from 'react';
import {CourseCategorySchema,CourseModeSchema,type Locale} from '@trip-fit/domain';
import {getCourseCopy} from '../i18n/courses.js';
import {getCourseMapCopy} from '../i18n/course-map.js';
import {discoveryCopy} from './copy.js';
import {fitChoices,fitPath,VisitBandSchema} from './fit.js';
import {BadgeMark} from '../community/BadgeMark.js';

type Props={locale:Locale;onNavigate:(path:string)=>void};
export function FitFinder({locale,onNavigate,refine=false}:{refine?:boolean}&Props){
 const c=discoveryCopy(locale),course=getCourseCopy(locale),map=getCourseMapCopy(locale);
 const [choices,setChoices]=useState(()=>fitChoices(refine?window.location.search:''));
 return <form className={'fit-finder'+(refine?' fit-refine':'')} data-testid="fit-finder" onSubmit={e=>{e.preventDefault();onNavigate(fitPath(choices));}}>
  <label><span>{c.theme}</span><select aria-label={c.theme} value={choices.category} onChange={e=>{const parsed=CourseCategorySchema.safeParse(e.target.value);setChoices(s=>({...s,category:parsed.success?parsed.data:''}));}}><option value="">{c.any}</option>{CourseCategorySchema.options.map(k=><option key={k} value={k}>{course[k]}</option>)}</select></label>
  <label><span>{c.time}</span><select aria-label={c.time} value={choices.visit} onChange={e=>{const parsed=VisitBandSchema.safeParse(e.target.value);setChoices(s=>({...s,visit:parsed.success?parsed.data:''}));}}><option value="">{c.any}</option><option value="short">{c.short}</option><option value="long">{c.long}</option></select></label>
  <label><span>{c.move}</span><select aria-label={c.move} value={choices.mode} onChange={e=>{const parsed=CourseModeSchema.safeParse(e.target.value);setChoices(s=>({...s,mode:parsed.success?parsed.data:''}));}}><option value="">{c.any}</option><option value="walking">{map.walk}</option><option value="driving">{map.drive}</option></select></label>
  <button type="submit">{c.finder} <span aria-hidden="true">→</span></button><small>{c.note}</small>
 </form>;
}
export function DiscoveryHero({locale,onNavigate,title}:{title?:string}&Props){const c=discoveryCopy(locale);return <div className="discovery-hero" data-testid="discovery-hero"><div className="discovery-hero-photo"/><div className="discovery-hero-content"><p className="discovery-kicker">BUSAN, YOUR WAY</p><h1>{title||c.title}</h1><p>{c.intro}</p></div><FitFinder locale={locale} onNavigate={onNavigate}/><span className="discovery-photo-caption">GWANGALLI · BUSAN</span></div>;}
export function DiscoveryBenefits({locale,onNavigate}:Props){const c=discoveryCopy(locale);const go=(path:string)=>(e:MouseEvent<HTMLAnchorElement>)=>{if(!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.altKey){e.preventDefault();onNavigate(path);}};return <section className="discovery-benefits" aria-label={c.why} data-testid="discovery-benefits"><a href={'/build-your-day?locale='+locale} onClick={go('/build-your-day')}><span className="benefit-icon" aria-hidden="true">↗</span><div><strong>{c.one}</strong><p>{c.oneText}</p></div></a><a href={'/quests/choryang?locale='+locale} onClick={go('/quests/choryang')}><span className="benefit-icon" aria-hidden="true">◇</span><div><strong>{c.two}</strong><p>{c.twoText}</p></div></a><a href={'/courses?locale='+locale} onClick={go('/courses')}><span className="benefit-icon" aria-hidden="true">✎</span><div><strong>{c.three}</strong><p>{c.threeText}</p></div></a></section>;}
export function QuestSpotlight({locale,onNavigate}:Props){const c=discoveryCopy(locale);return <section className="quest-spotlight" data-testid="quest-spotlight"><div className="quest-spotlight-mark"><BadgeMark earned={false}/><span>CHORYANG<br/>EXPLORER</span></div><div><p className="discovery-kicker">DALLABUSAN QUEST / 01</p><h2>{c.quest}</h2><p>{c.questText}</p><small>{c.pilot}</small></div><a href={'/quests/choryang?locale='+locale} onClick={e=>{if(!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.altKey){e.preventDefault();onNavigate('/quests/choryang');}}}>{c.start} →</a></section>;}
