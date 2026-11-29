import type {Locale} from '@trip-fit/domain';
const rows={
 ko:['부산·근교 호텔 이름 또는 주소','검색','검색 중…','결과가 없어요. 다른 이름이나 주소로 검색해 주세요.','검색하지 못했어요. 잠시 후 다시 시도해 주세요.','출발점으로 선택','도로 위치 · 정확한 출입구는 지도에서 조정해 주세요.','검색어는 Photon으로 전송됩니다.','선택한 출발점'],
 en:['Hotel name or address in Busan & nearby','Search','Searching…','No results. Try another name or address.','Search unavailable. Please try again shortly.','Start here','Street result · adjust the exact entrance on the map.','Your search is sent to Photon.','Selected starting point'],
 ja:['釜山・周辺のホテル名または住所','検索','検索中…','見つかりません。別の名前や住所でお試しください。','検索できません。しばらくして再試行してください。','ここから出発','道路の位置です。正確な入口は地図で調整してください。','検索語をPhotonに送信します。','選択した出発地点'],
 'zh-CN':['釜山及周边酒店名称或地址','搜索','搜索中…','没有结果，请尝试其他名称或地址。','搜索暂不可用，请稍后重试。','从这里出发','道路结果，请在地图调整准确入口。','搜索词将发送至Photon。','所选出发点'],
 'zh-TW':['釜山及周邊飯店名稱或地址','搜尋','搜尋中…','沒有結果，請嘗試其他名稱或地址。','搜尋暫時無法使用，請稍後重試。','從這裡出發','道路結果，請在地圖調整正確入口。','搜尋詞將傳送至Photon。','所選出發點']
} as const;
export function startSearchCopy(locale:Locale){
 const [label,search,loading,empty,error,select,street,privacy,selected]=rows[locale];
 return {label,search,loading,empty,error,select,street,privacy,selected};
}
