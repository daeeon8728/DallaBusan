import {z} from 'zod';
import {CoursePointSchema} from '@trip-fit/domain';
export const DEPARTURE_KEY='dallabusan.departure.v1';
const DepartureSchema=z.strictObject({version:z.literal(1),coordinates:CoursePointSchema,name:z.string().min(1).max(500),address:z.string().max(2000)});
export type Departure=z.infer<typeof DepartureSchema>;
type StorageReader={getItem:(key:string)=>string|null};
export function readDeparture(storage:StorageReader):Departure|null{
 try{return DepartureSchema.parse(JSON.parse(storage.getItem(DEPARTURE_KEY)??'null'));}
 catch{return null;}
}
export function restoreDeparture(){
 try{return readDeparture(window.sessionStorage);}
 catch{return null;}
}
