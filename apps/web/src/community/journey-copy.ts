import type {Locale} from '@trip-fit/domain';
const rows={
 ko:['걷기','인증','식사 추천','배지','로그인하고 퀘스트 이어가기','첫 미션을 기록한 뒤 식사 추천이 열리고, 세 미션 완료 시 배지가 저장돼요.','완료한 미션','추천 장소','지도 타일을 불러오지 못했어요.'],
 en:['Walk','Check in','Food stop','Badge','Sign in and continue the quest','Your first check-in reveals a food stop. Complete all three missions to save your badge.','Missions complete','Recommended stop','The map tiles could not load.'],
 ja:['徒歩','到着記録','食事候補','バッジ','ログインしてクエストを続ける','最初の記録で食事候補が開き、3つ完了でバッジを保存します。','完了ミッション','おすすめの場所','地図を読み込めません。'],
 'zh-CN':['步行','认证','餐饮推荐','徽章','登录并继续任务','首次记录解锁餐饮推荐，完成三个任务后保存徽章。','已完成任务','推荐地点','无法加载地图。'],
 'zh-TW':['步行','認證','餐飲推薦','徽章','登入並繼續任務','首次紀錄解鎖餐飲推薦，完成三個任務後儲存徽章。','已完成任務','推薦地點','無法載入地圖。']
} as const;
export function journeyCopy(locale:Locale){
 const [walk,check,food,badge,signIn,intro,progress,recommendation,mapError]=rows[locale];
 return {walk,check,food,badge,signIn,intro,progress,recommendation,mapError};
}
