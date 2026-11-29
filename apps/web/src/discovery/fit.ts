import {z} from 'zod';
import {CourseCategorySchema,CourseModeSchema,type CourseCategory} from '@trip-fit/domain';
export const VisitBandSchema=z.enum(['short','long']);
type FitChoices={category:CourseCategory|'';mode:'walking'|'driving'|'';visit:'short'|'long'|''};
export function fitChoices(search:string):FitChoices{const p=new URLSearchParams(search),category=CourseCategorySchema.safeParse(p.get('category')),mode=CourseModeSchema.safeParse(p.get('mode')),visit=VisitBandSchema.safeParse(p.get('visit'));return{category:category.success?category.data:'',mode:mode.success?mode.data:'',visit:visit.success?visit.data:''};}
export function fitsVisit(course:{steps:ReadonlyArray<{stayMinutes:number}>},band:string){const minutes=course.steps.reduce((sum,s)=>sum+s.stayMinutes,0);return band==='short'?minutes<=180:band==='long'?minutes>180:true;}
export function fitPath(choices:{category:CourseCategory|'';mode:'walking'|'driving'|'';visit:'short'|'long'|''}){const p=new URLSearchParams();for(const [key,value]of Object.entries(choices))if(value)p.set(key,value);return '/courses'+(p.size?'?'+p:'');}
