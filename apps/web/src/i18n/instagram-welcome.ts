import type { Locale } from '@trip-fit/domain';

type InstagramWelcomeCopy = { title: string; body: string; cta: string; close: string };

const COPY: Record<Locale, InstagramWelcomeCopy> = {
  en: {
    title: 'Came from our Reels? 🎬',
    body: 'Let us build an amazing Busan itinerary just like the video in 10 seconds!',
    cta: 'View Viral Busan Route 👉',
    close: 'Close',
  },
  ko: {
    title: '릴스 보고 들어오셨나요? 🎬',
    body: '릴스처럼 멋진 부산 핵심 여행 코스를 10초 만에 추천해 드릴게요!',
    cta: '릴스 속 인기 코스 바로 보기 👉',
    close: '닫기',
  },
  ja: {
    title: 'リールを見て来てくれましたか？ 🎬',
    body: 'リールのような素敵な釜山旅行コースを10秒でおすすめします！',
    cta: '人気の釜山コースを見る 👉',
    close: '閉じる',
  },
  'zh-CN': {
    title: '从 Reels 来的吗？🎬',
    body: '10 秒为你推荐像视频里一样精彩的釜山旅行路线！',
    cta: '查看热门釜山路线 👉',
    close: '关闭',
  },
  'zh-TW': {
    title: '從 Reels 來的嗎？🎬',
    body: '10 秒為你推薦像影片中一樣精彩的釜山旅遊路線！',
    cta: '查看熱門釜山路線 👉',
    close: '關閉',
  },
};

export function getInstagramWelcomeCopy(locale: Locale): InstagramWelcomeCopy {
  return COPY[locale] ?? COPY.en;
}
