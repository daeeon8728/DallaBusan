import {useState,type MouseEvent} from 'react';
import {CourseCategorySchema,CourseModeSchema,type Locale} from '@trip-fit/domain';
import {getCourseCopy} from '../i18n/courses.js';
import {getCourseMapCopy} from '../i18n/course-map.js';
import {discoveryCopy} from './copy.js';
import {fitChoices,fitPath,VisitBandSchema} from './fit.js';
import {myJourneyCopy} from '../i18n/my-journey.js';
import {BadgeMark} from '../community/BadgeMark.js';
import {tripKitCopy} from '../i18n/trip-kit.js';
import '../builder/trip-kit.css';
import {diaryCopy} from '../i18n/diary.js';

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
export function DiscoveryHero({locale,onNavigate,title}:{title?:string}&Props){
 const c=discoveryCopy(locale),journey=myJourneyCopy(locale);
 const go=(path:string)=>(e:MouseEvent<HTMLAnchorElement>)=>{
   if(!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.altKey){e.preventDefault();onNavigate(path);}
 };
 const places=[
  {slug:'gamcheon',title:['감천문화마을','Gamcheon Culture Village','甘川文化村','甘川文化村','甘川文化村'][['ko','en','ja','zh-CN','zh-TW'].indexOf(locale)]??'Gamcheon Culture Village',path:'/build-your-day?preset=gamcheon'},
  {slug:'gwangalli',title:['광안리','Gwangalli','広安里','广安里','廣安里'][['ko','en','ja','zh-CN','zh-TW'].indexOf(locale)]??'Gwangalli',path:'/places/gwangalli'},
  {slug:'haeundae',title:['해운대','Haeundae','海雲台','海云台','海雲台'][['ko','en','ja','zh-CN','zh-TW'].indexOf(locale)]??'Haeundae',path:'/places/busan-373'},
  {slug:'haedong',title:['해동용궁사','Haedong Yonggungsa','海東龍宮寺','海东龙宫寺','海東龍宮寺'][['ko','en','ja','zh-CN','zh-TW'].indexOf(locale)]??'Haedong Yonggungsa',path:'/places/busan-261'},
  {slug:'songdo',title:['송도해변','Songdo Beach','松島海水浴場','松岛海水浴场','松島海水浴場'][['ko','en','ja','zh-CN','zh-TW'].indexOf(locale)]??'Songdo Beach',path:'/places/busan-286'},
 ];
 const popularLabel=({ko:'인기 장소',en:'Explore popular places',ja:'人気スポット', 'zh-CN':'热门地点','zh-TW':'熱門地點'} as const)[locale];
 return <><div className="discovery-hero" data-testid="discovery-hero">
   <div className="discovery-hero-photo"/>
   <div className="discovery-hero-content">
     <p className="discovery-kicker">DALLABUSAN</p><h1>{title||c.title}</h1><p>{c.intro}</p>
     <div className="discovery-actions">
       <a className="hero-walk" data-testid="home-walk" href={'/build-your-day?locale='+locale} onClick={go('/build-your-day')}>{journey.build} ↗</a>
       <a data-testid="home-quest" href={'/quests/choryang?locale='+locale} onClick={go('/quests/choryang')}>{c.questAction} →</a>
     </div>
     <p className="discovery-access">{journey.intro}</p><small>{c.access}</small>
   </div>
   <span className="discovery-photo-caption">GAMCHEON · BUSAN</span>
 </div><nav className="popular-place-links" aria-label={popularLabel} data-testid="popular-place-links"><span>{popularLabel}</span>{places.map(place=><a key={place.slug} data-testid={'popular-'+place.slug} href={place.path+(place.path.includes('?')?'&':'?')+'locale='+locale} onClick={go(place.path)}>{place.title}<span aria-hidden="true"> ↗</span></a>)}</nav><a className="home-mobile-cta" href={'/build-your-day?locale='+locale} onClick={go('/build-your-day')}>{journey.build} <span aria-hidden="true">→</span></a></>;
}
export function DiscoveryBenefits({locale,onNavigate}:Props){
 const c=discoveryCopy(locale),kit=tripKitCopy(locale),diary=diaryCopy(locale);
 const items=[{title:c.one,text:c.oneText,path:'/build-your-day',icon:'↗'},{title:c.two,text:c.twoText,path:'/courses?mode=walking',icon:'↝'},{title:c.three,text:c.threeText,path:'/build-your-day',icon:'◇'}];
 return <><section className="discovery-benefits" aria-label={c.why} data-testid="discovery-benefits">
   {items.map(item=><a key={item.title} href={item.path+(item.path.includes('?')?'&':'?')+'locale='+locale} onClick={e=>{if(!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.altKey){e.preventDefault();onNavigate(item.path);}}}>
     <span className="benefit-icon" aria-hidden="true">{item.icon}</span><div><strong>{item.title}</strong><p>{item.text}</p></div>
   </a>)}
 </section><section className="travel-kit-home" data-testid="home-trip-kit"><div><strong>{kit.title}</strong><p>{kit.share} · {kit.offline} · {kit.help} · {kit.break} · {kit.postcard}</p></div><a href={'/build-your-day?locale='+locale} onClick={e=>{if(!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.altKey){e.preventDefault();onNavigate('/build-your-day');}}}>{myJourneyCopy(locale).build} ↗</a></section><section className="travel-kit-home" data-testid="home-diary"><div><strong>{diary.title}</strong><p>{diary.intro}</p></div><a href={'/travel-diary?locale='+locale} onClick={e=>{if(!e.ctrlKey&&!e.metaKey){e.preventDefault();onNavigate('/travel-diary');}}}>{diary.title} →</a></section></>;
}
export function QuestSpotlight({locale,onNavigate}:Props){const c=discoveryCopy(locale);return <section className="quest-spotlight" data-testid="quest-spotlight"><div className="quest-spotlight-mark"><BadgeMark earned={false}/><span>CHORYANG<br/>EXPLORER</span></div><div><p className="discovery-kicker">CHORYANG</p><h2>{c.quest}</h2><p>{c.questText}</p></div><a href={'/quests/choryang?locale='+locale} onClick={e=>{if(!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.altKey){e.preventDefault();onNavigate('/quests/choryang');}}}>{c.questAction} →</a></section>;}
