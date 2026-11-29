import { describe, expect, it } from 'vitest';
import { handleRequest } from '../../apps/cloudflare/src/index.js';
import type { WorkerEnv } from '../../apps/cloudflare/src/config.js';
const origin='https://travel.example.test';
const env:WorkerEnv={API_ORIGIN:'https://api.example.test',ASSETS:{fetch:async()=>new Response('app')}};
describe('opt-in member proxy',()=>{
  it('leaves member authentication disabled unless explicitly configured',async()=>{
    expect((await handleRequest(new Request(origin+'/api/community/auth/session'),env)).status).toBe(503);
    expect((await handleRequest(new Request(origin+'/api/community/posts',{method:'POST',headers:{Origin:origin},body:'{}'}),env)).status).toBe(503);
  });
  it('forwards only member cookies and CSRF to the configured backend',async()=>{
    const cookie='db_member='+'a'.repeat(64),csrf='b'.repeat(64);
    const r=await handleRequest(new Request(origin+'/api/community/posts',{method:'POST',headers:{Origin:origin,Cookie:cookie+'; tf_admin=secret; other=secret',Authorization:'Bearer secret','x-csrf-token':csrf},body:'{}'}),{...env,COMMUNITY_PROXY_ENABLED:'true'},async req=>{
      expect(req.headers.get('Cookie')).toBe(cookie);expect(req.headers.has('Authorization')).toBe(false);expect(req.headers.get('Origin')).toBe(origin);expect(req.headers.get('x-csrf-token')).toBe(csrf);expect(req.url).toBe('https://api.example.test/api/community/posts');
      return Response.json({ok:true},{headers:{'Set-Cookie':cookie+'; Path=/api/community; HttpOnly; SameSite=Strict; Max-Age=604800; Secure'}});
    });
    expect(r.status).toBe(200);expect(r.headers.get('Set-Cookie')).toContain('db_member=');expect(r.headers.get('Cache-Control')).toBe('no-store');
  });
  it('blocks cross-origin mutations, large bodies and unsafe upstream cookies',async()=>{
    const enabled={...env,COMMUNITY_PROXY_ENABLED:'true'};
    expect((await handleRequest(new Request(origin+'/api/community/auth/login',{method:'POST',headers:{Origin:'https://evil.test'},body:'{}'}),enabled)).status).toBe(403);
    expect((await handleRequest(new Request(origin+'/api/community/auth/login',{method:'POST',body:'{}'}),enabled)).status).toBe(403);
    expect((await handleRequest(new Request(origin+'/api/community/posts',{method:'POST',headers:{Origin:origin},body:'x'.repeat(8193)}),enabled)).status).toBe(413);
    const r=await handleRequest(new Request(origin+'/api/community/auth/session'),enabled,async()=>Response.json({ok:true},{headers:{'Set-Cookie':'tf_admin=secret; Domain=.example.test'}}));expect(r.headers.has('Set-Cookie')).toBe(false);
  });
  it('keeps account and quest deep links on the existing app',async()=>{
    for(const path of ['/account','/quests/choryang'])expect(await(await handleRequest(new Request(origin+path),env)).text()).toBe('app');
  });
});
