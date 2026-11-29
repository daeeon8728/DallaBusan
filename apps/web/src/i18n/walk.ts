import type {Locale} from '@trip-fit/domain';
const messages = {
 en:['Walk this course','Close walking guide','Previous stop','Next stop','Show this to a local','My location','Location unavailable','Walking directions unavailable for this segment.','Try again','Preparing walking directions…','Start','Arrive','Continue','Turn left','Turn right','Turn back','Walking directions','Estimated','Map could not load','Show segment','Keep left','Keep right','Slight left','Slight right','Sharp left','Sharp right'],
 ko:['이 코스 걸어보기','도보 안내 닫기','이전 구간','다음 구간','현지인에게 보여주기','내 위치','위치를 확인할 수 없어요','이 구간의 도보 경로를 확인할 수 없어요.','다시 시도','걷는 길을 찾고 있어요…','출발','도착','계속 이동','좌회전','우회전','되돌아가기','도보 안내','예상','지도를 불러올 수 없어요','구간 전체 보기','왼쪽 길','오른쪽 길','약간 왼쪽','약간 오른쪽','크게 좌회전','크게 우회전'],
 ja:['このコースを歩く','徒歩案内を閉じる','前の区間','次の区間','地元の人に見せる','現在地','現在地を取得できません','この区間の徒歩ルートは取得できません。','再試行','徒歩ルートを検索中…','出発','到着','道なりに進む','左折','右折','折り返す','徒歩案内','目安','地図を読み込めません','区間全体を表示','左側へ','右側へ','やや左へ','やや右へ','大きく左折','大きく右折'],
 'zh-CN':['步行游览此路线','关闭步行指南','上一段','下一段','给当地人看','我的位置','无法获取位置','无法获取此段步行路线。','重试','正在查找步行路线…','出发','到达','继续前行','左转','右转','掉头','步行指南','预计','无法加载地图','显示整段路线','靠左','靠右','稍向左','稍向右','向左急转','向右急转'],
 'zh-TW':['步行遊覽此路線','關閉步行指南','上一段','下一段','給當地人看','我的位置','無法取得位置','無法取得此段步行路線。','重試','正在尋找步行路線…','出發','抵達','繼續前行','左轉','右轉','迴轉','步行指南','預估','無法載入地圖','顯示整段路線','靠左','靠右','稍向左','稍向右','向左急轉','向右急轉']
} as const;
export function walkCopy(locale:Locale){
 const [open,close,prev,next,show,locate,noLocation,error,retry,loading,depart,arrive,straight,left,right,uturn,title,estimate,tileError,fit,keepLeft,keepRight,slightLeft,slightRight,sharpLeft,sharpRight]=messages[locale];
 return {open,close,prev,next,show,locate,noLocation,error,retry,loading,depart,arrive,straight,left,right,uturn,title,estimate,tileError,fit,keepLeft,keepRight,slightLeft,slightRight,sharpLeft,sharpRight};
}
