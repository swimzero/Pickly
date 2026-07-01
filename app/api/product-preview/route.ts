import type { NextRequest } from "next/server";
import crypto from "crypto";
import type { ProductPreview } from "@/lib/types";

export const runtime = "nodejs";

const DESKTOP_USER_AGENT =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36";
const MOBILE_USER_AGENT =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1";

interface ProductIdentity {
  productId?: string;
  itemId?: string;
  vendorItemId?: string;
  query?: string;
}

interface FetchAttempt {
  label: string;
  url: string;
  status?: number;
  ok: boolean;
  reason?: string;
}

interface PartnersProduct {
  productId?: number | string;
  productName?: string;
  productPrice?: number | string;
  productImage?: string;
  productUrl?: string;
  categoryName?: string;
}

interface FetchResult extends FetchAttempt {
  finalUrl: URL;
  html: string;
}

interface ParsedProduct {
  title?: string;
  imageUrl?: string;
  priceMemo?: string;
  reviewMemo?: string;
  ratingMemo?: string;
  fields: string[];
}

function isAllowedCoupangUrl(url: URL) {
  const host = url.hostname.toLowerCase();
  return host === "coupang.com" || host.endsWith(".coupang.com");
}

function decodeEntities(value: string) {
  return value
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCharCode(parseInt(code, 16)));
}

function cleanText(value?: string | number | null) {
  if (value === undefined || value === null) {
    return "";
  }

  return decodeEntities(String(value))
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .replace(/\s*[-|]\s*쿠팡!?$/i, "")
    .trim();
}

function cleanUrl(value?: string | null) {
  const text = cleanText(value);
  if (!text) {
    return "";
  }

  if (text.startsWith("//")) {
    return `https:${text}`;
  }

  return text;
}

function formatPrice(value: string | number) {
  const number = Number(String(value).replace(/[^\d.]/g, ""));
  if (!Number.isFinite(number) || number <= 0) {
    return cleanText(String(value));
  }

  return `${Math.round(number).toLocaleString("ko-KR")}원`;
}

function formatCount(value: string | number) {
  const number = Number(String(value).replace(/[^\d]/g, ""));
  if (!Number.isFinite(number) || number <= 0) {
    return "";
  }

  return number.toLocaleString("ko-KR");
}

function extractMeta(html: string, key: string) {
  const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const propertyFirst = new RegExp(
    `<meta[^>]+(?:property|name)=["']${escaped}["'][^>]+content=["']([^"']+)["'][^>]*>`,
    "i"
  );
  const contentFirst = new RegExp(
    `<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${escaped}["'][^>]*>`,
    "i"
  );

  return cleanText(propertyFirst.exec(html)?.[1] ?? contentFirst.exec(html)?.[1]);
}

function extractTitleTag(html: string) {
  return cleanText(/<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1]);
}

function extractIdentity(url: URL): ProductIdentity {
  const pathMatch = /\/(?:vp\/|vm\/)?products\/(\d+)/.exec(url.pathname);

  return {
    productId: pathMatch?.[1] ?? undefined,
    itemId: url.searchParams.get("itemId") ?? undefined,
    vendorItemId: url.searchParams.get("vendorItemId") ?? undefined,
    query: cleanText(url.searchParams.get("q")) || undefined
  };
}

function findProductJson(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object") {
    return null;
  }

  if (Array.isArray(value)) {
    for (const item of value) {
      const found = findProductJson(item);
      if (found) {
        return found;
      }
    }
    return null;
  }

  const record = value as Record<string, unknown>;
  const type = record["@type"];
  const types = Array.isArray(type) ? type : [type];
  if (types.some((item) => String(item).toLowerCase() === "product")) {
    return record;
  }

  for (const nested of Object.values(record)) {
    const found = findProductJson(nested);
    if (found) {
      return found;
    }
  }

  return null;
}

