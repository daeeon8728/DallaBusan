import {CourseRemix} from '../discovery/CourseRemix.js';
import {FitFinder} from '../discovery/Discovery.js';
import {fitChoices,fitsVisit} from '../discovery/fit.js';
import {discoveryCopy} from '../discovery/copy.js';
import {CourseCommunity} from '../community/CourseCommunity.js';
import {CourseQuest} from '../community/CourseQuest.js';
import {courseQuestCopy} from '../community/course-quest-copy.js';
import {getMapLinkCopy} from '../i18n/map-links.js';
import {BuilderLink} from '../builder/BuilderLink.js';
import {CourseBookings} from './CourseBookings.js';
import {getFoodAssistanceCopy} from '../i18n/food-assistance.js';
import {DetailAdvertisement} from '../advertising/DetailAdvertisement.js';
import { Component,lazy,Suspense,useState,type ReactNode } from 'react';
import { mapPlaceQuery, CourseDetailSchema, CoursesResponseSchema, CourseCategorySchema, CourseModeSchema, type Course, type Locale, type PublicOffer } from '@trip-fit/domain';
import { useGuideRequest } from '../hooks/useGuideRequest.js';
import { getCourseCopy } from '../i18n/courses.js';
import { getLocalizationCopy } from '../i18n/localization.js';
import { NearbyParking } from '../Parking.js';
import {getCourseOverviewCopy} from '../i18n/course-overview.js';
import {getCourseMapCopy} from '../i18n/course-map.js';
import './courses.css';
const CourseMap=lazy(()=>import('./CourseMap.js'));
class MapBoundary extends Component<{children:ReactNode;message:string},{failed:boolean}>{
 override state={failed:false};
 static getDerivedStateFromError(){return {failed:true};}
 override render(){return this.state.failed?<p role="status">{this.props.message}</p>:this.props.children;}
}
function directions(from:Course['steps'][number],to:Course['steps'][number]){
 if(!from.coordinates||!to.coordinates)return null;
 const url=new URL('https://www.google.com/maps/dir/');
 url.search=new URLSearchParams({api:'1',origin:mapPlaceQuery(from.originalName??from.name),destination:mapPlaceQuery(to.originalName??to.name),travelmode:'transit'}).toString();return url.href;
}
function StopPhoto({image,name,missing}:{image:Course['image'];name:string;missing:string}){const[failed,setFailed]=useState(false);return image&&!failed?<figure className="course-stop-photo"><img src={image.url} alt={name} loading="lazy" onError={()=>setFailed(true)}/><figcaption>{image.credit}</figcaption></figure>:<p className="guide-note">{missing}</p>;}

export function CoursePhoto({ course, locale }: {
    course: Pick<Course,'image'|'title'>;
    locale: Locale;
}) { const [failed, setFailed] = useState(false); return <div className="course-photo">{course.image && !failed ? <img src={course.image.url} alt={course.title} loading="lazy" onError={() => setFailed(true)}/> : <div className="course-photo-fallback"><span aria-hidden="true">↗</span>{getCourseCopy(locale).noPhoto}</div>}</div>; }

/* Rich English editorial description for course pages (information-first;
   keeps text-to-commerce ratio healthy and helps search/AdSense review). */
