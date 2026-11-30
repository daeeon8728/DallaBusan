import {diaryDays,busanDate,type Diary,type DiaryEntry} from './model.js';
export type Scene={kind:'intro'|'day'|'trail'|'photo'|'end';date:string;entry:DiaryEntry|null;duration:number};
export function filmScenes(diary:Diary,day=''){
 const days=diaryDays(diary).filter(d=>!day||d===day),scenes:Scene[]=[{kind:'intro',date:'',entry:null,duration:1.5}];
 for(const date of days){scenes.push({kind:'day',date,entry:null,duration:1});if(diary.points.some(p=>busanDate(p.at)===date))scenes.push({kind:'trail',date,entry:null,duration:3});for(const entry of diary.entries.filter(e=>e.date===date&&e.included))scenes.push({kind:'photo',date,entry,duration:2.5});}
 scenes.push({kind:'end',date:day,entry:null,duration:3});const scale=Math.min(1,60/scenes.reduce((sum,s)=>sum+s.duration,0));return days.length?scenes.map(s=>({...s,duration:s.duration*scale})):[];
}
