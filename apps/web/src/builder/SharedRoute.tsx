import {useState,useSyncExternalStore} from 'react';
import {builderPlaceKey,type BuilderPlace,type Locale} from '@trip-fit/domain';
import {tripKitCopy} from '../i18n/trip-kit.js';
import {sharedRoute} from './trip-kit-model.js';
import {builderStore} from './useBuilder.js';
const subscribe=(fn:()=>void)=>{window.addEventListener('hashchange',fn);return()=>window.removeEventListener('hashchange',fn);};
export function SharedRoute({places,locale,onImported}:{places:BuilderPlace[];locale:Locale;onImported?:()=>void}){
 const hash=useSyncExternalStore(subscribe,()=>window.location.hash),[dismissed,setDismissed]=useState(''),[notice,setNotice]=useState('');
 const c=tripKitCopy(locale),refs=sharedRoute(hash,places);
 if(!new URLSearchParams(hash.slice(1)).has('route')||hash===dismissed)return null;
 return <section className="shared-route" data-testid="shared-route"><h2>{c.shared}</h2>{refs?<><p>{c.importNote}</p><ol>{refs.map(ref=><li key={builderPlaceKey(ref)}>{places.find(p=>builderPlaceKey(p)===builderPlaceKey(ref))?.name}</li>)}</ol><button onClick={()=>{const result=builderStore.add(refs);if(result==='added')onImported?.();setNotice(result==='added'?c.added:result==='limit'?c.limit:c.duplicate);}}>{c.import}</button></>:<p role="alert">{c.invalid}</p>}<button onClick={()=>setDismissed(hash)}>{c.dismiss}</button>{notice&&<p role="status">{notice}</p>}</section>;
}
