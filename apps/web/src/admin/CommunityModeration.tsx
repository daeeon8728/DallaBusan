import { useState } from 'react';
import { ModerationQueueSchema } from '@trip-fit/domain';
import { useGuideRequest } from '../hooks/useGuideRequest.js';
export function CommunityModeration({csrf}:{csrf:string}) {
  const request=useGuideRequest('/api/admin/community',ModerationQueueSchema);
  const [busy,setBusy]=useState(''),[error,setError]=useState('');
  async function moderate(id:string,status:'published'|'hidden') {
    setBusy(id);setError('');
    try { const r=await fetch('/api/admin/community/'+id,{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json','x-csrf-token':csrf},body:JSON.stringify({status})});if(!r.ok)throw Error('후기 승인에 실패했습니다. 관리자 세션과 저장소를 확인하세요.');request.retry(); }
    catch(e){setError(e instanceof Error?e.message:'처리 실패');}finally{setBusy('');}
  }
  return <section className="admin-panel community-moderation"><h2>후기·꿀팁 승인</h2><p>공개 전 방문일·광고·개인정보·안전 안내를 확인하세요. 위치 기록만으로 식사·구매·현지인 여부를 인증하지 않습니다.</p>{error&&<p role="alert">{error}</p>}{request.error?<p role="alert">목록을 불러오지 못했습니다.<button onClick={request.retry}>다시 시도</button></p>:request.pending?<p role="status">불러오는 중…</p>:request.value?.items.length===0?<p>대기 중인 글과 신고가 없습니다.</p>:null}
    {request.value?.items.map(post=><article key={post.id}><h3>{post.target} · {post.kind==='tip'?'꿀팁':'후기'}</h3><p>{post.nickname} · {post.visitedOn} · {post.status}</p><p lang={post.locale}>{post.text}</p>{request.value?.reports.filter(r=>r.postId===post.id).map(report=><p key={report.id}>신고: {report.reason}</p>)}<button disabled={Boolean(busy)} onClick={()=>void moderate(post.id,'published')}>승인·공개</button><button disabled={Boolean(busy)} onClick={()=>void moderate(post.id,'hidden')}>비공개</button></article>)}
  </section>;
}
