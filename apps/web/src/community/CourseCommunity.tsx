import { useState } from 'react';
import { z } from 'zod';
import { CommunityPostsSchema, CommunityPostSchema, type Locale, type CommunityPost } from '@trip-fit/domain';
import { useGuideRequest } from '../hooks/useGuideRequest.js';
import { useMember, memberApi } from './session.js';
import { communityCopy, communityError } from './copy.js';

function Notes({target,locale,onNavigate}:{target:string;locale:Locale;onNavigate:(path:string)=>void}) {
  const c=communityCopy(locale),member=useMember();
  const [page,setPage]=useState(1),[kind,setKind]=useState<'review'|'tip'>('review'),[text,setText]=useState(''),[visitedOn,setVisitedOn]=useState(''),[editing,setEditing]=useState<CommunityPost|null>(null),[reportId,setReportId]=useState(''),[reason,setReason]=useState(''),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[error,setError]=useState('');
  const request=useGuideRequest('/api/community/posts?'+new URLSearchParams({target,page:String(page)}),CommunityPostsSchema);
  async function run(work:()=>Promise<void>) {setBusy(true);setError('');setMessage('');try{await work();}catch(e){if(e instanceof Error&&e.message==='login-required')void member.reload();setError(communityError(e instanceof Error?e.message:'',locale));}finally{setBusy(false);}}
  const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul'}).format(new Date());
  return <section className="course-community" data-testid="course-community"><h2>{c.posts}</h2><p>{c.postNote}</p>
    {error&&<p role="alert">{error}</p>}{message&&<p role="status">{message}</p>}
    {request.pending?<p role="status">{c.loading}</p>:request.error?<p role="alert">{c.failed}<button onClick={request.retry}>{c.retry}</button></p>:request.value?.items.length===0?<p>{c.empty}</p>:null}
    <div className="community-notes">{request.value?.items.map(post=><article key={post.id} data-testid="community-post"><header><strong>{post.nickname}</strong> <span>{post.kind==='review'?c.review:c.tip}</span> <time>{post.visitedOn}</time> {post.status!=='published'&&<strong>{c[post.status]}</strong>}</header><p lang={post.locale} className="community-post-text">{post.text}</p><div className="community-actions">
      {post.authorId===member.session?.user?.id?<><button disabled={busy} onClick={()=>{setEditing(post);setKind(post.kind);setText(post.text);setVisitedOn(post.visitedOn);}}>{c.edit}</button><button disabled={busy} onClick={()=>{if(window.confirm(c.confirmDelete))void run(async()=>{await memberApi('posts/'+post.id,'DELETE',undefined,member.session?.csrf);if(editing?.id===post.id){setEditing(null);setText('');}request.retry();});}}>{c.remove}</button></>:post.status==='published'&&member.session?.user?<button onClick={()=>{setReportId(post.id);setReason('');}}>{c.report}</button>:null}
    </div></article>)}</div>
    {reportId&&<form onSubmit={e=>{e.preventDefault();void run(async()=>{await memberApi('posts/'+reportId+'/report','POST',{reason},member.session?.csrf);setReportId('');setReason('');setMessage(c.reported);});}}><label>{c.reason}<textarea minLength={5} maxLength={300} required value={reason} onChange={e=>setReason(e.target.value)}/></label><button disabled={busy}>{c.report}</button><button type="button" onClick={()=>setReportId('')}>{c.cancel}</button></form>}
    {request.value&&request.value.total>12&&<nav className="community-actions"><button disabled={page===1||busy} onClick={()=>setPage(p=>p-1)}>{c.back}</button><span>{page} / {Math.ceil(request.value.total/12)}</span><button disabled={page*12>=request.value.total||busy} onClick={()=>setPage(p=>p+1)}>{c.more}</button></nav>}
    {member.session?.user?<form data-testid="community-post-form" onSubmit={e=>{e.preventDefault();void run(async()=>{z.object({post:CommunityPostSchema}).parse(await memberApi('posts'+(editing?'/'+editing.id:''),editing?'PUT':'POST',{target,kind,locale,visitedOn,text},member.session?.csrf));setText('');setEditing(null);setMessage(c.submitted);request.retry();});}}>
      <label>{c.review} / {c.tip}<select value={kind} onChange={e=>setKind(e.target.value==='tip'?'tip':'review')}><option value="review">{c.review}</option><option value="tip">{c.tip}</option></select></label>
      <label>{c.visit}<input type="date" min="2000-01-01" max={today} required value={visitedOn} onChange={e=>setVisitedOn(e.target.value)}/></label>
      <label>{c.text}<textarea minLength={10} maxLength={1500} required value={text} onChange={e=>setText(e.target.value)}/></label>
      <button disabled={busy}>{busy?c.loading:c.submit}</button>{editing&&<button type="button" onClick={()=>{setEditing(null);setText('');}}>{c.cancel}</button>}
    </form>:member.session?.enabled===false?<p>{c.unavailable}</p>:<a href={'/account?locale='+locale} onClick={e=>{if(!e.ctrlKey&&!e.metaKey){e.preventDefault();onNavigate('/account');}}}>{c.loginHint}</a>}
  </section>;
}
export function CourseCommunity(props:{target:string;locale:Locale;onNavigate:(path:string)=>void}) {const {session}=useMember();return <Notes key={props.target+props.locale+(session?.user?.id??'guest')} {...props}/>;}
