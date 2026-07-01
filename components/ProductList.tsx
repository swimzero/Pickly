import { Edit3, ExternalLink, Trash2 } from "lucide-react";
import type { Product } from "@/lib/types";
import { Button } from "./Button";

interface ProductListProps {
  products: Product[];
  onEdit: (product: Product) => void;
  onDelete: (productId: string) => void;
}

export function ProductList({ products, onEdit, onDelete }: ProductListProps) {
  if (products.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
        저장된 상품이 아직 없습니다. 쿠팡 링크를 하나 붙여넣어 상품 카드를 만들어보세요.
      </div>
    );
  }

  return (
    <div className="grid gap-4">
      {products.map((product) => (
        <article key={product.id} className="rounded-lg border border-slate-200 bg-white p-5 shadow-soft">
          <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
            <div className="flex min-w-0 gap-4">
              {product.imageUrl ? (
                <img className="h-20 w-20 shrink-0 rounded-lg border border-slate-200 bg-slate-50 object-cover" src={product.imageUrl} alt="" />
              ) : (
                <div className="grid h-20 w-20 shrink-0 place-items-center rounded-lg border border-slate-200 bg-slate-50 text-xs font-bold text-slate-400">
                  Pickly
                </div>
              )}
              <div className="min-w-0">
                <p className="text-sm font-semibold text-mint">상품 카드</p>
                <h3 className="mt-1 text-lg font-bold text-ink">{product.title}</h3>
                <p className="mt-2 text-sm leading-6 text-slate-600">{product.note || "상품 정보와 후기 흐름을 발행 전에 확인하세요."}</p>
              </div>
            </div>
            <div className="flex shrink-0 gap-2">
              <Button type="button" variant="secondary" size="sm" icon={<Edit3 className="h-4 w-4" />} onClick={() => onEdit(product)}>
                수정
              </Button>
              <Button type="button" variant="danger" size="sm" icon={<Trash2 className="h-4 w-4" />} onClick={() => onDelete(product.id)}>
                삭제
              </Button>
            </div>
          </div>
          <div className="mt-4 grid gap-3 text-sm text-slate-600 md:grid-cols-3">
            <span className="rounded-lg bg-slate-50 px-3 py-2">{product.priceMemo || "가격 메모 없음"}</span>
            <span className="rounded-lg bg-slate-50 px-3 py-2">{product.reviewMemo || "리뷰 메모 없음"}</span>
            <span className="rounded-lg bg-slate-50 px-3 py-2">{product.ratingMemo || "평점 메모 없음"}</span>
          </div>
          <div className="mt-4 flex flex-wrap gap-2 text-sm">
            {product.originalUrl ? (
              <a className="inline-flex items-center gap-1 rounded-lg bg-blue-50 px-3 py-2 font-semibold text-blue-800" href={product.originalUrl} target="_blank" rel="noreferrer">
                상품 URL <ExternalLink className="h-3.5 w-3.5" />
              </a>
            ) : null}
            {product.affiliateUrl ? (
              <a className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-3 py-2 font-semibold text-emerald-800" href={product.affiliateUrl} target="_blank" rel="noreferrer">
                파트너스 링크 <ExternalLink className="h-3.5 w-3.5" />
              </a>
            ) : (
              <span className="inline-flex items-center rounded-lg bg-amber-50 px-3 py-2 font-semibold text-amber-800">
                파트너스 링크 보완 필요
              </span>
            )}
          </div>
        </article>
      ))}
    </div>
  );
}