function extractJsonLdProduct(html: string): ParsedProduct {
  const matches = html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi);

  for (const match of matches) {
    const raw = decodeEntities(match[1]).replace(/^\s*<!--/, "").replace(/-->\s*$/, "").trim();
    try {
      const parsed = JSON.parse(raw) as unknown;
      const product = findProductJson(parsed);
      if (!product) {
        continue;
      }

      const aggregateRating = product.aggregateRating as Record<string, unknown> | undefined;
      const offers = Array.isArray(product.offers) ? product.offers[0] : product.offers;
      const offerRecord = offers && typeof offers === "object" ? (offers as Record<string, unknown>) : undefined;
      const reviewCount = formatCount(aggregateRating?.reviewCount as string);

      return compactParsed({
        title: cleanText(product.name as string),
        imageUrl: pickImage(product.image),
        priceMemo: offerRecord?.price ? formatPrice(offerRecord.price as string) : "",
        reviewMemo: reviewCount ? `리뷰 ${reviewCount}개` : "",
        ratingMemo: aggregateRating?.ratingValue ? `평점 ${cleanText(aggregateRating.ratingValue as string)}` : "",
        fields: []
      });
    } catch {
      continue;
    }
  }

  return { fields: [] };
}

function pickImage(value: unknown) {
  if (Array.isArray(value)) {
    return cleanUrl(value[0] as string);
  }

  return cleanUrl(value as string);
}

function walkJson(value: unknown, visit: (record: Record<string, unknown>) => void, depth = 0) {
  if (!value || typeof value !== "object" || depth > 9) {
    return;
  }

  if (Array.isArray(value)) {
    for (const item of value.slice(0, 80)) {
      walkJson(item, visit, depth + 1);
    }
    return;
  }

  const record = value as Record<string, unknown>;
  visit(record);
  for (const nested of Object.values(record).slice(0, 120)) {
    walkJson(nested, visit, depth + 1);
  }
}

function readRecordString(record: Record<string, unknown>, keys: string[]) {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === "string" || typeof value === "number") {
      const text = cleanText(value);
      if (text) {
        return text;
      }
    }
  }

  return "";
}

