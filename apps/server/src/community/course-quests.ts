import {createHash} from 'node:crypto';
import {CourseQuestResponseSchema,type Course,type BuilderRef} from '@trip-fit/domain';
export type QuestCourse={id:string;title:string;steps:Array<Pick<Course['steps'][number],'kind'|'id'|'name'>>};
type Point={lat:number;lng:number};
export function defineCourseQuest(course:QuestCourse,resolve:(ref:BuilderRef)=>Point|null){
 const steps=course.steps.map(step=>{
  if(step.kind==='note'||!step.id)return null;
  const point=resolve({kind:step.kind,id:step.id});
  return point?{id:step.kind+':'+step.id,name:step.name,point}:null;
 });
 if(!steps.length||steps.some(s=>!s))return null;
 const resolved=steps.flatMap(step=>step?[step]:[]);
 if(new Set(resolved.map(s=>s.id)).size!==resolved.length)return null;
 const version=createHash('sha256').update(JSON.stringify({courseId:course.id,steps:resolved.map(s=>({id:s.id,point:s.point}))})).digest('hex');
 return {courseId:course.id,title:course.title,version,steps:resolved};
}
export type DefinedCourseQuest=NonNullable<ReturnType<typeof defineCourseQuest>>;
export const courseQuestStorageVersion=(quest:DefinedCourseQuest)=>'course-quest-v1:'+quest.version;
export function publicCourseQuest(quest:DefinedCourseQuest,records:Array<{stepId:string;method:'manual'|'location';completedAt:string}>){
 const progress=quest.steps.flatMap(step=>{const record=records.find(r=>r.stepId===step.id);return record?[{stepId:record.stepId,method:record.method,completedAt:record.completedAt}]:[];});
 const complete=progress.length===quest.steps.length;
 return CourseQuestResponseSchema.parse({courseId:quest.courseId,title:quest.title,version:quest.version,
  steps:quest.steps.map(({id,name})=>({id,name})),progress,
  badge:complete?{name:quest.title,method:progress.every(p=>p.method==='location')?'location':'manual',earnedAt:progress.map(p=>p.completedAt).sort().at(-1)}:null,
 });
}
