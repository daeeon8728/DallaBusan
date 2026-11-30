import {createContext,useContext} from 'react';
import type {createDiaryStore} from './store.js';
type Store=ReturnType<typeof createDiaryStore>;
export const DiaryContext=createContext<{store:Store;data:ReturnType<Store['getSnapshot']>;recording:boolean;paused:boolean;gpsStatus:'waiting'|'good'|'error'|'limit';start:()=>void;stop:()=>void;owner:string|null}|null>(null);
export function useDiary(){const value=useContext(DiaryContext);if(!value)throw Error('DiaryProvider missing');return value;}
