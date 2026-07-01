import Image from "next/image";
import Link from "next/link";
import { ArrowRight, CheckCircle2, ClipboardList, FileText, Search } from "lucide-react";
import { AuthStatus } from "@/components/AuthStatus";
import { buttonStyles } from "@/components/Button";
import { Card } from "@/components/Card";

const supportItems = [
  {
    icon: <Search className="h-5 w-5" />,
    title: "쿠팡 링크로 상품 내용 채우기",
    body: "상품 페이지나 파트너스 링크를 넣으면 가능한 정보를 자동으로 정리합니다."
  },
  {
    icon: <ClipboardList className="h-5 w-5" />,
    title: "상품 고르는 기준 정리",
    body: "리뷰, 평점, 가격대, 비교 가능성을 기준으로 상품을 살펴봅니다."
  },
  {
    icon: <FileText className="h-5 w-5" />,
    title: "네이버 블로그용 비교글 초안 만들기",
    body: "광고 표시와 중립 표현을 포함한 첫 초안을 템플릿으로 만듭니다."
  }
];

export default function LandingPage() {
  return (
    <main className="bg-[#fbfcfb]">
      <section className="relative isolate min-h-[78svh] overflow-hidden">
        <Image
          src="/images/pickly-hero.png"
          alt="블로그 초안과 상품 비교 체크리스트가 놓인 작업 책상"
          fill
          priority
          sizes="100vw"
          className="object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-white via-white/88 to-white/15" />
        <header className="relative z-10 mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
          <Link href="/" className="text-xl font-black tracking-normal text-ink">
            Pickly
          </Link>
          <div className="flex items-center gap-2">
            <Link href="/start" className="text-sm font-semibold text-slate-700 hover:text-ink">
              시작하기
            </Link>
            <AuthStatus />
          </div>
        </header>
        <div className="relative z-10 mx-auto grid max-w-6xl px-5 pb-12 pt-14 md:pt-20">
          <div className="max-w-2xl">
            <p className="inline-flex rounded-lg bg-white/80 px-3 py-2 text-sm font-bold text-mint shadow-sm">
              쿠팡 파트너스 첫 발행 준비 도구
            </p>
            <h1 className="mt-6 text-4xl font-black leading-tight tracking-normal text-ink md:text-6xl">
              쿠팡 파트너스 첫 글, 막막하지 않게 시작하세요.
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-8 text-slate-700">
              상품 링크, 비교 기준, 글 구조, 광고 표시까지 첫 세팅을 도와드립니다. 수익을 보장하지 않습니다. 대신 첫 발행까지 가는 시간을 줄여드립니다.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/start" className={buttonStyles({ size: "lg" })}>
                무료로 첫 세팅 시작하기
                <ArrowRight className="h-5 w-5" />
              </Link>
              <a href="#promise" className={buttonStyles({ variant: "secondary", size: "lg" })}>
                Pickly가 하는 일
              </a>
            </div>
          </div>
        </div>
      </section>

      <section id="promise" className="border-y border-slate-200 bg-white py-16">
        <div className="mx-auto max-w-6xl px-5">
          <div className="max-w-2xl">
            <p className="text-sm font-bold text-mint">첫 10분에 필요한 것만</p>
            <h2 className="mt-2 text-3xl font-black tracking-normal text-ink">Pickly가 도와주는 3가지</h2>
          </div>
          <div className="mt-8 grid gap-4 md:grid-cols-3">
            {supportItems.map((item) => (
              <Card key={item.title}>
                <div className="inline-flex rounded-lg bg-calm p-3 text-mint">{item.icon}</div>
                <h3 className="mt-5 text-xl font-bold text-ink">{item.title}</h3>
                <p className="mt-3 text-sm leading-6 text-slate-600">{item.body}</p>
              </Card>
            ))}
          </div>
        </div>
      </section>

      <section className="py-16">
        <div className="mx-auto grid max-w-6xl gap-8 px-5 md:grid-cols-[1fr_0.85fr] md:items-center">
          <div>
            <p className="text-sm font-bold text-coral">왜 초보에게 필요한가요?</p>
            <h2 className="mt-2 text-3xl font-black tracking-normal text-ink">
              첫 글에서 막히는 지점은 대부분 비슷합니다.
            </h2>
            <p className="mt-5 text-base leading-8 text-slate-600">
              상품 링크를 어디에 모아야 할지, 어떤 상품끼리 비교해야 할지, 광고 표시는 어디에 넣어야 할지 정리되지 않으면 글을 쓰기 전에 지치기 쉽습니다. Pickly는 자동 수익화가 아니라 첫 발행 준비물을 만드는 데 집중합니다.
            </p>
          </div>
          <div className="grid gap-3">
            {["쿠팡 링크 추가", "상품 3개 이상", "비교글 초안 1개", "발행 전 체크"].map((item) => (
              <div key={item} className="flex items-center gap-3 rounded-lg border border-slate-200 bg-white px-4 py-4 shadow-soft">
                <CheckCircle2 className="h-5 w-5 text-mint" />
                <span className="font-semibold text-slate-700">{item}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-ink py-16 text-white">
        <div className="mx-auto grid max-w-6xl gap-8 px-5 md:grid-cols-[0.9fr_1fr] md:items-center">
          <div>
            <p className="text-sm font-bold text-emerald-200">현실적인 안내</p>
            <h2 className="mt-2 text-3xl font-black tracking-normal">수익 보장 서비스가 아닙니다.</h2>
          </div>
          <div className="text-base leading-8 text-slate-200">
            Pickly는 돈 벌어주는 AI, 완전 자동 수익화 봇, 쿠팡 공식 서비스가 아닙니다. 첫 글을 발행하기 전 필요한 기본 세팅과 안전한 표현 점검을 돕는 도구입니다.
          </div>
        </div>
      </section>

      <section className="py-16">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 px-5 md:flex-row md:items-center">
          <div>
            <h2 className="text-3xl font-black tracking-normal text-ink">첫 발행 준비를 시작해볼까요?</h2>
            <p className="mt-3 text-slate-600">무료로 상품 링크 정리, 글 초안, 체크리스트까지 이어집니다.</p>
          </div>
          <Link href="/start" className={buttonStyles({ size: "lg" })}>
            무료로 첫 세팅 시작하기
            <ArrowRight className="h-5 w-5" />
          </Link>
        </div>
      </section>
    </main>
  );
}
