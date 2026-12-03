import type {Locale} from '@trip-fit/domain';
const rows:Record<Locale,[string,string,string,string,string,string,string,string,string,string,string,string,string]>={
 ko:['부산의 다음 장면,\n당신의 이야기로.','나만의 코스를 공유하고, 여행의 순간을 모아보세요.','나의 코스 공유','여행 배지 모으기','여행자들과 이야기','다시 만나 반가워요','당신의 부산을 시작해요','여행 기록을 되찾으세요','코스를 둘러보는 건 가입 없이도 가능해요.','또는 아이디로 계속하기','비밀번호 표시','비밀번호 숨기기','코스 먼저 둘러보기'],
 en:['Your next Busan story\nstarts here.','Share your own routes and collect the moments along the way.','Share your routes','Collect travel badges','Meet fellow travelers','Welcome back','Make Busan your own','Recover your travel story','You can explore courses without an account.','or continue with your username','Show password','Hide password','Explore courses first'],
 ja:['次の釜山の景色を、\nあなたの物語に。','自分だけのルートを共有し、旅の思い出を集めましょう。','ルートを共有','バッジを集める','旅人とつながる','おかえりなさい','あなたらしい釜山へ','旅の記録を取り戻す','登録なしでもコースを閲覧できます。','またはIDで続行','パスワードを表示','パスワードを隠す','まずコースを見る'],
 'zh-CN':['下一幕釜山，\n由你来书写。','分享自己的路线，收藏旅途中的点滴。','分享旅行路线','收集旅行徽章','与旅人交流','欢迎回来','开启你的釜山故事','找回旅行记录','无需注册也能浏览路线。','或使用账号继续','显示密码','隐藏密码','先浏览路线'],
 'zh-TW':['下一幕釜山，\n由你來書寫。','分享自己的路線，收藏旅途中的點滴。','分享旅行路線','收集旅行徽章','與旅人交流','歡迎回來','開啟你的釜山故事','找回旅行紀錄','不必註冊也能瀏覽路線。','或使用帳號繼續','顯示密碼','隱藏密碼','先瀏覽路線'],
};
export function authCopy(locale:Locale){const [hero,intro,share,badges,people,welcome,join,recover,browseNote,divider,show,hide,browse]=rows[locale];return {hero,intro,share,badges,people,welcome,join,recover,browseNote,divider,show,hide,browse};}
