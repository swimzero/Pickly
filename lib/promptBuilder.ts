import type { DraftTone, Product } from "./types";

export type DraftPromptPreset = "single-product" | "comparison";

interface BuildDraftPromptInput {
  topic: string;
  tone: DraftTone;
  products: Product[];
}

function productSummary(product: Product, index: number) {
  const memos = [
    product.priceMemo ? `가격 메모: ${product.priceMemo}` : "가격 메모: 발행 전 확인 필요",
    product.reviewMemo ? `리뷰 메모: ${product.reviewMemo}` : "리뷰 메모: 발행 전 확인 필요",
    product.ratingMemo ? `평점 메모: ${product.ratingMemo}` : "평점 메모: 발행 전 확인 필요",
    product.note ? `한 줄 메모: ${product.note}` : "한 줄 메모: 상품 정보와 후기 흐름 기준으로 작성"
  ];
  const link = product.affiliateUrl || product.originalUrl || "링크 보완 필요";

  return `${index + 1}. ${product.title}
- ${memos.join("\n- ")}
- 링크: ${link}`;
}

function productList(products: Product[]) {
  if (products.length === 0) {
    return "아직 선택된 상품이 없습니다.";
  }

  return products.map(productSummary).join("\n\n");
}

export function getDraftPromptPreset(products: Product[]): DraftPromptPreset {
  return products.length <= 1 ? "single-product" : "comparison";
}

export function getDraftPromptPresetLabel(preset: DraftPromptPreset) {
  return preset === "single-product" ? "단일 상품 완성글" : "상품 비교 완성글";
}

export function buildDefaultDraftPrompt({ topic, tone, products }: BuildDraftPromptInput) {
  const preset = getDraftPromptPreset(products);
  const baseRules = `공통 작성 규칙
- 네이버 블로그에 바로 붙여넣을 수 있는 완성 원고처럼 써주세요.
- 너무 딱딱한 보고서 말투를 피하고, 실제 블로그 글처럼 자연스럽게 문단을 나눠주세요.
- 문단은 짧게 쓰고, 모바일에서 읽기 좋게 2~4문장마다 줄을 나눠주세요.
- "제가 써보니", "직접 사용해보니", "내돈내산"처럼 직접 경험으로 오해될 표현은 쓰지 마세요.
- "수익 보장", "자동 수익화", "무조건 돈 버는" 같은 과장 표현은 쓰지 마세요.
- 상품의 효과, 성능, 피부/건강 개선 효과를 단정하지 말고 확인이 필요한 표현으로 써주세요.
- 상품 정보와 구매자 후기에서 자주 언급되는 흐름을 기준으로 설명한다고 표현해주세요.
- 본문 첫 줄에는 반드시 광고 표시 문구를 넣어주세요.
- 제목 후보 5개는 모두 "[광고]"로 시작해주세요.`;

  const outputShape = `결과 형식
- titleCandidates: 네이버 블로그 제목 후보 5개
- body: 광고 표시 문구, 도입부, 선택 기준, 상품 설명, 구매 전 체크포인트, FAQ, 마무리, 해시태그를 포함한 본문`;

  if (preset === "single-product") {
    return `목표
쿠팡 파트너스 단일 상품 글을 작성해주세요. 억지로 여러 상품을 비교하는 글처럼 쓰지 말고, "${topic}"에 관심 있는 사람이 이 상품을 살지 말지 판단할 수 있는 구매 전 체크글로 써주세요.

글 주제: ${topic || "상품 추천"}
글 톤: ${tone}

선택된 상품
${productList(products)}

단일 상품 글 구성
1. 광고 표시 문구
2. 검색 유입을 고려한 자연스러운 도입부
3. 이 상품을 보기 전에 정해야 할 기준
4. 상품 정보와 후기 흐름 기준의 핵심 포인트
5. 이런 사람에게 맞을 수 있음
6. 구매 전 다시 확인하면 좋은 점
7. FAQ 3개
8. 마무리와 해시태그

${baseRules}

${outputShape}`;
  }

  return `목표
쿠팡 파트너스 상품 비교글을 작성해주세요. "${topic}"를 검색한 사람이 여러 상품 중 무엇을 봐야 할지 빠르게 판단할 수 있도록, 선택 기준과 상품별 차이를 분명하게 정리해주세요.

글 주제: ${topic || "상품 추천"}
글 톤: ${tone}

선택된 상품
${productList(products)}

비교글 구성
1. 광고 표시 문구
2. 검색 유입을 고려한 자연스러운 도입부
3. 먼저 정해야 할 비교 기준
4. 상품별 비교표
5. 상품별 추천 대상과 확인할 점
6. 가격/리뷰/평점 메모를 활용한 선택 가이드
7. FAQ 3개
8. 마무리와 해시태그

${baseRules}

${outputShape}`;
}
