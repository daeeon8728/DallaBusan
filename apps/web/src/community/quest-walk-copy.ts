import type {Locale} from '@trip-fit/domain';
const rows={
 ko:['걷기 · 도착 인증','도착 알림 켜기','도착 알림 끄기','미션 장소 근처에 도착했어요. 멈춰서 질문에 답하고 인증하세요.','목적지까지','위치 정확도가 낮아요. 주변이 트인 곳에서 다시 확인하세요.','위치 권한을 확인하거나 수동 기록을 이용하세요.','첫 미션 장소','인증하러 가기','첫 미션을 기록하면 주변 식사·휴식 추천이 열려요.','미션 완료 · 다음 장소로 걸어가세요.'],
 en:['Walk · Check arrival','Enable arrival alerts','Stop arrival alerts','You are near the mission. Stop safely, answer the question and check in.','To the mission','Location accuracy is low. Try an open area.','Check location permissions or use a manual record.','First mission','Go to check-in','Record your first mission to reveal nearby food and rest recommendations.','Mission complete · walk to the next stop.'],
 ja:['徒歩・到着確認','到着通知を開始','到着通知を停止','ミッション付近です。安全に止まり、質問に答えて到着を記録してください。','目的地まで','位置精度が低いため、開けた場所で再確認してください。','位置情報の権限を確認するか、手動記録をご利用ください。','最初のミッション','到着を記録','最初のミッションを記録すると周辺の食事・休憩候補が開きます。','ミッション完了・次の場所へ。'],
 'zh-CN':['步行与到达认证','开启到达提醒','关闭到达提醒','已接近任务地点。请安全停下，回答问题并认证。','距离任务','定位精度较低，请到开阔处重试。','请检查定位权限或使用手动记录。','首个任务','前往认证','记录首个任务即可查看附近餐饮休息推荐。','任务完成，请步行前往下一站。'],
 'zh-TW':['步行與抵達認證','開啟抵達提醒','關閉抵達提醒','已接近任務地點。請安全停下，回答問題並認證。','距離任務','定位精度較低，請至開闊處重試。','請檢查定位權限或使用手動紀錄。','首個任務','前往認證','記錄首個任務即可查看附近餐飲休息推薦。','任務完成，請步行前往下一站。']
} as const;
export function questWalkCopy(locale:Locale){
 const [title,start,stop,near,distance,accuracy,denied,first,check,locked,next]=rows[locale];
 return {title,start,stop,near,distance,accuracy,denied,first,check,locked,next};
}
