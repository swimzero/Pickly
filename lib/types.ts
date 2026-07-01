export type Channel =
  | "네이버 블로그"
  | "티스토리"
  | "워드프레스"
  | "인스타/틱톡/쇼츠"
  | "아직 모르겠어요";

export type Niche =
  | "자취/생활용품"
  | "디지털/사무용품"
  | "생활가전"
  | "뷰티"
  | "홈트/건강용품"
  | "육아/반려동물";

export type DailyTime = "10분" | "30분" | "1시간 이상";

export type Experience =
  | "아직 가입 전"
  | "가입은 했지만 글은 안 써봄"
  | "글을 몇 개 써봤음";

export interface OnboardingProfile {
  channel: Channel;
  niche: Niche;
  dailyTime: DailyTime;
  experience: Experience;
}

export interface Product {
  id: string;
  title: string;
  originalUrl: string;
  affiliateUrl: string;
  priceMemo: string;
  reviewMemo: string;
  ratingMemo: string;
  note: string;
  imageUrl?: string;
  importedFrom?: string;
  importedAt?: string;
  createdAt: string;
}

export interface DraftPost {
  id: string;
  topic: string;
  productIds: string[];
  titleCandidates: string[];
  body: string;
  prompt?: string;
  promptPreset?: "single-product" | "comparison";
  createdAt: string;
}

export type DraftTone = "친절한 설명형" | "가성비 추천형" | "초보자 가이드형";

export interface ProductPreview {
  title: string;
  originalUrl: string;
  affiliateUrl: string;
  imageUrl?: string;
  priceMemo: string;
  reviewMemo: string;
  ratingMemo: string;
  note: string;
  productId?: string;
  source: "coupang-page" | "partners-link" | "manual-fallback";
  importedFields?: string[];
  attempts?: string[];
  warning?: string;
}
