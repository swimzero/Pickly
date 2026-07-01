import { NextResponse } from "next/server";
import { generatePostDraft } from "@/lib/draftGenerator";
import { buildDefaultDraftPrompt, getDraftPromptPreset } from "@/lib/promptBuilder";
import type { DraftPromptPreset } from "@/lib/promptBuilder";
import type { DraftPost, DraftTone, Product } from "@/lib/types";
import { createId } from "@/lib/utils";

export const runtime = "nodejs";

const disclosure =
  "이 글은 쿠팡 파트너스 활동의 일환으로 일정액의 수수료를 제공받을 수 있습니다.";

const tones: DraftTone[] = ["친절한 설명형", "가성비 추천형", "초보자 가이드형"];

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}

function stringValue(value: unknown) {
  return typeof value === "string" ? value : "";
}

function sanitizeProduct(value: unknown): Product | null {
  const product = asRecord(value);
  if (!product) {
    return null;
  }

  const title = stringValue(product.title).trim();
  if (!title) {
    return null;
  }

  return {
    id: stringValue(product.id) || createId("product"),
    title,
    originalUrl: stringValue(product.originalUrl),
    affiliateUrl: stringValue(product.affiliateUrl),
    priceMemo: stringValue(product.priceMemo),
    reviewMemo: stringValue(product.reviewMemo),
    ratingMemo: stringValue(product.ratingMemo),
    note: stringValue(product.note),
    imageUrl: stringValue(product.imageUrl) || undefined,
    importedFrom: stringValue(product.importedFrom) || undefined,
    importedAt: stringValue(product.importedAt) || undefined,
    createdAt: stringValue(product.createdAt) || new Date().toISOString()
  };
}

function sanitizeTone(value: unknown): DraftTone {
  return tones.includes(value as DraftTone) ? (value as DraftTone) : "친절한 설명형";
}

function templateResponse(topic: string, products: Product[], tone: DraftTone, prompt: string, promptPreset: DraftPromptPreset, warning?: string) {
  return NextResponse.json({
    draft: generatePostDraft({ topic, products, tone, prompt, promptPreset }),
    source: "template",
    warning
  });
}

function formatProductsForPrompt(products: Product[]) {
  return products.map((product, index) => ({
    order: index + 1,
    title: product.title,
    priceMemo: product.priceMemo || "가격 메모 없음",
    reviewMemo: product.reviewMemo || "리뷰 수 메모 없음",
    ratingMemo: product.ratingMemo || "평점 메모 없음",
    note: product.note || "한 줄 메모 없음",
    originalUrl: product.originalUrl,
    affiliateUrl: product.affiliateUrl
  }));
}

function extractOutputText(response: unknown) {
  const record = asRecord(response);
  if (!record) {
    return null;
  }

  if (typeof record.output_text === "string") {
    return record.output_text;
  }

  const output = Array.isArray(record.output) ? record.output : [];
  const chunks: string[] = [];

  for (const outputItem of output) {
    const outputRecord = asRecord(outputItem);
    const content = Array.isArray(outputRecord?.content) ? outputRecord.content : [];
    for (const contentItem of content) {
      const contentRecord = asRecord(contentItem);
      if (typeof contentRecord?.text === "string") {
        chunks.push(contentRecord.text);
      }
    }
  }

  return chunks.length > 0 ? chunks.join("\n") : null;
}

function parseDraftJson(text: string) {
  const trimmed = text.trim();
  const withoutFence = trimmed.replace(/^```json\s*/i, "").replace(/```$/i, "").trim();

  try {
    return JSON.parse(withoutFence) as unknown;
  } catch {
    const start = withoutFence.indexOf("{");
    const end = withoutFence.lastIndexOf("}");
    if (start >= 0 && end > start) {
      return JSON.parse(withoutFence.slice(start, end + 1)) as unknown;
    }
    throw new Error("OpenAI 응답을 JSON으로 읽지 못했습니다.");
  }
}

function removeRiskyPhrases(body: string) {
  return body
    .replaceAll("제가 써보니", "상품 정보와 후기 흐름을 기준으로 보면")
    .replaceAll("직접 사용해보니", "상품 정보와 후기 흐름을 기준으로 보면")
    .replaceAll("내돈내산", "상품 정보 기준")
    .replaceAll("무조건 돈 버는", "수익을 보장하지 않는")
    .replaceAll("수익 보장", "수익을 보장하지 않는 안내")
    .replaceAll("월 100만원 보장", "수익 보장 표현은 사용할 수 없음");
}

function normalizeBody(body: string) {
  const cleaned = removeRiskyPhrases(body).trim();
  if (cleaned.startsWith(disclosure)) {
    return cleaned;
  }

  return `${disclosure}\n\n${cleaned.replace(disclosure, "").trim()}`;
}