function CourseEditorial({course}:{course:Course}){
 const stops=course.steps.map(step=>step.name);
 const food=course.steps.filter(step=>step.kind==='food').map(step=>step.name);
 const stay=course.steps.reduce((sum,step)=>sum+step.stayMinutes,0);
 const km=course.route.distanceMeters!==null?(course.route.distanceMeters/1000).toFixed(1):null;
 return <section className="course-editorial" aria-labelledby="course-editorial-title" lang="en">
  <h2 id="course-editorial-title">About this Busan course</h2>
  <p>{course.intro} This route was designed the way locals actually move through Busan: one
  neighborhood at a time, on foot where walking is the experience, and by metro or bus only for
  the long jumps between districts. Busan stretches along the coast and up into the hills, so a
  good course is mostly about order — seeing each area at the hour when it looks and feels its
  best, and never crossing the city twice in one day. The stops on this course, in sequence, are
  {' '}{stops.join(', ')}. Together they take about {stay} minutes of unhurried visiting time
  {km?<> across roughly {km} km of route</>:null}, not counting meals, coffee, and the photo
  stops you will inevitably add.</p>
  <p>Start in the morning if you can. Busan's markets, harbors, and hillside villages are at
  their most alive early, the light over the water is soft, and the famous viewpoints are still
  quiet. By midday, plan to be somewhere with shade and a seat — {food.length>0?<>this course
  builds in food stops such as {food.join(' and ')}, chosen because locals queue there, not
  because they advertise</>:'a market alley or a neighborhood restaurant where locals queue'}.
  Busan food is generous and unpretentious: pork soup, cold wheat noodles, raw fish by the
  harbor, grilled shellfish after dark. Eat where the room is full of Korean families and you
  will rarely go wrong, and remember that tipping is not customary in Korea.</p>
  <p>A few practical notes from people who walk this city every week. Wear shoes you can climb
  stairs in — Busan is a city of hills, and some of its best lanes are steep. Carry a T-money
  transport card with enough balance for the day, plus small cash for market stalls and village
  buses. In summer, walk early and late and hide from the midday humidity in cafes or the metro;
  in winter, the air is the clearest of the year but the sea wind is sharp on exposed ridges, so
  bring a windproof layer. Many stops on this course are lived-in neighborhoods, not theme
  parks: keep your voice down in residential alleys, ask before photographing people, and buy
  something small from a local shop along the way.</p>
  <p>{course.tips} If you finish with energy to spare, the best Busan evenings are simple: a
  beach walk as the Gwangan Bridge lights come on, a night market graze in Nampo, or a tent-bar
  dinner of grilled shellfish near the harbor. And if this course leaves you wanting more, our
  free guides cover the metro, the food neighborhoods, and two-to-four-day itineraries in
  depth — no booking required, just read and walk.</p>
 </section>;
}

