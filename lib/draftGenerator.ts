import type { DraftPost, DraftTone, Product } from "./types";
import type { DraftPromptPreset } from "./promptBuilder";
import { createId } from "./utils";

interface GeneratePostDraftInput {
  topic: string;
  products: Product[];
  tone: DraftTone;
  prompt?: string;
  promptPreset?: DraftPromptPreset;
}

const disclosure =
  "이 글은 쿠팡 파트너스 활동의 일환으로 일정액의 수수료를 제공받을 수 있습니다.";

function getTopicSubject(topic: string) {
  return topic.replace(/\s*추천$/, "").trim() || topic;
}

function getToneIntro(tone: DraftTone, topic: string) {
  const subject = getTopicSubject(topic);

  if (tone === "가성비 추천형") {
    return `${subject} 관련 상품을 살펴볼 때는 가격만 낮은 제품보다 가격대, 후기 흐름, 필요한 기능의 균형을 함께 보는 편이 좋습니다.`;
  }

  if (tone === "초보자 가이드형") {
    return `${subject} 관련 상품을 처음 찾아보는 분이라면 제품명보다 먼저 비교 기준을 잡아두면 선택이 훨씬 쉬워집니다.`;
  }

  return `${subject} 관련 상품을 고를 때는 상품 설명만 보는 것보다 가격대, 리뷰 수, 평점, 사용 목적을 함께 비교하는 것이 좋습니다.`;
}

function targetForProduct(product: Product, index: number) {
  if (product.note) {
    return product.note;
  }

  const targets = ["처음 구매하는 분", "가격과 후기를 함께 보는 분", "기능 차이를 비교하고 싶은 분"];
  return targets[index % targets.length];
}

function buildTitleCandidates(topic: string, productCount: number) {
  const year = new Date().getFullYear();
  const topCount = Math.max(productCount, 1);

  if (productCount <= 1) {
    return [
      `[광고] ${year}년 ${topic}, 선택 전 확인할 기준 정리`,
      `[광고] ${topic} 상품 정보와 후기 흐름 정리`,
      `[광고] ${topic} 고르는 법과 확인할 포인트`,
      `[광고] 초보자를 위한 ${topic} 구매 기준 가이드`,
      `[광고] ${topic} 선택 전에 보면 좋은 체크포인트`
    ];
  }

  return [
    `[광고] ${year}년 ${topic} TOP${topCount}, 구매 기준으로 비교`,
    `[광고] ${topic} 고르는 법과 추천 제품 비교`,
    `[광고] ${topic} 찾는다면, 가격대와 후기 흐름 비교 정리`,
    `[광고] 초보자를 위한 ${topic} 비교 가이드`,
    `[광고] ${topic} 선택 전 확인할 기준과 제품 ${topCount}가지`
  ];
}

function buildHashtags(topic: string) {
  const compact = topic.replace(/\s+/g, "");
  return ["#쿠팡파트너스", `#${compact}`, "#추천제품비교", "#블로그비교글", "#첫발행준비"].join(" ");
}

function buildTable(products: Product[]) {
  const rows = products
    .map((product, index) => {
      const reviewRating = [product.reviewMemo, product.ratingMemo].filter(Boolean).join(" / ") || "상품 상세와 후기 흐름 확인 필요";
      const summary = product.note || "가격, 후기, 용도 기준으로 비교해볼 만한 제품";
      return `| ${product.title} | ${product.priceMemo || "가격 변동 가능"} | ${reviewRating} | ${targetForProduct(product, index)} | ${summary} |`;
    })
    .join("\n");

  return `| 상품명 | 가격 메모 | 리뷰/평점 메모 | 추천 대상 | 한 줄 요약 |
|---|---|---|---|---|
${rows}`;
}

function buildProductSections(products: Product[]) {
  return products
    .map((product, index) => {
      const reviewRating = [product.reviewMemo, product.ratingMemo].filter(Boolean).join(", ") || "리뷰와 평점은 상품 페이지에서 다시 확인해보세요";
      const productLink = product.affiliateUrl || product.originalUrl || "파트너스 링크 보완 필요";
      return `### ${index + 1}. ${product.title}

- 이런 사람에게 추천: ${targetForProduct(product, index)}
- 장점으로 보이는 점: ${product.note || "구매자 후기에서 자주 언급되는 흐름을 기준으로 기본기가 좋아 보입니다."}
- 확인하면 좋은 점: ${reviewRating}. 가격은 시점에 따라 달라질 수 있으니 발행 전에 다시 확인하세요.
- 파트너스 링크: ${productLink}`;
    })
    .join("\n\n");
}

export function generatePostDraft({
  topic,
  products,
  tone,
  prompt,
  promptPreset
}: GeneratePostDraftInput): DraftPost {
  const selectedProducts = products.slice(0, 8);
  const topicSubject = getTopicSubject(topic);
  const titleCandidates = buildTitleCandidates(topic, selectedProducts.length);
  const intro = getToneIntro(tone, topic);
  const productNames = selectedProducts.map((product) => product.title).join(", ");
  const productFocus =
    selectedProducts.length === 1
      ? `${productNames} 상품 정보를 정리해보는`
      : `${productNames}을 비교해보는`;

  const body = `${disclosure}

## 도입부

${intro}

이번 글은 직접 사용 후기처럼 단정하지 않고, 상품 정보와 구매자 후기에서 자주 언급되는 흐름을 기준으로 ${productFocus} 초안입니다. 수익을 보장하거나 특정 제품이 모두에게 맞는다고 말하기보다, 첫 구매자가 확인할 기준을 정리하는 데 초점을 둡니다.

## 비교 기준

- 가격대
- 리뷰 수
- 평점
- 용도
- 추천 대상

## 비교표

${buildTable(selectedProducts)}

## 제품별 설명

${buildProductSections(selectedProducts)}

## FAQ

### ${topicSubject} 선택 기준은 무엇인가요?

사용 목적, 예산, 필수 기능, 가격대, 리뷰 흐름을 먼저 정리한 뒤 상품 설명과 최근 후기를 함께 확인하는 것이 좋습니다.

### 가격이 저렴한 제품만 골라도 괜찮나요?

저렴한 제품이 무조건 나쁜 것은 아니지만, 너무 낮은 가격대만 고르면 기능 차이를 설명하기 어렵고 수수료도 작을 수 있습니다. 가성비형, 입문자형, 프리미엄형처럼 차이가 보이는 구성이 좋습니다.

### 리뷰 수는 얼마나 중요할까요?

리뷰 수는 상품을 판단하는 참고 자료입니다. 숫자만 보지 말고 최근 후기의 흐름, 자주 언급되는 장점과 아쉬운 점, 평점 분포를 함께 보는 편이 안전합니다.

## 마무리

${topicSubject} 관련 상품을 고를 때는 먼저 사용 목적을 정하고, 그 다음 가격대와 후기 흐름을 확인해보세요. 발행 전에는 상품명과 링크가 맞는지, 가격 표현이 현재 시점과 어긋나지 않는지, 광고 표시 문구가 글 상단에 들어갔는지 다시 확인하면 좋습니다.

${buildHashtags(topic)}`;

  return {
    id: createId("draft"),
    topic,
    productIds: selectedProducts.map((product) => product.id),
    titleCandidates,
    body,
    prompt,
    promptPreset,
    createdAt: new Date().toISOString()
  };
}
