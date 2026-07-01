"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { BarChart3, CalendarDays, Copy, FileText, Plus, TrendingUp } from "lucide-react";
import type { User } from "@supabase/supabase-js";
import { AuthStatus } from "@/components/AuthStatus";
import { Button, buttonStyles } from "@/components/Button";
import { Card } from "@/components/Card";
import { getCurrentUser, loadPicklyCloudData, saveDraftLocally, saveDraftToSupabase, saveProductsLocally, upsertProductToSupabase } from "@/lib/cloudData";
import { buildSampleDrafts, buildSampleProducts } from "@/lib/sampleDrafts";
import { getDrafts, getProducts, getProfile } from "@/lib/storage";
import type { DraftPost, OnboardingProfile, Product } from "@/lib/types";

function formatDate(value: string) {
  return new Intl.DateTimeFormat("ko-KR", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  }).format(new Date(value));
}

function getDraftExcerpt(draft: DraftPost) {
  return draft.body.replace(/\s+/g, " ").slice(0, 130);
}

export default function WorkspacePage() {
  const [profile, setProfile] = useState<OnboardingProfile | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [drafts, setDrafts] = useState<DraftPost[]>([]);
  const [user, setUser] = useState<User | null>(null);
  const [message, setMessage] = useState("");
  const [isSeeding, setIsSeeding] = useState(false);

  useEffect(() => {
    async function loadData() {
      try {
        const currentUser = await getCurrentUser();
        setUser(currentUser);

        if (currentUser) {
          const cloudData = await loadPicklyCloudData(currentUser.id);
          setProfile(cloudData.profile);
          setProducts(cloudData.products);
          setDrafts(cloudData.drafts);
          setMessage("Supabase 계정 데이터를 불러왔어요.");
          return;
        }

        setProfile(getProfile());
        setProducts(getProducts());
        setDrafts(getDrafts());
        setMessage("로그인 전에는 이 브라우저의 임시 데이터를 보여줍니다.");
      } catch (error) {
        setMessage(error instanceof Error ? error.message : "워크스페이스 데이터를 불러오지 못했습니다.");
      }
    }

    void loadData();
  }, []);

  const stats = useMemo(
    () => [
      {
        label: "작성 초안",
        value: `${drafts.length}개`,
        icon: <FileText className="h-5 w-5" />,
        hint: user ? "Supabase 기준" : "임시 저장 기준"
      },
      {
        label: "저장 상품",
        value: `${products.length}개`,
        icon: <Copy className="h-5 w-5" />,
        hint: user ? "계정에 저장됨" : "로그인 시 이전 가능"
      },
      {
        label: "발행 추적",
        value: "준비 중",
        icon: <TrendingUp className="h-5 w-5" />,
        hint: "클릭/수익 통계 자리"
      }
    ],
    [drafts.length, products.length, user]
  );

  async function addSampleDrafts() {
    setIsSeeding(true);
    setMessage("");

    try {
      const sampleProducts = buildSampleProducts();
      const sampleDrafts = buildSampleDrafts(sampleProducts);

      if (user) {
        const savedProducts: Product[] = [];
        const productIdMap = new Map<string, string>();

        for (const product of sampleProducts) {
          const savedProduct = await upsertProductToSupabase(user.id, product);
          savedProducts.push(savedProduct);
          productIdMap.set(product.id, savedProduct.id);
        }

        const savedDrafts: DraftPost[] = [];
        for (const draft of sampleDrafts) {
          const savedDraft = await saveDraftToSupabase(
            user.id,
            {
              ...draft,
              productIds: draft.productIds.map((productId) => productIdMap.get(productId) ?? productId)
            },
            "sample"
          );
          savedDrafts.push(savedDraft);
        }

        setProducts((current) => [...savedProducts, ...current]);
        setDrafts((current) => [...savedDrafts, ...current]);
        setMessage("샘플 초안 3개를 Supabase에 저장했어요.");
        return;
      }

      const nextProducts = [...sampleProducts, ...products];
      saveProductsLocally(nextProducts);
      sampleDrafts.forEach(saveDraftLocally);
      setProducts(nextProducts);
      setDrafts([...sampleDrafts, ...drafts]);
      setMessage("샘플 초안 3개를 이 브라우저에 임시 저장했어요.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "샘플 초안을 저장하지 못했습니다.");
    } finally {
      setIsSeeding(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#fbfcfb]">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4">
          <Link href="/" className="text-xl font-black text-ink">
            Pickly
          </Link>
          <div className="flex items-center gap-2">
            <Link href="/start" className={buttonStyles({ size: "sm" })}>
              <Plus className="h-4 w-4" />새 글 만들기
            </Link>
            <AuthStatus />
          </div>
        </div>
      </header>

      <section className="mx-auto max-w-6xl px-5 py-10">
        <div className="flex flex-col justify-between gap-5 md:flex-row md:items-end">
          <div>
            <p className="text-sm font-bold text-mint">워크스페이스</p>
            <h1 className="mt-2 text-4xl font-black tracking-normal text-ink">작성한 글과 성과를 모아볼 곳입니다.</h1>
            <p className="mt-4 max-w-2xl text-base leading-8 text-slate-600">
              첫 글 작성은 별도 흐름에서 끝내고, 여기는 나중에 발행 이력, 클릭, 수익, 소재별 성과를 관리하는 화면으로 확장합니다.
            </p>
          </div>
          {profile ? (
            <div className="flex flex-wrap gap-2 text-sm font-semibold">
              <span className="rounded-lg bg-calm px-3 py-2 text-mint">{profile.channel}</span>
              <span className="rounded-lg bg-blue-50 px-3 py-2 text-blue-800">{profile.niche}</span>
            </div>
          ) : null}
        </div>

        {message ? (
          <div className="mt-6 rounded-lg border border-emerald-100 bg-calm px-4 py-3 text-sm font-semibold leading-6 text-mint">
            {message}
          </div>
        ) : null}

        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {stats.map((stat) => (
            <Card key={stat.label}>
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-sm font-bold text-slate-500">{stat.label}</p>
                  <h2 className="mt-2 text-3xl font-black text-ink">{stat.value}</h2>
                  <p className="mt-2 text-sm text-slate-500">{stat.hint}</p>
                </div>
                <div className="rounded-lg bg-calm p-3 text-mint">{stat.icon}</div>
              </div>
            </Card>
          ))}
        </div>

        <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_0.42fr]">
          <section>
            <div className="mb-4 flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-bold text-mint">글 카드</p>
                <h2 className="text-2xl font-black text-ink">최근 만든 초안</h2>
              </div>
              <Link href="/start" className={buttonStyles({ variant: "secondary", size: "sm" })}>
                <Plus className="h-4 w-4" />추가
              </Link>
            </div>

            {drafts.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-300 bg-white p-8 text-center shadow-soft">
                <FileText className="mx-auto h-10 w-10 text-slate-300" />
                <h3 className="mt-4 text-xl font-black text-ink">아직 저장된 초안이 없습니다.</h3>
                <p className="mt-2 text-sm leading-6 text-slate-600">첫 글은 상품 링크를 넣고 바로 만들 수 있습니다.</p>
                <div className="mt-5 flex flex-wrap justify-center gap-2">
                  <Link href="/start" className={buttonStyles()}>
                    첫 글 만들기
                  </Link>
                  <Button type="button" variant="secondary" disabled={isSeeding} onClick={addSampleDrafts}>
                    {isSeeding ? "추가 중" : "샘플 초안 3개 추가"}
                  </Button>
                </div>
              </div>
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {drafts.map((draft) => (
                  <article key={draft.id} className="rounded-lg border border-slate-200 bg-white p-5 shadow-soft">
                    <div className="flex items-center gap-2 text-xs font-bold text-slate-500">
                      <CalendarDays className="h-4 w-4" />
                      {formatDate(draft.createdAt)}
                    </div>
                    <h3 className="mt-3 line-clamp-2 text-lg font-black leading-7 text-ink">{draft.titleCandidates[0]}</h3>
                    <p className="mt-3 line-clamp-3 text-sm leading-6 text-slate-600">{getDraftExcerpt(draft)}</p>
                    <div className="mt-4 flex flex-wrap gap-2 text-xs font-bold">
                      <span className="rounded-lg bg-calm px-2.5 py-1.5 text-mint">{draft.topic}</span>
                      <span className="rounded-lg bg-slate-100 px-2.5 py-1.5 text-slate-600">상품 {draft.productIds.length}개</span>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>

          <aside className="grid gap-4 self-start">
            <Card>
              <div className="flex items-center gap-3">
                <div className="rounded-lg bg-calm p-3 text-mint">
                  <BarChart3 className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-bold text-slate-500">성과 통계</p>
                  <h2 className="text-xl font-black text-ink">추후 연결</h2>
                </div>
              </div>
              <div className="mt-5 grid gap-3 text-sm text-slate-600">
                <div className="rounded-lg bg-slate-50 px-3 py-3">발행 상태</div>
                <div className="rounded-lg bg-slate-50 px-3 py-3">클릭 수</div>
                <div className="rounded-lg bg-slate-50 px-3 py-3">전환/수익 메모</div>
              </div>
            </Card>
            <Card>
              <p className="text-sm font-bold text-coral">다음 확장 자리</p>
              <p className="mt-3 text-sm leading-7 text-slate-600">
                Supabase를 붙이면 이 화면에서 글 상태, 발행 URL, 성과 메모, 반복 작업 자동화를 관리할 수 있습니다.
              </p>
            </Card>
          </aside>
        </div>
      </section>
    </main>
  );
}
