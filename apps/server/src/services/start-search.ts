import {z} from 'zod';
import {StartSearchResponseSchema,type Locale} from '@trip-fit/domain';
import type {loadStartSearchConfig} from '../config/start-search.js';
const properties=z.object({
 osm_type:z.string(),osm_id:z.number(),name:z.string().optional(),
 housenumber:z.string().optional(),street:z.string().optional(),locality:z.string().optional(),
 district:z.string().optional(),city:z.string().optional(),state:z.string().optional(),
 country:z.string().optional(),osm_value:z.string().optional(),type:z.string().optional()
});
const responseSchema=z.object({features:z.array(z.object({
 properties,geometry:z.object({type:z.literal('Point'),coordinates:z.tuple([z.number(),z.number()])})
})).max(20)});
export class SearchBusy extends Error {}
export function createStartSearchService(config:ReturnType<typeof loadStartSearchConfig>,fetcher:typeof fetch=fetch,clock=Date.now){
 type Result=ReturnType<typeof StartSearchResponseSchema.parse>;
 const cache=new Map<string,{value:Result;expires:number}>();
 let busy=false,nextAt=0;
 return {async search(q:string,locale:Locale):Promise<Result>{
   const language=locale==='ko'?'default':'en',key=language+'|'+q.normalize('NFKC').toLocaleLowerCase();
   const saved=cache.get(key);
   if(saved&&saved.expires>clock())return saved.value;
   if(busy||clock()<nextAt)throw new SearchBusy();
   busy=true;nextAt=clock()+1100;
   try{
     const url=new URL(config.endpoint);
     url.search=new URLSearchParams({q,lang:language,limit:'5',countrycode:'KR',bbox:'128.7,34.8,129.4,35.5'}).toString();
     const response=await fetcher(url,{headers:{'User-Agent':config.userAgent,Accept:'application/json'},signal:AbortSignal.timeout(10000),redirect:'error'});
     if(!response.ok)throw Error('Place search unavailable');
     const data=responseSchema.parse(await response.json());
     const results=data.features.flatMap(feature=>{
       const p=feature.properties,[lng,lat]=feature.geometry.coordinates;
       if(lat<34.8||lat>35.5||lng<128.7||lng>129.4)return [];
       const address=[p.housenumber,p.street,p.locality,p.district,p.city,p.state,p.country].filter(Boolean).join(', ');
       if(!p.name&&!address)return [];
       return [{id:p.osm_type+':'+p.osm_id,name:p.name||address,address,
         kind:p.osm_value==='street'||p.type==='street'?'street' as const:p.housenumber?'address' as const:'place' as const,
         coordinates:{lat,lng}}];
     });
     const value=StartSearchResponseSchema.parse({results});
     if(cache.size>=200)cache.delete(cache.keys().next().value??'');
     cache.set(key,{value,expires:clock()+86400000});
     return value;
   }finally{busy=false;}
 }};
}
