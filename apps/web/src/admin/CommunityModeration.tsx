import { useState } from 'react';
import { ModerationQueueSchema,LoungeModerationSchema } from '@trip-fit/domain';
import { useGuideRequest } from '../hooks/useGuideRequest.js';
export function CommunityModeration({csrf}:{csrf:string}) {
  const request=useGuideRequest('/api/admin/community',ModerationQueueSchema);
  const [busy,setBusy]=useState(''),[error,setError]=useState('');
  async function moderate(id:string,status:'published'|'hidden') {
    setBusy(id);setError('');
    try { const r=await fetch('/api/admin/community/'+id,{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json','x-csrf-token':csrf},body:JSON.stringify({status})});if(!r.ok)throw Error('후기 승인에 실패했습니다. 관리자 세션과 저장소를 확인하세요.');request.retry(); }
    catch(e){setError(e instanceof Error?e.message:'처리 실패');}finally{setBusy('');}
  }
  return <><section className="admin-panel community-moderation"><h2>후기·꿀팁 승인</h2><p>공개 전 방문일·광고·개인정보·안전 안내를 확인하세요. 위치 기록만으로 식사·구매·현지인 여부를 인증하지 않습니다.</p>{error&&<p role="alert">{error}</p>}{request.error?<p role="alert">목록을 불러오지 못했습니다.<button onClick={request.retry}>다시 시도</button></p>:request.pending?<p role="status">불러오는 중…</p>:request.value?.items.length===0?<p>대기 중인 글과 신고가 없습니다.</p>:null}
    {request.value?.items.map(post=><article key={post.id}><h3>{post.target} · {post.kind==='tip'?'꿀팁':'후기'}</h3><p>{post.nickname} · {post.visitedOn} · {post.status}</p><p lang={post.locale}>{post.text}</p>{request.value?.reports.filter(r=>r.postId===post.id).map(report=><p key={report.id}>신고: {report.reason}</p>)}<button disabled={Boolean(busy)} onClick={()=>void moderate(post.id,'published')}>승인·공개</button><button disabled={Boolean(busy)} onClick={()=>void moderate(post.id,'hidden')}>비공개</button></article>)}
  </section><LoungeModeration csrf={csrf}/></>;
}
function LoungeModeration({csrf}:{csrf:string}){
 const request=useGuideRequest('/api/admin/community/lounge',LoungeModerationSchema),[busy,setBusy]=useState(false),[error,setError]=useState('');
 async function change(id:string,kind:'route'|'comment',status:'published'|'hidden'){setBusy(true);setError('');try{const response=await fetch('/api/admin/community/lounge/'+id,{method:'POST',headers:{'Content-Type':'application/json','x-csrf-token':csrf},body:JSON.stringify({kind,status})});if(!response.ok)throw Error('공개 상태 변경에 실패했습니다.');request.retry();}catch(e){setError(e instanceof Error?e.message:'처리 실패');}finally{setBusy(false);}}
 return <section className="admin-panel community-moderation"><h2>코스 라운지 신고·공개 상태</h2><p>라운지 글·댓글은 사용자 작성 콘텐츠로 즉시 공개됩니다. 서로 다른 계정 3개의 신고로 자동 숨김 처리되며, 여기에 신고 이력이 남습니다. 기존 코스 후기의 승인 절차는 유지합니다.</p>{error&&<p role="alert">{error}</p>}{request.error?<button onClick={request.retry}>다시 불러오기</button>:request.pending?<p>불러오는 중…</p>:request.value?.items.length===0?<p>신고된 라운지 글이 없습니다.</p>:request.value?.items.map(item=><article key={item.kind+item.id}><h3>{item.kind==='route'?'공유 코스':'댓글'} · {item.nickname}</h3><p>{item.status} · 신고 {item.reports}건</p>{item.title&&<h4>{item.title}</h4>}<p>{item.text}</p><ul>{item.reasons.map((reason,i)=><li key={i}>{reason}</li>)}</ul><button disabled={busy} onClick={()=>void change(item.id,item.kind,'published')}>공개·복원</button><button disabled={busy} onClick={()=>void change(item.id,item.kind,'hidden')}>비공개</button></article>)}</section>;
}
