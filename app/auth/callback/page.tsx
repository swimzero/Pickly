"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Loader2 } from "lucide-react";
import { buttonStyles } from "@/components/Button";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";

function AuthCallbackContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = useMemo(() => searchParams.get("next") || "/workspace", [searchParams]);
  const [message, setMessage] = useState("로그인 확인 중입니다.");

  useEffect(() => {
    async function exchangeSession() {
      if (!isSupabaseConfigured()) {
        setMessage("Supabase 설정이 없어 로그인 확인을 마칠 수 없습니다.");
        return;
      }

      const code = searchParams.get("code");
      if (!code) {
        setMessage("확인 코드가 없습니다. 다시 로그인해 주세요.");
        return;
      }

      try {
        const supabase = createSupabaseBrowserClient();
        const { error } = await supabase.auth.exchangeCodeForSession(code);
        if (error) {
          throw error;
        }

        router.replace(nextPath);
        router.refresh();
      } catch (error) {
        setMessage(error instanceof Error ? error.message : "로그인 확인 중 문제가 생겼습니다.");
      }
    }

    void exchangeSession();
  }, [nextPath, router, searchParams]);

  return (
    <main className="grid min-h-screen place-items-center bg-[#fbfcfb] px-5">
      <section className="w-full max-w-md rounded-lg border border-slate-200 bg-white p-6 text-center shadow-soft">
        <Loader2 className="mx-auto h-8 w-8 animate-spin text-mint" />
        <h1 className="mt-4 text-2xl font-black text-ink">로그인 확인</h1>
        <p className="mt-3 text-sm leading-6 text-slate-600">{message}</p>
        <Link href="/auth" className={buttonStyles({ variant: "secondary", className: "mt-5" })}>
          로그인으로 돌아가기
        </Link>
      </section>
    </main>
  );
}

export default function AuthCallbackPage() {
  return (
    <Suspense
      fallback={
        <main className="grid min-h-screen place-items-center bg-[#fbfcfb] px-5">
          <section className="w-full max-w-md rounded-lg border border-slate-200 bg-white p-6 text-center shadow-soft">
            <Loader2 className="mx-auto h-8 w-8 animate-spin text-mint" />
            <h1 className="mt-4 text-2xl font-black text-ink">로그인 확인</h1>
            <p className="mt-3 text-sm leading-6 text-slate-600">로그인 확인 화면을 준비하고 있습니다.</p>
          </section>
        </main>
      }
    >
      <AuthCallbackContent />
    </Suspense>
  );
}
