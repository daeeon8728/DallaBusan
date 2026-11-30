import {it,expect} from 'vitest';
import {emptyDiary,appendGps,gpsDistance,diaryDays,BackupSchema} from '../../apps/web/src/diary/model.js';
import {createDiaryStore} from '../../apps/web/src/diary/store.js';
import {filmScenes} from '../../apps/web/src/diary/film-plan.js';
it('keeps real GPS segments apart and rejects inaccurate, stale and impossible samples',()=>{
 const now=Date.now(),segment=crypto.randomUUID(),point={lat:35.1,lng:129.03,accuracy:5,at:now-20000,segment};
 let d=appendGps(emptyDiary(),point,now);d=appendGps(d,{...point,lat:35.101,at:now-10000},now);
 expect(gpsDistance(d.points)).toBeGreaterThan(100);
 for(const invalid of [{...point,accuracy:200,at:now},{...point,at:now-100000},{...point,lat:36,at:now}])expect(appendGps(d,invalid,now)).toBe(d);
 const before=gpsDistance(d.points);d=appendGps(d,{...point,lat:35.2,at:now,segment:crypto.randomUUID()},now);expect(gpsDistance(d.points)).toBe(before);
 expect(diaryDays(d)).toHaveLength(1);expect(filmScenes(d).some(s=>s.kind==='trail')).toBe(true);
 expect(BackupSchema.safeParse({format:'dallabusan-diary-v1',diary:d,photos:{bad:'data:image/svg+xml,x'}}).success).toBe(false);
});
it('serializes local saves and preserves data on storage conflicts',async()=>{
 let revision=0;const store=createDiaryStore('test',{read:async()=>({diary:emptyDiary(),photos:{}}),write:async(expected)=>{if(expected!==revision)throw Error('conflict');return ++revision;}});
 await store.load();await Promise.all([store.update(d=>({...d,title:'Day one'})),store.update(d=>({...d,title:'Day two'}))]);expect(store.getSnapshot().diary.title).toBe('Day two');expect(revision).toBe(2);
 revision++;expect(await store.update(d=>({...d,title:'Must not overwrite'}))).toBe(false);expect(store.getSnapshot().diary.title).toBe('Day two');expect(store.getSnapshot().error).toBe('conflict');
});
