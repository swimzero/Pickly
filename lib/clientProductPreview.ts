import type { ProductPreview } from "./types";

interface ClientProductIdentity {
  productId?: string;
  itemId?: string;
  vendorItemId?: string;
  query?: string;
}

function cleanText(value: string | null) {
  return (value ?? "").replace(/\s+/g, " ").trim();
}

function isAllowedCoupangUrl(url: URL) {
  const host = url.hostname.toLowerCase();
  return host === "coupang.com" || host.endsWith(".coupang.com");
}

function extractIdentity(url: URL): ClientProductIdentity {
  const pathMatch = /\/(?:vp\/|vm\/)?products\/(\d+)/.exec(url.pathname);

  return {
    productId: pathMatch?.[1],
    itemId: url.searchParams.get("itemId") ?? undefined,
    vendorItemId: url.searchParams.get("vendorItemId") ?? undefined,
    query: cleanText(url.searchParams.get("q")) || undefined
  };
}

function createFallbackTitle(identity: ClientProductIdentity) {
  const titleBase = identity.query || "쿠팡 상품";
  return identity.productId ? `${titleBase} 상품 ${identity.productId}` : `${titleBase} 상품`;
}

export function createClientProductPreview(rawUrl: string): ProductPreview {
  const inputUrl = new URL(rawUrl);
  if (!["http:", "https:"].includes(inputUrl.protocol) || !isAllowedCoupangUrl(inputUrl)) {
    throw new Error("쿠팡 상품 링크나 쿠팡 파트너스 링크만 사용할 수 있습니다.");
  }

  const identity = extractIdentity(inputUrl);
  const details = [
    identity.productId ? `상품번호 ${identity.productId}` : "",
    identity.itemId ? `itemId ${identity.itemId}` : "",
    identity.vendorItemId ? `vendorItemId ${identity.vendorItemId}` : ""
  ].filter(Boolean);

  return {
    title: createFallbackTitle(identity),
    originalUrl: inputUrl.toString(),
    affiliateUrl: inputUrl.hostname.toLowerCase() === "link.coupang.com" ? inputUrl.toString() : "",
    priceMemo: "",
    reviewMemo: "",
    ratingMemo: "",
    note: [
      "정적 배포 환경에서는 서버 자동 조회 없이 링크에서 확인 가능한 정보만 채웠습니다.",
      details.length > 0 ? details.join(" / ") : "",
      "상품명, 가격, 리뷰, 평점은 발행 전에 직접 확인해 주세요."
    ]
      .filter(Boolean)
      .join(" "),
    productId: identity.productId,
    source: "manual-fallback",
    importedFields: details.length > 0 ? ["상품 식별자"] : [],
    attempts: ["브라우저 fallback: 링크 정보만 사용"],
    warning: "GitHub Pages 같은 정적 배포에서는 서버에서 쿠팡 페이지를 대신 읽을 수 없어 기본 정보만 채웁니다."
  };
}