function CourseDetail({id,locale,onNavigate,onOpen}:{id:string;locale:Locale;onNavigate:(path:string)=>void;onOpen:(offer:PublicOffer)=>void}){
 const c=getCourseCopy(locale),m=getCourseMapCopy(locale),o=getCourseOverviewCopy(locale);
 const request=useGuideRequest('/api/courses/'+encodeURIComponent(id)+'?locale='+locale,CourseDetailSchema);
 const course=request.value?.course;
 const [selected,setSelected]=useState<number|null>(null);
 const number=new Intl.NumberFormat(locale,{maximumFractionDigits:1});
 const date=(value:string)=>new Intl.DateTimeFormat(locale,{dateStyle:'medium',timeZone:'Asia/Seoul'}).format(new Date(value));
 function jumpToStop(index:number){
  setSelected(index);
  const element=document.getElementById('course-stop-'+index);
  element?.scrollIntoView({behavior:'auto',block:'start'});
  element?.focus({preventScroll:true});
 }
 return <article className="course-detail section-wrap"><a className="course-back" href={'/courses?locale='+locale} onClick={e=>{if(!e.ctrlKey&&!e.metaKey){e.preventDefault();onNavigate('/courses');}}}>← {c.back}</a>
 {request.error?<div role="alert"><h1>{c.missing}</h1><button onClick={request.retry}>{c.retry}</button></div>:!course?<p role="status">{c.loading}</p>:<>
  <header className="course-detail-hero"><div><p className="eyebrow blue">{c[course.category]} / {c.idea}</p><h1>{course.title}</h1><p className="course-lead">{course.intro}</p></div><div><CoursePhoto key={course.id} course={course} locale={locale}/>{course.image&&<details className="course-hero-credit"><summary>{c.photo}</summary><p>{course.image.credit}</p></details>}</div></header>
  <BuilderLink locale={locale} onNavigate={onNavigate} course={course.id} {...(course.origin==='curated'?{view:course.steps.reduce((sum,step)=>sum+step.stayMinutes,0)>=300?'long' as const:'short' as const}:{})}/>
  <div className="course-facts" aria-label={o.route}>
   <div><span>{o.route}</span><strong>{course.route.mode==='walking'?m.walk:m.drive} · {course.steps.length} {m.stop}</strong></div>
   <div><span>{o.visit}</span><strong>{course.steps.reduce((sum,step)=>sum+step.stayMinutes,0)} {m.minutes}</strong></div>
   <div><span>{o.travel} · {m.road}</span><strong>{course.route.status==='road-route'?Math.max(1,Math.round((course.route.durationSeconds??0)/60))+' '+m.minutes:m.reference}</strong></div>
   <div><span>{m.road}</span><strong>{course.route.distanceMeters!==null?number.format(course.route.distanceMeters/1000)+' km':'—'}</strong></div>
  </div>
  <CourseRemix course={course} locale={locale} onNavigate={onNavigate}/><section className="course-overview" aria-labelledby="course-overview-title" data-testid="course-overview"><h2 id="course-overview-title">{o.overview}</h2><p>{o.hint}</p><ol>{course.steps.map((step,i)=><li key={step.kind+':'+step.id}><button aria-pressed={selected===i} onClick={()=>jumpToStop(i)}><span className="overview-number">{String(i+1).padStart(2,'0')}</span><span><small>{i===0?o.start:i===course.steps.length-1?o.finish:step.kind==='food'?o.meal:o.place}</small><strong lang={step.locale}>{step.name}</strong><small>{step.stayMinutes} {m.minutes} · {m.stay}</small></span></button>{course.route.legs[i]&&<span className="overview-transfer">↓ {Math.max(1,Math.round(course.route.legs[i].durationSeconds/60))} {m.minutes} · {o.travel}</span>}</li>)}</ol></section>
  <CourseEditorial course={course}/><div className="course-route-layout">
   <aside className="course-map-side"><MapBoundary key={course.id+locale} message={m.routeFail}><Suspense fallback={<p role="status">{c.loading}</p>}><CourseMap course={course} locale={locale} selected={selected} onSelect={i=>setSelected(i<0?null:i)}/></Suspense></MapBoundary>{course.route.collectedAt&&<p className="guide-note">{m.date}: <time dateTime={course.route.collectedAt}>{date(course.route.collectedAt)}</time></p>}<p className="guide-note">{m.plan}</p></aside>
   <section className="course-itinerary" aria-labelledby="course-sequence-title"><h2 id="course-sequence-title">{c.sequence}</h2><ol className="course-stops">{course.steps.map((step,i)=>{
    const next=course.steps[i+1],href=next?directions(step,next):null,leg=course.route.legs[i];
    return <li id={'course-stop-'+i} tabIndex={-1} key={step.kind+':'+step.id} data-selected={selected===i?'true':undefined}><span className="course-stop-number">{String(i+1).padStart(2,'0')}</span><div className="course-stop-body"><div className="course-stop-heading"><h3 lang={step.locale}>{step.name}</h3><span>{m.stay} · {step.stayMinutes} {m.minutes}</span></div>
     <div className="course-stop-glance"><StopPhoto key={step.kind+':'+step.id} image={step.image} name={step.name} missing={c.noPhoto}/><div>{step.kind==='food'&&<p className="course-menu-preview"><strong>{m.menu}</strong><span>{step.menu??m.unknown}</span></p>}{step.address&&<p className="course-address">{step.address}</p>}<p className="course-hours-preview"><strong>{m.hours}</strong><span>{step.hours??m.unknown}</span></p></div></div>
     <details className="course-stop-expanded"><summary>{o.about}</summary>{step.contentTranslation==='machine'&&<p className="guide-note">{getLocalizationCopy(locale).machine}</p>}{locale!=='ko'&&step.originalName&&step.originalName!==step.name&&<p lang="ko">{getLocalizationCopy(locale).original}: {step.originalName}</p>}{step.description&&<p className="course-stop-description" lang={step.locale}>{step.description}</p>}<dl className="course-stop-facts">{step.kind==='food'&&<><dt>{m.menu}</dt><dd>{step.menu??m.unknown}</dd></>}<dt>{m.hours}</dt><dd>{step.hours??m.unknown}</dd><dt>{m.holidays}</dt><dd>{step.holidays??m.unknown}</dd></dl>{step.sourceCollectedAt&&<p className="guide-note">{m.sourceDate}: <time dateTime={step.sourceCollectedAt}>{date(step.sourceCollectedAt)}</time></p>}{step.sourceUrl&&<a href={step.sourceUrl} target="_blank" rel="noopener noreferrer">{c.source} ↗</a>}</details>
     <div className="course-stop-actions">{step.kind==='food'&&step.id&&<a href={'/food/'+step.id+'?'+new URLSearchParams({locale,course:course.id,help:'alternatives'})} onClick={e=>{if(!e.ctrlKey&&!e.metaKey){e.preventDefault();onNavigate('/food/'+step.id+'?'+new URLSearchParams({course:course.id,help:'alternatives'}));}}}>{getFoodAssistanceCopy(locale).alternatives} ↗</a>}{step.coordinates&&<button onClick={()=>{setSelected(i);document.querySelector('[data-testid="course-map"]')?.scrollIntoView({behavior:'auto',block:'center'});}}>{m.view}</button>}{step.href&&<a href={step.href+'?locale='+locale} onClick={e=>{if(!e.ctrlKey&&!e.metaKey){e.preventDefault();onNavigate(step.href??'/courses');}}}>{c.details} ↗</a>}</div>
     {course.category==='family'&&step.kind!=='note'&&step.id&&<NearbyParking kind={step.kind} id={step.id} locale={locale}/>}
     {href&&<div className="course-transfer"><a href={href} target="_blank" rel="noopener noreferrer">{m.directions} · {getMapLinkCopy(locale).transit} ↗</a>{leg&&<span>{number.format(leg.distanceMeters/1000)} km · {Math.max(1,Math.round(leg.durationSeconds/60))} {m.minutes} ({m.road})</span>}</div>}
    </div></li>;
   })}</ol></section>
  </div>
  <CourseQuest course={course} locale={locale} onNavigate={onNavigate}/>
  <CourseBookings id={course.id} locale={locale} onOpen={onOpen}/>
  <aside className="course-tips"><h2>{m.tips}</h2><p>{course.tips}</p>{course.category==='family'&&<p className="course-warning">{c.familyNote}</p>}</aside>
  <p className="course-warning">{c.warning}</p><p className="guide-note">{c.onward}</p>
  <aside className="course-stay-link"><div><h2>{o.stay}</h2><p>{o.stayNote}</p></div><a href={'/travel-tools?locale='+locale} onClick={e=>{if(!e.ctrlKey&&!e.metaKey){e.preventDefault();onNavigate('/travel-tools');}}}>{getCourseOverviewCopy(locale).stay} ↗</a></aside>
  <CourseCommunity target={'course:'+course.id} locale={locale} onNavigate={onNavigate}/>
  <DetailAdvertisement locale={locale} identity={'course:'+course.id}/>
 </>}
 </article>;
}
export function CoursesPage({ route, locale, onNavigate, onOpen }: {
    route: string;
    locale: Locale;
    onNavigate: (path: string) => void;
    onOpen: (offer: PublicOffer) => void;
}) {
    const c = getCourseCopy(locale);
    const slug = route.split('/')[2];
    const selected = CourseCategorySchema.safeParse(new URLSearchParams(window.location.search).get('category'));
    const category = selected.success ? selected.data : undefined;
    const request = useGuideRequest('/api/courses?locale=' + locale, CoursesResponseSchema);
    const modeValue=CourseModeSchema.safeParse(new URLSearchParams(window.location.search).get('mode'));
    const mode=modeValue.success?modeValue.data:undefined;
    const visit=fitChoices(window.location.search).visit;
    const items = request.value?.items.filter(item => (!category || item.category === category)&&(!mode||item.route.mode===mode)&&fitsVisit(item,visit)) ?? [];
    return <>{slug ? <CourseDetail key={slug + locale} id={slug} locale={locale} onNavigate={onNavigate} onOpen={onOpen}/> : <section className="courses-page section-wrap" data-testid="courses-page"><header className="courses-intro"><p className="eyebrow blue">DALLABUSAN / YOUR NEXT CHAPTER</p><h1>{c.title}</h1><p>{c.intro}</p><p className="course-warning">{c.warning}</p></header><FitFinder refine locale={locale} onNavigate={onNavigate}/><p className="guide-note">{courseQuestCopy(locale).intro}</p><a className="quest-entry" href={'/quests/choryang?locale='+locale} onClick={e=>{if(!e.ctrlKey&&!e.metaKey){e.preventDefault();onNavigate('/quests/choryang');}}}>{discoveryCopy(locale).questAction} →</a><BuilderLink locale={locale} onNavigate={onNavigate}/><div className="course-categories" role="group" aria-label={c.nav}>{[undefined, ...CourseCategorySchema.options].map(value => <a key={value ?? 'all'} href={'/courses?locale=' + locale + (value ? '&category=' + value : '')+(mode?'&mode='+mode:'')+(visit?'&visit='+visit:'')} aria-current={category === value ? 'page' : undefined} onClick={e => { if (!e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        onNavigate('/courses?' + new URLSearchParams({...(value?{category:value}:{}),...(mode?{mode}: {}),...(visit?{visit}:{})}).toString());
    } }}>{value ? c[value] : c.all}{value && request.value && <span>{request.value.counts[value]}</span>}</a>)}</div><div className="course-mode-filters" role="group" aria-label={getCourseOverviewCopy(locale).route}>{[undefined,...CourseModeSchema.options].map(value=><a key={value??'all'} href={'/courses?'+new URLSearchParams({locale,...(category?{category}:{}),...(value?{mode:value}:{}),...(visit?{visit}:{}),}).toString()} aria-current={mode===value?'page':undefined} onClick={e=>{if(!e.ctrlKey&&!e.metaKey){e.preventDefault();onNavigate('/courses?'+new URLSearchParams({...(category?{category}:{}),...(value?{mode:value}:{}),...(visit?{visit}:{}),}).toString());}}}>{value?value==='walking'?getCourseMapCopy(locale).walk:getCourseMapCopy(locale).drive:c.all}</a>)}</div>{request.error && <div className="error-notice" role="alert">{c.failed}<button onClick={request.retry}>{c.retry}</button></div>}{request.pending && <p role="status">{c.loading}</p>}<p role="status">{items.length} {c.ideas}</p>{request.value&&items.length===0&&<p className="fit-empty" role="status">{discoveryCopy(locale).empty}</p>}<div className="courses-grid" aria-busy={request.pending}>{items.map(course => <a className="course-card" data-testid="course-card" key={course.id} href={'/courses/' + course.id + '?locale=' + locale} onClick={e => { if (!e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        onNavigate('/courses/' + course.id);
    } }}><CoursePhoto course={course} locale={locale}/><div><span className="eyebrow blue">{c[course.category]}</span><h2>{course.title}</h2><p className="course-duration">{course.duration}</p><ol className="course-card-sequence">{course.steps.map((step,i)=><li key={step.kind+':'+step.id}><span>{i+1}</span><span lang={step.locale}>{step.name}</span></li>)}</ol><small>{course.route.mode==='walking'?getCourseMapCopy(locale).walk:getCourseMapCopy(locale).drive} · {course.steps.length} {getCourseMapCopy(locale).stop}{course.route.distanceMeters!==null?' · '+new Intl.NumberFormat(locale,{maximumFractionDigits:1}).format(course.route.distanceMeters/1000)+' km':''}</small><strong>{c.view} ↗</strong></div></a>)}</div></section>}</>;
}
