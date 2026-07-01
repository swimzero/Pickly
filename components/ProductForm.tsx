"use client";

import { FormEvent, useEffect, useState } from "react";
import { Download, Link as LinkIcon, Save, X } from "lucide-react";
import { createClientProductPreview } from "@/lib/clientProductPreview";
import type { Product, ProductPreview } from "@/lib/types";
import { createId } from "@/lib/utils";
import { Button } from "./Button";

const emptyProduct = {
  title: "",
  originalUrl: "",
  affiliateUrl: "",
  priceMemo: "",
  reviewMemo: "",
  ratingMemo: "",
  note: "",
  imageUrl: "",
  importedFrom: "",
  importedAt: ""
};

interface ProductFormProps {
  initialProduct?: Product | null;
  onSubmit: (product: Product) => void;
  onCancelEdit?: () => void;
}

export function ProductForm({ initialProduct, onSubmit, onCancelEdit }: ProductFormProps) {
  const [values, setValues] = useState(emptyProduct);
  const [importUrl, setImportUrl] = useState("");
  const [isImporting, setIsImporting] = useState(false);
  const [message, setMessage] = useState("");
  const [attempts, setAttempts] = useState<string[]>([]);

  useEffect(() => {
    if (initialProduct) {
      setValues({
        title: initialProduct.title,
        originalUrl: initialProduct.originalUrl,
        affiliateUrl: initialProduct.affiliateUrl,
        priceMemo: initialProduct.priceMemo,
        reviewMemo: initialProduct.reviewMemo,
        ratingMemo: initialProduct.ratingMemo,
        note: initialProduct.note,
        imageUrl: initialProduct.imageUrl ?? "",
        importedFrom: initialProduct.importedFrom ?? "",
        importedAt: initialProduct.importedAt ?? ""
      });
      setImportUrl(initialProduct.importedFrom || initialProduct.originalUrl || initialProduct.affiliateUrl);
    } else {
      setValues(emptyProduct);
      setImportUrl("");
    }
    setMessage("");
    setAttempts([]);
  }, [initialProduct]);

  function updateField(field: keyof typeof emptyProduct, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
  }

  async function importProduct() {
    const nextImportUrl = importUrl.trim();
    if (!nextImportUrl) {
      setMessage("쿠팡 상품 링크나 파트너스 링크를 먼저 붙여넣어주세요.");
      return;
    }

    setIsImporting(true);
    setMessage("상품 정보를 불러오는 중입니다.");

    try {
      const response = await fetch("/api/product-preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: nextImportUrl })
      });
      const preview = (await response.json()) as ProductPreview | { message?: string };

      if (!response.ok) {
        throw new Error("message" in preview ? preview.message : "상품 정보를 불러오지 못했습니다.");
      }

      const productPreview = preview as ProductPreview;
      setAttempts(productPreview.attempts ?? []);
      setValues((current) => ({
        title: productPreview.title || current.title,
        originalUrl: productPreview.originalUrl || current.originalUrl,
        affiliateUrl: productPreview.affiliateUrl || current.affiliateUrl,
        priceMemo: productPreview.priceMemo || current.priceMemo,
        reviewMemo: productPreview.reviewMemo || current.reviewMemo,
        ratingMemo: productPreview.ratingMemo || current.ratingMemo,
        note: productPreview.note || current.note,
        imageUrl: productPreview.imageUrl ?? current.imageUrl,
        importedFrom: nextImportUrl,
        importedAt: new Date().toISOString()
      }));
      setMessage(
        productPreview.source === "manual-fallback"
          ? "쿠팡이 상세 정보 직접접속을 제한해 URL에서 확인 가능한 정보만 채웠어요. 상품명과 가격 메모만 보완하면 저장할 수 있습니다."
          : `${productPreview.importedFields?.join(", ") || "가능한 상품 정보"}를 자동으로 채웠어요. 부족한 부분만 확인해 주세요.`
      );
    } catch {
      try {
        const productPreview = createClientProductPreview(nextImportUrl);
        setAttempts(productPreview.attempts ?? []);
        setValues((current) => ({
          title: productPreview.title || current.title,
          originalUrl: productPreview.originalUrl || current.originalUrl,
          affiliateUrl: productPreview.affiliateUrl || current.affiliateUrl,
          priceMemo: productPreview.priceMemo || current.priceMemo,
          reviewMemo: productPreview.reviewMemo || current.reviewMemo,
          ratingMemo: productPreview.ratingMemo || current.ratingMemo,
          note: productPreview.note || current.note,
          imageUrl: productPreview.imageUrl ?? current.imageUrl,
          importedFrom: nextImportUrl,
          importedAt: new Date().toISOString()
        }));
        setMessage(productPreview.warning ?? "서버 자동 조회가 어려워 링크에서 확인 가능한 정보만 채웠어요.");
      } catch (fallbackError) {
        setAttempts([]);
        setMessage(fallbackError instanceof Error ? fallbackError.message : "상품 정보를 불러오지 못했습니다. 링크는 폼에 남겨두었어요.");
      }

      setValues((current) => ({
        ...current,
        originalUrl: nextImportUrl.includes("link.coupang.com") ? current.originalUrl : nextImportUrl,
        affiliateUrl: nextImportUrl.includes("link.coupang.com") ? nextImportUrl : current.affiliateUrl,
        importedFrom: nextImportUrl
      }));
    } finally {
      setIsImporting(false);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!values.title.trim()) {
      setMessage("상품명을 확인해주세요.");
      return;
    }

    if (!values.originalUrl.trim() && !values.affiliateUrl.trim()) {
      setMessage("상품 URL이나 파트너스 링크 중 하나는 필요합니다.");
      return;
    }

    const product: Product = {
      id: initialProduct?.id ?? createId("product"),
      createdAt: initialProduct?.createdAt ?? new Date().toISOString(),
      ...values,
      imageUrl: values.imageUrl || undefined,
      importedFrom: values.importedFrom || undefined,
      importedAt: values.importedAt || undefined
    };

    onSubmit(product);
    if (!initialProduct) {
      setValues(emptyProduct);
      setImportUrl("");
    }
    setMessage("");
  }

  const fields = [
    { id: "title", label: "상품명", placeholder: "불러오면 자동으로 채워집니다" },
    { id: "originalUrl", label: "쿠팡 상품 URL", placeholder: "상품 페이지 주소" },
    { id: "affiliateUrl", label: "쿠팡 파트너스 링크", placeholder: "파트너스 링크가 있으면 붙여넣기" },
    { id: "priceMemo", label: "가격 메모", placeholder: "예: 10만원대, 할인 자주 있음" },
    { id: "reviewMemo", label: "리뷰 수 메모", placeholder: "예: 리뷰 1,000개 이상" },
    { id: "ratingMemo", label: "평점 메모", placeholder: "예: 별점 4점대 후반" }
  ] as const;

  return (
    <form onSubmit={handleSubmit} className="rounded-lg border border-slate-200 bg-white p-5 shadow-soft">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-mint">링크로 자동입력</p>
          <h2 className="mt-1 text-xl font-bold text-ink">{initialProduct ? "상품 수정" : "쿠팡 링크 추가"}</h2>
        </div>
        {initialProduct && onCancelEdit ? (
          <Button type="button" variant="ghost" icon={<X className="h-4 w-4" />} onClick={onCancelEdit}>
            취소
          </Button>
        ) : null}
      </div>
      <div className="rounded-lg border border-emerald-100 bg-calm p-4">
        <label className="grid gap-2 text-sm font-semibold text-slate-700">
          쿠팡 상품 링크 또는 파트너스 링크
          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="relative flex-1">
              <LinkIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                className="h-11 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-sm font-normal text-ink outline-none transition placeholder:text-slate-400 focus:border-mint focus:ring-2 focus:ring-mint/20"
                value={importUrl}
                placeholder="https://www.coupang.com/... 또는 https://link.coupang.com/..."
                onChange={(event) => setImportUrl(event.target.value)}
              />
            </div>
            <Button type="button" icon={<Download className="h-4 w-4" />} disabled={isImporting} onClick={importProduct}>
              {isImporting ? "불러오는 중" : "내용 불러오기"}
            </Button>
          </div>
        </label>
        {message ? <p className="mt-3 text-sm leading-6 text-slate-600">{message}</p> : null}
        {attempts.length > 0 ? (
          <details className="mt-3 rounded-lg bg-white/70 px-3 py-2 text-xs leading-5 text-slate-500">
            <summary className="cursor-pointer font-semibold text-slate-600">직접접속 시도 결과</summary>
            <ul className="mt-2 grid gap-1">
              {attempts.map((attempt) => (
                <li key={attempt}>{attempt}</li>
              ))}
            </ul>
          </details>
        ) : null}
      </div>
      {values.imageUrl ? (
        <div className="mt-5 flex gap-4 rounded-lg border border-slate-200 bg-slate-50 p-3">
          <img className="h-20 w-20 rounded-lg border border-slate-200 bg-white object-cover" src={values.imageUrl} alt="" />
          <div className="min-w-0">
            <p className="text-sm font-bold text-ink">이미지까지 불러왔어요</p>
            <p className="mt-1 line-clamp-2 text-sm leading-6 text-slate-600">{values.title || "상품명을 확인해주세요."}</p>
          </div>
        </div>
      ) : null}
      <div className="grid gap-4 md:grid-cols-2">
        {fields.map((field) => (
          <label key={field.id} className="mt-4 grid gap-2 text-sm font-semibold text-slate-700">
            {field.label}
            <input
              className="h-11 rounded-lg border border-slate-200 bg-white px-3 text-sm font-normal text-ink outline-none transition placeholder:text-slate-400 focus:border-mint focus:ring-2 focus:ring-mint/20"
              required={field.id === "title"}
              value={values[field.id]}
              placeholder={field.placeholder}
              onChange={(event) => updateField(field.id, event.target.value)}
            />
          </label>
        ))}
      </div>
      <label className="mt-4 grid gap-2 text-sm font-semibold text-slate-700">
        한 줄 메모
        <textarea
          className="min-h-24 rounded-lg border border-slate-200 bg-white px-3 py-3 text-sm font-normal text-ink outline-none transition placeholder:text-slate-400 focus:border-mint focus:ring-2 focus:ring-mint/20"
          value={values.note}
          placeholder="예: 소음이 적다는 후기가 많아 원룸용으로 비교하기 좋음"
          onChange={(event) => updateField("note", event.target.value)}
        />
      </label>
      <div className="mt-5 flex justify-end">
        <Button type="submit" icon={<Save className="h-4 w-4" />}>
          {initialProduct ? "수정 저장" : "상품 저장"}
        </Button>
      </div>
    </form>
  );
}
