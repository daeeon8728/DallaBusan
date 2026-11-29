import { createContext, useContext } from 'react';
import type { z } from 'zod';
import { MemberSessionSchema } from '@trip-fit/domain';
export type MemberSession = z.infer<typeof MemberSessionSchema>;
export const MemberContext = createContext<{session:MemberSession|null;reload:()=>Promise<void>;setSession:(session:MemberSession)=>void;recovery:string;setRecovery:(value:string)=>void}|null>(null);
export function useMember() { const value=useContext(MemberContext); if(!value)throw Error('MemberProvider missing'); return value; }
export async function memberApi(path:string,method='GET',body?:unknown,csrf?:string|null,signal?:AbortSignal):Promise<unknown> {
  const response=await fetch('/api/community/'+path,{method,credentials:'same-origin',cache:'no-store',headers:{Accept:'application/json',...(body!==undefined?{'Content-Type':'application/json'}:{}),...(csrf?{'x-csrf-token':csrf}:{})},...(body!==undefined?{body:JSON.stringify(body)}:{}),...(signal?{signal}:{})});
  const data:unknown=await response.json();
  if(!response.ok) { const result=typeof data==='object'&&data!==null&&'error' in data&&typeof data.error==='string'?data.error:'request-failed';throw Error(result); }
  return data;
}