function extractJsonStateProduct(html: string): ParsedProduct {
  const scripts = [
    ...html.matchAll(/<script[^>]+id=["']__NEXT_DATA__["'][^>]*>([\s\S]*?)<\/script>/gi),
    ...html.matchAll(/<script[^>]*>\s*window\.__(?:PRELOADED|INITIAL)_STATE__\s*=\s*({[\s\S]*?})\s*;?\s*<\/script>/gi)
  ];

  let best: ParsedProduct = { fields: [] };
  let bestScore = 0;

  for (const script of scripts) {
    const raw = decodeEntities(script[1]).trim();
    try {
      const parsed = JSON.parse(raw) as unknown;
      walkJson(parsed, (record) => {
        const title = readRecordString(record, [
          "productName",
          "itemName",
          "title",
          "name",
          "displayName",
          "productTitle"
        ]);
        const price = readRecordString(record, [
          "salePrice",
          "finalPrice",
          "price",
          "discountPrice",
          "originalPrice"
        ]);
        const imageUrl = readRecordString(record, [
          "imageUrl",
          "image",
          "thumbnail",
          "thumbnailImage",
          "productImage"
        ]);
        const rating = readRecordString(record, ["ratingAverage", "ratingValue", "rating", "averageRating"]);
        const reviewCount = readRecordString(record, ["reviewCount", "ratingCount", "reviewTotalCount", "productReviewCount"]);
        const candidate = compactParsed({
          title,
          imageUrl: cleanUrl(imageUrl),
          priceMemo: price ? formatPrice(price) : "",
          reviewMemo: reviewCount ? `리뷰 ${formatCount(reviewCount)}개` : "",
          ratingMemo: rating ? `평점 ${rating}` : "",
          fields: []
        });
        const score = candidate.fields.length + (candidate.title ? 2 : 0) + (candidate.imageUrl ? 1 : 0);
        if (score > bestScore) {
          best = candidate;
          bestScore = score;
        }
      });
    } catch {
      continue;
    }
  }

  return best;
}

function extractPatternProduct(html: string): ParsedProduct {
  const title = extractMeta(html, "og:title") || extractMeta(html, "twitter:title") || extractTitleTag(html);
  const imageUrl = cleanUrl(extractMeta(html, "og:image") || extractMeta(html, "twitter:image"));
  const priceMatch = /([0-9]{1,3}(?:,[0-9]{3})+)\s*원/.exec(html);
  const reviewMatch = /(?:상품평|리뷰)\s*([0-9,]+)\s*개/.exec(html);
  const ratingMatch = /(?:평점|ratingValue)["':\s]*([0-9.]+)/i.exec(html);

  return compactParsed({
    title: /access denied/i.test(title) ? "" : title,
    imageUrl,
    priceMemo: priceMatch?.[1] ? formatPrice(priceMatch[1]) : "",
    reviewMemo: reviewMatch?.[1] ? `리뷰 ${formatCount(reviewMatch[1])}개` : "",
    ratingMemo: ratingMatch?.[1] ? `평점 ${ratingMatch[1]}` : "",
    fields: []
  });
}

function compactParsed(parsed: ParsedProduct): ParsedProduct {
  const fields = [
    parsed.title ? "상품명" : "",
    parsed.imageUrl ? "이미지" : "",
    parsed.priceMemo ? "가격" : "",
    parsed.reviewMemo ? "리뷰" : "",
    parsed.ratingMemo ? "평점" : ""
  ].filter(Boolean);

  return {
    ...parsed,
    title: parsed.title || undefined,
    imageUrl: parsed.imageUrl || undefined,
    priceMemo: parsed.priceMemo || undefined,
    reviewMemo: parsed.reviewMemo || undefined,
    ratingMemo: parsed.ratingMemo || undefined,
    fields
  };
}

function mergeParsed(...items: ParsedProduct[]): ParsedProduct {
  const merged = items.reduce<ParsedProduct>(
    (current, item) => ({
      title: current.title || item.title,
      imageUrl: current.imageUrl || item.imageUrl,
      priceMemo: current.priceMemo || item.priceMemo,
      reviewMemo: current.reviewMemo || item.reviewMemo,
      ratingMemo: current.ratingMemo || item.ratingMemo,
      fields: []
    }),
    { fields: [] }
  );

  return compactParsed(merged);
}

function parseProductHtml(html: string): ParsedProduct {
  return mergeParsed(extractJsonLdProduct(html), extractJsonStateProduct(html), extractPatternProduct(html));
}

function buildCandidateUrls(inputUrl: URL, identity: ProductIdentity) {
  const candidates: Array<{ label: string; url: URL; mobile?: boolean }> = [
    { label: "입력한 링크", url: inputUrl }
  ];

  if (identity.productId) {
    const params = new URLSearchParams();
    if (identity.itemId) params.set("itemId", identity.itemId);
    if (identity.vendorItemId) params.set("vendorItemId", identity.vendorItemId);
    if (identity.query) params.set("q", identity.query);
    const suffix = params.toString() ? `?${params.toString()}` : "";
    candidates.push(
      {
        label: "데스크톱 상품 페이지",
        url: new URL(`https://www.coupang.com/vp/products/${identity.productId}${suffix}`)
      },
      {
        label: "모바일 상품 페이지",
        url: new URL(`https://m.coupang.com/vm/products/${identity.productId}${suffix}`),
        mobile: true
      }
    );
  }

  if (identity.query) {
    candidates.push(
      {
        label: "데스크톱 검색 결과",
        url: new URL(`https://www.coupang.com/np/search?q=${encodeURIComponent(identity.query)}`)
      },
      {
        label: "모바일 검색 결과",
        url: new URL(`https://m.coupang.com/nm/search?q=${encodeURIComponent(identity.query)}`),
        mobile: true
      }
    );
  }

  if (identity.productId) {
    const reviewParams = new URLSearchParams({
      productId: identity.productId,
      page: "1",
      size: "5",
      sortBy: "ORDER_SCORE_DESC",
      ratings: "",
      q: "",
      viRoleCode: "3",
      ratingSummary: "true"
    });
    if (identity.itemId) reviewParams.set("itemId", identity.itemId);
    if (identity.vendorItemId) reviewParams.set("vendorItemId", identity.vendorItemId);
    candidates.push({
      label: "리뷰 요약 API",
      url: new URL(`https://www.coupang.com/vp/product/reviews?${reviewParams.toString()}`)
    });
  }

  const seen = new Set<string>();
  return candidates.filter((candidate) => {
    const key = candidate.url.toString();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

async function fetchCandidate(candidate: { label: string; url: URL; mobile?: boolean }, referer?: string): Promise<FetchResult> {
  let currentUrl = candidate.url;

  for (let index = 0; index < 4; index += 1) {
    if (!isAllowedCoupangUrl(currentUrl)) {
      throw new Error("쿠팡 외부 링크로 이동했습니다.");
    }

    const response = await fetch(currentUrl, {
      redirect: "manual",
      signal: AbortSignal.timeout(4500),
      headers: {
        "User-Agent": candidate.mobile ? MOBILE_USER_AGENT : DESKTOP_USER_AGENT,
        Accept: "text/html,application/xhtml+xml,application/xml,application/json;q=0.9,*/*;q=0.8",
        "Accept-Language": "ko-KR,ko;q=0.9,en-US;q=0.8,en;q=0.7",
        Referer: referer ?? candidate.url.toString()
      }
    });

    const location = response.headers.get("location");
    if (location && response.status >= 300 && response.status < 400) {
      currentUrl = new URL(location, currentUrl);
      continue;
    }

    const html = await response.text();
    if (!response.ok) {
      throw new Error(`${response.status} ${extractTitleTag(html) || response.statusText || "응답 실패"}`);
    }

    return {
      label: candidate.label,
      url: candidate.url.toString(),
      status: response.status,
      ok: true,
      finalUrl: currentUrl,
      html
    };
  }

  throw new Error("링크 이동이 너무 많습니다.");
}

async function readProductFromCoupang(inputUrl: URL, identity: ProductIdentity) {
  const candidates = buildCandidateUrls(inputUrl, identity);
  const attempts: FetchAttempt[] = [];

  for (const candidate of candidates) {
    try {
      const result = await fetchCandidate(candidate, inputUrl.toString());
      attempts.push(result);
      const parsed = parseProductHtml(result.html);
      const useful = parsed.title || parsed.imageUrl || parsed.priceMemo || parsed.reviewMemo || parsed.ratingMemo;
      if (useful) {
        return { result, parsed, attempts };
      }
    } catch (error) {
      attempts.push({
        label: candidate.label,
        url: candidate.url.toString(),
        ok: false,
        reason: error instanceof Error ? error.message : "읽기 실패"
      });
    }
  }

  return { attempts };
}

function formatAttempts(attempts: FetchAttempt[]) {
  return attempts.map((attempt) => {
    if (attempt.ok) {
      return `${attempt.label} ${attempt.status ?? 200}`;
    }

    return `${attempt.label} 실패: ${attempt.reason}`;
  });
}

function getSignedDate() {
  const now = new Date();
  const year = String(now.getUTCFullYear()).slice(2);
  const month = String(now.getUTCMonth() + 1).padStart(2, "0");
  const day = String(now.getUTCDate()).padStart(2, "0");
  const hour = String(now.getUTCHours()).padStart(2, "0");
  const minute = String(now.getUTCMinutes()).padStart(2, "0");
  const second = String(now.getUTCSeconds()).padStart(2, "0");

  return `${year}${month}${day}T${hour}${minute}${second}Z`;
}

function signPartnersRequest(method: string, path: string, query: string) {
  const accessKey = process.env.COUPANG_PARTNERS_ACCESS_KEY;
  const secretKey = process.env.COUPANG_PARTNERS_SECRET_KEY;

  if (!accessKey || !secretKey) {
    return null;
  }

  const signedDate = getSignedDate();
  const message = signedDate + method.toUpperCase() + path + query;
  const signature = crypto.createHmac("sha256", secretKey).update(message).digest("hex");

  return `CEA algorithm=HmacSHA256, access-key=${accessKey}, signed-date=${signedDate}, signature=${signature}`;
}

async function readProductFromPartnersApi(inputUrl: URL, identity: ProductIdentity) {
  const keyword = identity.query;
  if (!keyword) {
    return {
      attempt: {
        label: "쿠팡 파트너스 API",
        url: "상품 검색",
        ok: false,
        reason: "URL에 검색어 q가 없어 상품 검색을 건너뜀"
      } satisfies FetchAttempt
    };
  }

  const path = "/v2/providers/affiliate_open_api/apis/openapi/products/search";
  const query = new URLSearchParams({ keyword, limit: "10" }).toString();
  const authorization = signPartnersRequest("GET", path, query);

  if (!authorization) {
    return {
      attempt: {
        label: "쿠팡 파트너스 API",
        url: path,
        ok: false,
        reason: "API 키가 설정되지 않음"
      } satisfies FetchAttempt
    };
  }

  const url = `https://api-gateway.coupang.com${path}?${query}`;
  try {
    const response = await fetch(url, {
      signal: AbortSignal.timeout(5000),
      headers: {
        Authorization: authorization,
        "Content-Type": "application/json"
      }
    });
    const text = await response.text();

    if (!response.ok) {
      return {
        attempt: {
          label: "쿠팡 파트너스 API",
          url,
          status: response.status,
          ok: false,
          reason: `${response.status} ${cleanText(text).slice(0, 80) || response.statusText}`
        } satisfies FetchAttempt
      };
    }

    const json = JSON.parse(text) as { data?: { productData?: PartnersProduct[] } };
    const products = json.data?.productData ?? [];
    const matched =
      products.find((product) => identity.productId && String(product.productId) === identity.productId) ??
      products[0];

    if (!matched) {
      return {
        attempt: {
          label: "쿠팡 파트너스 API",
          url,
          status: response.status,
          ok: false,
          reason: "검색 결과 없음"
        } satisfies FetchAttempt
      };
    }

    const parsed = compactParsed({
      title: cleanText(matched.productName),
      imageUrl: cleanUrl(matched.productImage),
      priceMemo: matched.productPrice ? formatPrice(matched.productPrice) : "",
      reviewMemo: "",
      ratingMemo: "",
      fields: []
    });

    const attempt: FetchAttempt = {
      label: "쿠팡 파트너스 API",
      url,
      status: response.status,
      ok: true
    };

    const preview: ProductPreview = {
      title: parsed.title || createFallbackTitle(identity),
      originalUrl: inputUrl.toString(),
      affiliateUrl: cleanUrl(matched.productUrl) || "",
      imageUrl: parsed.imageUrl,
      priceMemo: parsed.priceMemo ?? "",
      reviewMemo: "",
      ratingMemo: "",
      note: [
        "쿠팡 파트너스 API 상품 검색으로 불러온 정보입니다.",
        matched.categoryName ? `카테고리 ${matched.categoryName}` : "",
        identity.productId ? `URL 상품번호 ${identity.productId}` : "",
        "발행 전 가격과 상품명을 다시 확인하세요."
      ]
        .filter(Boolean)
        .join(" "),
      productId: identity.productId ?? cleanText(matched.productId),
      source: "partners-link",
      importedFields: parsed.fields,
      attempts: formatAttempts([attempt])
    };

    return { attempt, preview };
  } catch (error) {
    return {
      attempt: {
        label: "쿠팡 파트너스 API",
        url,
        ok: false,
        reason: error instanceof Error ? error.message : "요청 실패"
      } satisfies FetchAttempt
    };
  }
}

function createFallbackTitle(identity: ProductIdentity) {
  const titleBase = identity.query || "쿠팡 상품";
  return identity.productId ? `${titleBase} 상품 ${identity.productId}` : `${titleBase} 상품`;
}

function createFallbackPreview(inputUrl: URL, identity: ProductIdentity, attempts: FetchAttempt[]): ProductPreview {
  const details = [
    identity.productId ? `상품번호 ${identity.productId}` : "",
    identity.itemId ? `itemId ${identity.itemId}` : "",
    identity.vendorItemId ? `vendorItemId ${identity.vendorItemId}` : ""
  ].filter(Boolean);
  const attemptSummary = formatAttempts(attempts);

  return {
    title: createFallbackTitle(identity),
    originalUrl: inputUrl.toString(),
    affiliateUrl: inputUrl.hostname.toLowerCase() === "link.coupang.com" ? inputUrl.toString() : "",
    priceMemo: "",
    reviewMemo: "",
    ratingMemo: "",
    note: [
      "쿠팡이 서버 직접접속을 제한해 링크에서 확인 가능한 정보만 채웠습니다.",
      details.length > 0 ? details.join(" / ") : "",
      "상품명, 가격, 리뷰, 평점은 발행 전에 직접 확인해 주세요."
    ]
      .filter(Boolean)
      .join(" "),
    productId: identity.productId,
    source: "manual-fallback",
    importedFields: details.length > 0 ? ["상품 식별자"] : [],
    attempts: attemptSummary,
    warning: attemptSummary.length > 0 ? attemptSummary.join(" · ") : "직접접속 가능한 쿠팡 응답을 찾지 못했습니다."
  };
}

function createPreview(inputUrl: URL, result: FetchResult, parsed: ParsedProduct, identity: ProductIdentity, attempts: FetchAttempt[]): ProductPreview {
  const isPartnersLink = inputUrl.hostname.toLowerCase() === "link.coupang.com";

  return {
    title: parsed.title || createFallbackTitle(identity),
    originalUrl: result.finalUrl.toString(),
    affiliateUrl: isPartnersLink ? inputUrl.toString() : "",
    imageUrl: parsed.imageUrl,
    priceMemo: parsed.priceMemo ?? "",
    reviewMemo: parsed.reviewMemo ?? "",
    ratingMemo: parsed.ratingMemo ?? "",
    note: [
      `${result.label}에서 ${parsed.fields.length > 0 ? parsed.fields.join(", ") : "상품 정보"}를 불러왔습니다.`,
      identity.productId ? `상품번호 ${identity.productId}` : "",
      "발행 전 가격과 후기를 다시 확인하세요."
    ]
      .filter(Boolean)
      .join(" "),
    productId: identity.productId,
    source: isPartnersLink ? "partners-link" : "coupang-page",
    importedFields: parsed.fields,
    attempts: formatAttempts(attempts)
  };
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as { url?: string };
    const rawUrl = body.url?.trim();

    if (!rawUrl) {
      return Response.json({ message: "쿠팡 링크를 입력해주세요." }, { status: 400 });
    }

    const inputUrl = new URL(rawUrl);
    if (!["http:", "https:"].includes(inputUrl.protocol) || !isAllowedCoupangUrl(inputUrl)) {
      return Response.json({ message: "쿠팡 상품 링크나 쿠팡 파트너스 링크만 사용할 수 있습니다." }, { status: 400 });
    }

    const identity = extractIdentity(inputUrl);
    const partnersResult = await readProductFromPartnersApi(inputUrl, identity);
    if (partnersResult.preview) {
      return Response.json(partnersResult.preview);
    }

    const readResult = await readProductFromCoupang(inputUrl, identity);
    const attempts = partnersResult.attempt ? [partnersResult.attempt, ...readResult.attempts] : readResult.attempts;

    if (readResult.result && readResult.parsed) {
      return Response.json(createPreview(inputUrl, readResult.result, readResult.parsed, identity, attempts));
    }

    return Response.json(createFallbackPreview(inputUrl, identity, attempts));
  } catch (error) {
    const message = error instanceof Error ? error.message : "상품 정보를 불러오지 못했습니다.";
    return Response.json({ message }, { status: 422 });
  }
}
