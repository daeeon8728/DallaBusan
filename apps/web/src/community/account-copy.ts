import type {Locale} from '@trip-fit/domain';
const rows:Record<Locale,[string,string,string,string,string,string,string,string]>={
 ko:['관리자 시연 계정 · 아래 완료 기록은 시연용 수동 기록이며 실제 방문 인증이 아닙니다.','완료한 코스','비밀번호','입력 조건을 확인하세요. 아이디는 영문·숫자·밑줄 4~24자, 닉네임은 2~30자, 새 비밀번호는 8~128자입니다.','코스 배지 컬렉션','코스 퀘스트를 완료하면 배지를 획득할 수 있어요.','획득','미획득'],
 en:['Owner demo account · Completed records below are manually seeded for demonstration, not verified visits.','Completed courses','Password','Check the fields: username 4–24 letters, digits or underscores; nickname 2–30 characters; new password 8–128 characters.','Course badge collection','Complete a course quest to earn its badge.','Earned','Not earned'],
 ja:['管理者デモアカウント · 完了記録はデモ用の手動記録で、実際の訪問認証ではありません。','完了したコース','パスワード','IDは英数字・_で4～24文字、名前は2～30文字、新しいパスワードは8～128文字です。','コースバッジコレクション','コースクエストを完了するとバッジを獲得できます。','獲得済み','未獲得'],
 'zh-CN':['管理员演示账号 · 以下完成记录为演示手动记录，并非实际到访认证。','已完成路线','密码','账号为4–24位字母、数字或下划线；昵称2–30字；新密码8–128字。','路线徽章收藏','完成路线任务即可获得徽章。','已获得','未获得'],
 'zh-TW':['管理員示範帳號 · 以下完成紀錄為示範手動紀錄，並非實際到訪認證。','已完成路線','密碼','帳號為4–24位字母、數字或底線；暱稱2–30字；新密碼8–128字。','路線徽章收藏','完成路線任務即可獲得徽章。','已獲得','未獲得'],
};
export function accountCopy(locale:Locale){const [demo,completed,password,invalid,badgeCollection,badgeCollectionHint,badgeEarned,badgeUnearned]=rows[locale];return {demo,completed,password,invalid,badgeCollection,badgeCollectionHint,badgeEarned,badgeUnearned};}
