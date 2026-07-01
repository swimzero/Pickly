import { Suspense } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { AuthForm } from "@/components/AuthForm";

export default function AuthPage() {
  return (
    <main className="min-h-screen bg-[#fbfcfb]">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4">
          <Link href="/" className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-ink">
            <ArrowLeft className="h-4 w-4" />
            Pickly
          </Link>
        </div>
      </header>

      <section className="mx-auto grid max-w-6xl gap-8 px-5 py-10 lg:grid-cols-[0.9fr_0.72fr] lg:items-start">
        <div className="pt-4">
          <p className="text-sm font-bold text-mint">Pickly 계정</p>
          <h1 className="mt-2 max-w-2xl text-4xl font-black tracking-normal text-ink">
            이메일로 먼저 시작하고, 소셜 로그인은 나중에 확장합니다.
          </h1>
          <p className="mt-5 max-w-xl text-base leading-8 text-slate-600">
            지금은 Supabase 이메일 인증만 연결합니다. 작성한 초안과 상품 데이터를 사용자 계정에 묶는 작업은 다음 단계에서 Supabase DB로 확장할 수 있습니다.
          </p>
        </div>

        <Suspense fallback={<div className="rounded-lg border border-slate-200 bg-white p-6 shadow-soft">인증 화면을 준비하고 있습니다.</div>}>
          <AuthForm />
        </Suspense>
      </section>
    </main>
  );
}
