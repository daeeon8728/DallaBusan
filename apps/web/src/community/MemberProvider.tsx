import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { MemberSessionSchema } from '@trip-fit/domain';
import { MemberContext, memberApi, type MemberSession } from './session.js';
export function MemberProvider({children}:{children:ReactNode}) {
  const [session,setSession]=useState<MemberSession|null>(null),[recovery,setRecovery]=useState('');
  const reload=useCallback(async()=>{const data=MemberSessionSchema.parse(await memberApi('auth/session'));setSession(data);},[]);
  useEffect(()=>{let active=true;const controller=new AbortController();void memberApi('auth/session','GET',undefined,undefined,controller.signal).then(data=>{if(active)setSession(MemberSessionSchema.parse(data));}).catch(()=>{if(active)setSession({enabled:false,user:null,csrf:null});});return()=>{active=false;controller.abort();};},[]);
  return <MemberContext.Provider value={{session,reload,setSession,recovery,setRecovery}}>{children}</MemberContext.Provider>;
}
