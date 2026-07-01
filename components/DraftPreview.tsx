"use client";

import { Clipboard, RotateCcw, ShieldCheck } from "lucide-react";
import type { DraftPost } from "@/lib/types";
import { Button } from "./Button";

interface DraftPreviewProps {
  draft: DraftPost;
  onRegenerate: () => void;
}

export function DraftPreview({ draft, onRegenerate }: DraftPreviewProps) {
  async function copyDraft() {
    const content = `${draft.titleCandidates[0]}\n\n${draft.body}`;
    await navigator.clipboard.writeText(content);
  }

  return (
    <section className="grid gap-5">
      <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-soft">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="text-sm font-semibold text-mint">비교글 초안</p>
            <h2 className="mt-1 text-xl font-bold text-ink">네이버 블로그에 옮길 준비가 되었어요</h2>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="secondary" icon={<RotateCcw className="h-4 w-4" />} onClick={onRegenerate}>
              다시 생성
            </Button>
            <Button type="button" icon={<Clipboard className="h-4 w-4" />} onClick={copyDraft}>
              전체 복사
            </Button>
            <a className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-coral px-4 text-sm font-semibold text-white transition hover:bg-[#df654f]" href="/checklist">
              <ShieldCheck className="h-4 w-4" />
              발행 전 체크
            </a>
          </div>
        </div>
      </div>
      <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-soft">
        <h3 className="text-lg font-bold text-ink">제목 후보 5개</h3>
        <ol className="mt-4 grid gap-2">
          {draft.titleCandidates.map((title) => (
            <li key={title} className="rounded-lg bg-slate-50 px-3 py-3 text-sm font-semibold text-slate-700">
              {title}
            </li>
          ))}
        </ol>
      </div>
      <pre className="max-h-[720px] whitespace-pre-wrap rounded-lg border border-slate-200 bg-white p-5 text-sm leading-7 text-slate-700 shadow-soft">
        {draft.body}
      </pre>
    </section>
  );
}
