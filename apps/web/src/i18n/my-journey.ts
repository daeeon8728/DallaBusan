import type {Locale} from '@trip-fit/domain';
const rows={
 ko:['내 코스 시작하기','출발 위치 선택','현재 위치에서 출발','지도에서 숙소 등 출발 위치를 눌러주세요.','선택한 출발 위치','첫 미션','위치로 도착 인증','수동 방문 기록','내 코스 완료','방문 기록','로그인하고 방문 기록 저장','출발 위치부터 길 찾기','위치 확인이 필요해요. 지도에서 출발점을 선택할 수도 있어요.','장소를 편집하면 미션도 같은 순서로 바뀝니다.','출발 좌표는 도보 경로 조회를 위해 FOSSGIS로 전송됩니다.','도보 경로 보기','내 코스 만들기','나는 어디서든 출발할 수 있어요. 가고 싶은 장소를 골라 순서를 정하세요.','숙소·호텔 등 출발 장소 검색','검색','검색 결과가 없어요. 지도를 눌러 선택할 수 있어요.'],
 en:['Start my route','Choose your starting point','Start from my location','Tap the map to choose your hotel or any other starting point.','Selected start','First mission','Check arrival with location','Record a manual visit','My route complete','Visit records','Sign in to save visits','Directions from my starting point','Location unavailable. You can choose a starting point on the map.','Your missions follow the order you choose.','Starting coordinates are sent to FOSSGIS to calculate walking directions.','Show walking route','Build my route','Start wherever you are. Choose the places you want and put them in your own order.','Search a hotel or starting place','Search','No results. You can select a point on the map.'],
 ja:['マイコースを開始','出発地点を選ぶ','現在地から出発','宿泊先など任意の出発地点を地図で選んでください。','選択した出発地点','最初のミッション','位置で到着を記録','手動で訪問を記録','マイコース完了','訪問記録','ログインして記録を保存','出発地点からの徒歩案内','位置を取得できません。地図でも選択できます。','ミッションは選んだ順番に並びます。','徒歩経路の計算に出発座標をFOSSGISへ送信します。','徒歩経路を表示','マイコースを作る','好きな場所から出発。行きたい場所を選び、順番を決めましょう。','ホテルや出発地点を検索','検索','結果がありません。地図で選択できます。'],
 'zh-CN':['开始我的路线','选择出发位置','从当前位置出发','点击地图选择酒店或任何出发位置。','所选出发点','首个任务','定位确认到达','手动记录到访','我的路线已完成','到访记录','登录保存记录','从出发点步行导航','无法定位，也可在地图选择。','任务跟随你选择的地点顺序。','出发坐标将发送至FOSSGIS计算步行路线。','查看步行路线','创建我的路线','从任何地方出发，自选地点和顺序。','搜索酒店或出发地点','搜索','没有结果，也可点击地图选择。'],
 'zh-TW':['開始我的路線','選擇出發位置','從目前位置出發','點擊地圖選擇飯店或任何出發位置。','所選出發點','首個任務','定位確認抵達','手動記錄到訪','我的路線已完成','到訪紀錄','登入儲存紀錄','從出發點步行導航','無法定位，也可在地圖選擇。','任務依照你選擇的地點順序。','出發座標將傳送至FOSSGIS計算步行路線。','查看步行路線','建立我的路線','從任何地方出發，自選地點和順序。','搜尋飯店或出發地點','搜尋','沒有結果，也可點擊地圖選擇。']
} as const;
export function myJourneyCopy(locale:Locale){
 const [title,start,locate,pick,selected,first,check,manual,complete,records,login,directions,error,order,privacy,show,build,intro,search,submit,empty]=rows[locale];
 return {title,start,locate,pick,selected,first,check,manual,complete,records,login,directions,error,order,privacy,show,build,intro,search,submit,empty};
}
