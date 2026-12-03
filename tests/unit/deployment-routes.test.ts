import {readFileSync} from 'node:fs';
import {describe,it,expect} from 'vitest';
import {z} from 'zod';
const schema=z.object({services:z.object({web:z.object({rewrites:z.array(z.object({source:z.string(),destination:z.string()}))})}),rewrites:z.array(z.object({source:z.string(),destination:z.object({service:z.string()})}))});
describe('production entry points',()=>{
 it('serves direct member, quest and editable-day links through the SPA while keeping API routing separate',()=>{
  const input:unknown=JSON.parse(readFileSync(new URL('../../vercel.json',import.meta.url),'utf8')),config=schema.parse(input);
  for(const source of ['/build-your-day','/account','/quests/:path*','/course-lounge/:path*'])expect(config.services.web.rewrites.find(r=>r.source===source)?.destination).toBe('/index.html');
  expect(config.rewrites.slice(0,2)).toEqual([{source:'/api',destination:{service:'server'}},{source:'/api/(.*)',destination:{service:'server'}}]);
  expect(config.services.web.rewrites.some(r=>r.source==='/(.*)')).toBe(false);
 });
});
