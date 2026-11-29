import {it,expect} from 'vitest';
import {readDeparture,DEPARTURE_KEY} from '../../apps/web/src/builder/departure.js';
it('restores only validated named departure data from tab storage',()=>{
 const value={version:1,name:'Chosen hotel',address:'Busan',coordinates:{lat:35.11,lng:129.04}};
 expect(readDeparture({getItem:key=>key===DEPARTURE_KEY?JSON.stringify(value):null})).toEqual(value);
 for(const raw of ['broken','null',JSON.stringify({...value,coordinates:{lat:100,lng:129}}),JSON.stringify({...value,name:''})]){
   expect(readDeparture({getItem:()=>raw})).toBeNull();
 }
 expect(readDeparture({getItem:()=>{throw Error('blocked');}})).toBeNull();
});
