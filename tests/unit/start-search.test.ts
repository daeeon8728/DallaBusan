import {it,expect,vi} from 'vitest';
import {createStartSearchService,SearchBusy} from '../../apps/server/src/services/start-search.js';
import {loadStartSearchConfig} from '../../apps/server/src/config/start-search.js';
const feature={properties:{osm_type:'W',osm_id:1,name:'Hotel A',street:'Example Road',housenumber:'20',city:'Busan'},geometry:{type:'Point',coordinates:[129.04,35.11]}};
it('validates results, bounds coordinates and caches equivalent queries',async()=>{
 const fetcher=vi.fn<typeof fetch>(async()=>Response.json({features:[feature,{...feature,geometry:{type:'Point',coordinates:[127,37]}}]}));
 const service=createStartSearchService(loadStartSearchConfig({}),fetcher);
 const data=await service.search('Hotel A','en');
 expect(data.results).toEqual([{id:'W:1',name:'Hotel A',address:'20, Example Road, Busan',kind:'address',coordinates:{lat:35.11,lng:129.04}}]);
 await service.search('hotel a','ja');expect(fetcher).toHaveBeenCalledTimes(1);
 const url=new URL(String(fetcher.mock.calls[0]?.[0]));expect(url.hostname).toBe('photon.komoot.io');expect(url.searchParams.get('bbox')).toBe('128.7,34.8,129.4,35.5');
});
it('bounds request rate and permits retry after upstream failures',async()=>{
 let now=10000;
 const fetcher=vi.fn<typeof fetch>().mockRejectedValueOnce(Error('offline')).mockResolvedValue(Response.json({features:[feature]}));
 const service=createStartSearchService(loadStartSearchConfig({}),fetcher,()=>now);
 await expect(service.search('hotel','ko')).rejects.toThrow('offline');
 await expect(service.search('hotel','ko')).rejects.toBeInstanceOf(SearchBusy);
 now+=1200;await expect(service.search('hotel','ko')).resolves.toHaveProperty('results');
 expect(new URL(String(fetcher.mock.calls[1]?.[0])).searchParams.get('lang')).toBe('default');
});
it('rejects invalid upstream schemas and unsafe endpoint configuration',async()=>{
 const service=createStartSearchService(loadStartSearchConfig({}),async()=>Response.json({features:[{...feature,geometry:{type:'Point',coordinates:['bad',35]}}]}));
 await expect(service.search('hotel','en')).rejects.toThrow();
 expect(()=>loadStartSearchConfig({START_SEARCH_URL:'http://evil.test/api/'})).toThrow();
});
