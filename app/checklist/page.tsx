"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, Circle } from "lucide-react";
import type { User } from "@supabase/supabase-js";
import { AuthStatus } from "@/components/AuthStatus";
import { buttonStyles } from "@/components/Button";
import { getCurrentUser, loadChecklistFromSupabase, saveChecklistLocally, saveChecklistToSupabase } from "@/lib/cloudData";
import { getChecklistState } from "@/lib/storage";
import { cn } from "@/lib/utils";

const checklist = [
  "글 상단에 광고 표시 문구가 들어갔나요?",
  "직접 사용한 척하는 표현이 없나요?",
  "내돈내산처럼 오해될 표현이 없나요?",
  "상품명과 링크가 맞게 연결되어 있나요?",
  "가격은 변동 가능성이 있다는 점을 고려했나요?",
  "의학적/피부 개선 효과를 과장하지 않았나요?",
  "네이버 블로그에 복사해서 붙여넣을 준비가 되었나요?"
];

export default function ChecklistPage() {
  const [values, setValues] = useState<boolean[]>(() => checklist.map(() => false));
  const [user, setUser] = useState<User | null>(null);
  const [message, setMessage] = useState("");

  useEffect(() => {
    async function loadValues() {
      try {
        const currentUser = await getCurrentUser();
        setUser(currentUser);

        if (currentUser) {
          setValues(await loadChecklistFromSupabase(currentUser.id, checklist.length));
          setMessage("Supabase 계정에 체크리스트가 저장됩니다.");
          return;
        }

        setValues(getChecklistState(checklist.length));
        setMessage("로그인 전에는 이 브라우저에 임시 저장됩니다.");
      } catch (error) {
        setValues(getChecklistState(checklist.length));
        setMessage(error instanceof Error ? error.message : "체크리스트를 불러오지 못했습니다.");
      }
    }

    void loadValues();
  }, []);

  function toggle(index: number) {
    setValues((current) => {
      const next = current.map((value, itemIndex) => (itemIndex === index ? !value : value));
      if (user) {
        void saveChecklistToSupabase(user.id, next).catch((error) => {
          setMessage(error instanceof Error ? error.message : "체크리스트를 Supabase에 저장하지 못했습니다.");
        });
      } else {
        saveChecklistLocally(next);
      }
      return next;
    });
  }

  const completed = values.every(Boolean);

  return (
    <main className="min-h-screen bg-[#fbfcfb]">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-5 py-4">
          <Link href="/start" className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-ink">
            <ArrowLeft className="h-4 w-4" />
            글 만들기로 돌아가기
          </Link>
          <div className="flex items-center gap-2">
            <Link href="/workspace" className={buttonStyles({ variant: "secondary", size: "sm" })}>
              워크스페이스
            </Link>
            <AuthStatus />
          </div>
        </div>
      </header>
      <section className="mx-auto max-w-4xl px-5 py-10">
        <div className="max-w-3xl">
          <p className="text-sm font-bold text-mint">발행 전 체크리스트</p>
          <h1 className="mt-2 text-4xl font-black tracking-normal text-ink">광고 표시와 위험 표현을 마지막으로 확인합니다.</h1>
          <p className="mt-4 text-base leading-8 text-slate-600">
            모두 체크되면 네이버 블로그에 복사해서 발행할 준비가 끝납니다.
          </p>
        </div>

        {message ? (
          <div className="mt-6 rounded-lg border border-emerald-100 bg-calm px-4 py-3 text-sm font-semibold leading-6 text-mint">
            {message}
          </div>
        ) : null}

        <div className="mt-8 grid gap-3">
          {checklist.map((item, index) => {
            const checked = values[index];
            return (
              <button
                key={item}
                type="button"
                className={cn(
                  "flex items-start gap-4 rounded-lg border bg-white p-4 text-left transition",
                  checked ? "border-mint bg-calm" : "border-slate-200 hover:bg-slate-50"
                )}
                onClick={() => toggle(index)}
              >
                {checked ? <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-mint" /> : <Circle className="mt-0.5 h-6 w-6 shrink-0 text-slate-300" />}
                <span className="font-semibold leading-7 text-ink">{item}</span>
              </button>
            );
          })}
        </div>

        {completed ? (
          <div className="mt-8 rounded-lg border border-emerald-200 bg-emerald-50 p-6">
            <CheckCircle2 className="h-8 w-8 text-mint" />
            <h2 className="mt-4 text-2xl font-black text-ink">첫 발행 준비가 끝났어요.</h2>
            <p className="mt-2 text-base leading-7 text-slate-700">이제 네이버 블로그에 복사해서 발행해보세요.</p>
          </div>
        ) : null}
      </section>
    </main>
  );
}