function normalizeAiDraft(value: unknown, topic: string, products: Product[], prompt: string, promptPreset: DraftPromptPreset): DraftPost | null {
  const draft = asRecord(value);
  if (!draft) {
    return null;
  }

  const titleCandidates = Array.isArray(draft.titleCandidates)
    ? draft.titleCandidates.filter((title): title is string => typeof title === "string").map((title) => title.trim()).filter(Boolean)
    : [];
  const body = typeof draft.body === "string" ? draft.body : "";

  if (titleCandidates.length < 5 || !body.trim()) {
    return null;
  }

  return {
    id: createId("draft"),
    topic,
    productIds: products.map((product) => product.id),
    titleCandidates: titleCandidates.slice(0, 5),
    body: normalizeBody(body),
    prompt,
    promptPreset,
    createdAt: new Date().toISOString()
  };
}

async function requestOpenAiDraft(topic: string, products: Product[], tone: DraftTone, prompt: string, promptPreset: DraftPromptPreset) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    return null;
  }

  const response = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model: process.env.OPENAI_MODEL || "gpt-4.1",
      instructions:
        "당신은 쿠팡 파트너스 첫 발행을 돕는 한국어 콘텐츠 작성 도우미입니다. 수익 보장, 자동 수익화, 직접 사용 후기, 내돈내산 표현을 쓰지 마세요. 쿠팡 공식 서비스처럼 보이는 표현도 피하세요. 광고 표시 문구는 본문 맨 앞에 반드시 넣으세요.",
      input: JSON.stringify({
        task: "아래 userPrompt를 최우선 작성 지시문으로 사용해 네이버 블로그에 붙여넣을 수 있는 쿠팡 파트너스 완성 원고를 만드세요.",
        topic,
        tone,
        promptPreset,
        disclosure,
        products: formatProductsForPrompt(products),
        userPrompt: prompt,
        outputRules: [
          "titleCandidates는 정확히 5개",
          "모든 제목은 [광고]로 시작",
          promptPreset === "single-product"
            ? "body는 광고 표시, 도입부, 구매 전 기준, 상품 정보 정리, 이런 사람에게 추천, 확인할 점, FAQ, 마무리, 해시태그 순서"
            : "body는 광고 표시, 도입부, 비교 기준, 비교표, 제품별 설명, FAQ, 마무리, 해시태그 순서",
          "파트너스 링크가 있으면 제품별 설명에 포함",
          "제가 써보니, 직접 사용해보니, 내돈내산 금지",
          "구매자 후기에서 자주 언급되는 흐름을 기준으로 같은 중립 표현 사용"
        ]
      }),
      text: {
        format: {
          type: "json_schema",
          name: "pickly_draft",
          schema: {
            type: "object",
            additionalProperties: false,
            required: ["titleCandidates", "body"],
            properties: {
              titleCandidates: {
                type: "array",
                minItems: 5,
                maxItems: 5,
                items: { type: "string" }
              },
              body: { type: "string" }
            }
          }
        }
      },
      max_output_tokens: 3000
    })
  });

  if (!response.ok) {
    throw new Error(`OpenAI 응답 오류: ${response.status}`);
  }

  const json = (await response.json()) as unknown;
  const outputText = extractOutputText(json);
  if (!outputText) {
    throw new Error("OpenAI 응답 본문이 비어 있습니다.");
  }

  return normalizeAiDraft(parseDraftJson(outputText), topic, products, prompt, promptPreset);
}

export async function POST(request: Request) {
  let payload: unknown;

  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ message: "요청 본문을 읽지 못했습니다." }, { status: 400 });
  }

  const body = asRecord(payload);
  const topic = stringValue(body?.topic).trim();
  const products = Array.isArray(body?.products) ? body.products.map(sanitizeProduct).filter((product): product is Product => Boolean(product)) : [];
  const tone = sanitizeTone(body?.tone);
  const promptPreset = getDraftPromptPreset(products);
  const prompt =
    stringValue(body?.prompt).trim() ||
    buildDefaultDraftPrompt({
      topic,
      products,
      tone
    });

  if (!topic) {
    return NextResponse.json({ message: "글 주제가 필요합니다." }, { status: 400 });
  }

  if (products.length < 1) {
    return NextResponse.json({ message: "상품을 1개 이상 선택해주세요." }, { status: 400 });
  }

  if (!process.env.OPENAI_API_KEY) {
    return templateResponse(topic, products, tone, prompt, promptPreset);
  }

  try {
    const draft = await requestOpenAiDraft(topic, products, tone, prompt, promptPreset);
    if (!draft) {
      return templateResponse(topic, products, tone, prompt, promptPreset, "AI 응답 형식이 맞지 않아 템플릿 초안으로 만들었어요.");
    }

    return NextResponse.json({ draft, source: "openai" });
  } catch {
    return templateResponse(topic, products, tone, prompt, promptPreset, "AI 초안 생성 중 문제가 있어 템플릿 초안으로 만들었어요.");
  }
}
