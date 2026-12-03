import type {Locale} from '@trip-fit/domain';
const rows:Record<Locale,[string,string,string,string,string,string,string,string,string]>={
 ko:['이 코스 퀘스트','장소를 순서대로 살펴보고 방문을 기록하세요. 모든 미션을 마치면 이 코스만의 배지가 열립니다. 구매·식사는 필수가 아닙니다.','미션 완료','주변 풍경·간판·공개 안내에서 기억에 남는 디테일을 하나 찾아보세요.','장소를 살펴봤어요','코스 배지','획득한 배지','아직 잠긴 배지','코스가 변경됐습니다. 최신 미션을 다시 불러오세요.'],
 en:['Course quest','Explore each stop in order and record your visit. Complete every mission to unlock this course’s badge. No purchase or meal is required.','Missions complete','Find one memorable detail in the scenery, signs or public information.','I explored this stop','Course badge','Badge earned','Badge locked','The course changed. Reload the current missions.'],
 ja:['このコースのクエスト','順番に各スポットを見て記録しましょう。全ミッション完了でコース専用バッジを獲得。購入や食事は不要です。','ミッション完了','景色・看板・公開案内から心に残る細部を一つ見つけましょう。','この場所を見て回りました','コースバッジ','獲得済み','未獲得','コースが変わりました。最新のミッションを再読込してください。'],
 'zh-CN':['路线任务','按顺序探索并记录各站，完成所有任务即可解锁此路线专属徽章。无需购买或用餐。','已完成任务','在风景、招牌或公开介绍中寻找一个难忘的细节。','我已探索此站','路线徽章','已获徽章','尚未解锁','路线已更改，请重新加载最新任务。'],
 'zh-TW':['路線任務','依序探索並記錄各站，完成所有任務即可解鎖此路線專屬徽章。不必購買或用餐。','已完成任務','在風景、招牌或公開介紹中尋找一個難忘的細節。','我已探索此站','路線徽章','已獲徽章','尚未解鎖','路線已更改，請重新載入最新任務。'],
};
export function courseQuestCopy(locale:Locale){const [title,intro,progress,mission,observed,badge,earned,locked,changed]=rows[locale];return {title,intro,progress,mission,observed,badge,earned,locked,changed};}
