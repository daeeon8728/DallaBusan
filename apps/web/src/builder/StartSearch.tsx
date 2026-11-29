import {useEffect,useRef,useState} from 'react';
import {StartSearchResponseSchema,type StartSearchResult,type Locale} from '@trip-fit/domain';
import {startSearchCopy} from '../i18n/start-search.js';
export function StartSearch({locale,onSelect}:{locale:Locale;onSelect:(result:StartSearchResult)=>void}){
 const c=startSearchCopy(locale);
 const [query,setQuery]=useState(''),[results,setResults]=useState<StartSearchResult[]|null>(null);
 const [busy,setBusy]=useState(false),[error,setError]=useState(false);
 const controller=useRef<AbortController|null>(null);
 useEffect(()=>()=>controller.current?.abort(),[]);
 async function search(){
   controller.current?.abort();
   const active=new AbortController();controller.current=active;
   setBusy(true);setError(false);setResults(null);
   try{
     const response=await fetch('/api/start-search',{method:'POST',headers:{'Content-Type':'application/json',Accept:'application/json'},
       body:JSON.stringify({q:query.trim(),locale}),signal:active.signal});
     if(!response.ok)throw Error('Search unavailable');
     const value=StartSearchResponseSchema.parse(await response.json());
     if(!active.signal.aborted)setResults(value.results);
   }catch{if(!active.signal.aborted)setError(true);}
   finally{if(!active.signal.aborted)setBusy(false);}
 }
 return <div className="start-search" data-testid="start-search">
   <form onSubmit={e=>{e.preventDefault();void search();}}>
     <label>{c.label}<input type="search" minLength={2} maxLength={160} required autoComplete="off" value={query} onChange={e=>{
       controller.current?.abort();setBusy(false);setError(false);setResults(null);setQuery(e.target.value);
     }}/></label>
     <button type="submit" disabled={busy}>{busy?c.loading:c.search}</button>
   </form>
   <small>{c.privacy} <a href="https://photon.komoot.io" target="_blank" rel="noopener noreferrer">Photon</a> / <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">© OpenStreetMap contributors</a></small>
   {busy&&<p role="status">{c.loading}</p>}
   {error&&<p role="alert">{c.error}</p>}
   {results?.length===0&&<p role="status">{c.empty}</p>}
   {results&&results.length>0&&<ul className="start-search-results">{results.map(result=><li key={result.id}>
     <strong>{result.name}</strong><p>{result.address}</p>{result.kind==='street'&&<small>{c.street}</small>}
     <button type="button" onClick={()=>onSelect(result)}>{c.select} · {result.name}</button>
   </li>)}</ul>}
 </div>;
}
