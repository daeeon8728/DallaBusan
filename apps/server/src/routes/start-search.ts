import type {FastifyInstance} from 'fastify';
import {StartSearchQuerySchema} from '@trip-fit/domain';
import {createStartSearchService,SearchBusy} from '../services/start-search.js';
export function registerStartSearchRoutes(app:FastifyInstance,service:ReturnType<typeof createStartSearchService>){
 app.post('/api/start-search',{bodyLimit:1024},async(request,reply)=>{
   reply.header('Cache-Control','no-store');
   const input=StartSearchQuerySchema.safeParse(request.body);
   if(!input.success)return reply.code(400).send({error:'invalid-place-search'});
   try{return await service.search(input.data.q,input.data.locale);}
   catch(error){
     if(error instanceof SearchBusy)return reply.header('Retry-After','2').code(429).send({error:'search-busy'});
     return reply.code(503).send({error:'place-search-unavailable'});
   }
 });
}
