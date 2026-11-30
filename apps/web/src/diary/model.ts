import {z} from 'zod';
import {BuilderRefSchema,CoursePointSchema,builderDistanceKm,type Course} from '@trip-fit/domain';
export const MAX_ENTRIES=40,MAX_POINTS=6000;
const DateOnly=z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(s=>{const n=Date.parse(s+'T00:00:00Z');return Number.isFinite(n)&&new Date(n).toISOString().slice(0,10)===s;});
export const GpsPointSchema=CoursePointSchema.extend({at:z.number().int().nonnegative(),accuracy:z.number().min(0).max(50),segment:z.string().uuid()});
export type GpsPoint=z.infer<typeof GpsPointSchema>;
const EntrySchema=z.strictObject({id:z.string().uuid(),ref:BuilderRefSchema,name:z.string().min(1).max(500),originalName:z.string().max(500).nullable(),address:z.string().max(2000).nullable(),coordinates:CoursePointSchema.nullable(),date:DateOnly,completedAt:z.iso.datetime(),method:z.enum(['manual','location']),note:z.string().max(160),included:z.boolean()});
export type DiaryEntry=z.infer<typeof EntrySchema>;
const BadgeSchema=z.strictObject({key:z.string().max(2000),date:DateOnly,method:z.enum(['manual','location'])});
export const DiarySchema=z.strictObject({version:z.literal(1),revision:z.number().int().nonnegative(),title:z.string().max(60),entries:z.array(EntrySchema).max(MAX_ENTRIES),points:z.array(GpsPointSchema).max(MAX_POINTS),badges:z.array(BadgeSchema).max(50)})
 .refine(d=>new Set(d.entries.map(e=>e.id)).size===d.entries.length,'Duplicate entry');
export type Diary=z.infer<typeof DiarySchema>;
export const PhotoSchema=z.string().max(350000).regex(/^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/);
export const BackupSchema=z.strictObject({format:z.literal('dallabusan-diary-v1'),diary:DiarySchema,photos:z.record(z.string().uuid(),PhotoSchema)}).refine(b=>Object.keys(b.photos).every(id=>b.diary.entries.some(e=>e.id===id)),'Unknown photo');
export type DiaryVisit={id:string;method:'manual'|'location';completedAt:string};
export function emptyDiary():Diary{return{version:1,revision:0,title:'My Busan trip',entries:[],points:[],badges:[]};}
export const busanDate=(at:number|string)=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(at));
export function mergeVisits(diary:Diary,course:Course,visits:DiaryVisit[]):Diary{
 const entries=[...diary.entries];
 for(const step of course.steps){
  const ref=BuilderRefSchema.safeParse({kind:step.kind,id:step.id}),visit=visits.find(v=>v.id===step.kind+':'+step.id);if(!ref.success||!visit)continue;
  const old=entries.find(e=>e.ref.kind===ref.data.kind&&e.ref.id===ref.data.id&&e.completedAt===visit.completedAt);
  if(old){if(visit.method==='location')old.method='location';continue;}
  entries.push({id:crypto.randomUUID(),ref:ref.data,name:step.name,originalName:step.originalName,address:step.address,coordinates:step.coordinates,date:busanDate(visit.completedAt),completedAt:visit.completedAt,method:visit.method,note:'',included:true});
 }
 const badges=[...diary.badges];
 if(course.steps.length&&course.steps.every(s=>visits.some(v=>v.id===s.kind+':'+s.id))){
  const key=course.steps.map(s=>s.kind+':'+s.id).sort().join(',');const date=visits.map(v=>busanDate(v.completedAt)).sort().at(-1);
  if(date&&!badges.some(b=>b.key===key))badges.push({key,date,method:visits.every(v=>v.method==='location')?'location':'manual'});
 }
 return DiarySchema.parse({...diary,entries,badges});
}
export function appendGps(diary:Diary,input:unknown,now:number):Diary{
 const p=GpsPointSchema.safeParse(input);if(!p.success||Math.abs(now-p.data.at)>60000||diary.points.length>=MAX_POINTS)return diary;
 const last=diary.points.at(-1),point=p.data;
 if(last){
  if(point.at<=last.at)return diary;
  const metres=builderDistanceKm(last,point)*1000,seconds=(point.at-last.at)/1000;
  if(point.segment===last.segment&&seconds<=120&&busanDate(point.at)===busanDate(last.at)){
   if(metres/seconds>100)return diary;
   else if(metres<Math.max(8,Math.min(30,(point.accuracy+last.accuracy)/2)))return diary;
  }
 }
 return {...diary,points:[...diary.points,point]};
}
export function gpsDistance(points:GpsPoint[]){return points.reduce((sum,p,i)=>{const last=points[i-1];return sum+(last&&last.segment===p.segment&&p.at-last.at<=120000?builderDistanceKm(last,p)*1000:0);},0);}
export function diaryDays(d:Diary){return [...new Set([...d.entries.filter(e=>e.included).map(e=>e.date),...d.points.map(p=>busanDate(p.at))])].sort();}
export const dayNumber=(first:string,date:string)=>Math.round((Date.parse(date)-Date.parse(first))/86400000)+1;
export function dayStats(d:Diary,date?:string){const entries=d.entries.filter(e=>e.included&&(!date||e.date===date)),points=d.points.filter(p=>!date||busanDate(p.at)===date);return{places:entries.filter(e=>e.ref.kind==='destination').length,food:entries.filter(e=>e.ref.kind==='food').length,badges:d.badges.filter(b=>!date||b.date===date).length,metres:gpsDistance(points),points:points.length};}
