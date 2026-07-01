"use client";

import { useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft, Check, ChevronLeft, Clipboard, FileText, Loader2, PenLine, Plus, RotateCcw, Sparkles } from "lucide-react";
import type { User } from "@supabase/supabase-js";
import { AuthStatus } from "@/components/AuthStatus";
import { Button, buttonStyles } from "@/components/Button";
import { Card } from "@/components/Card";
import { ProductForm } from "@/components/ProductForm";
import { ProductList } from "@/components/ProductList";
import {
  deleteProductFromSupabase,
  getCurrentUser,
  migrateLocalDataToSupabase,
  saveDraftLocally,
  saveDraftToSupabase,
  saveProductsLocally,
  saveProfileLocally,
  saveProfileToSupabase,
  upsertProductToSupabase
} from "@/lib/cloudData";
import { generatePostDraft } from "@/lib/draftGenerator";
import { buildDefaultDraftPrompt, getDraftPromptPreset, getDraftPromptPresetLabel } from "@/lib/promptBuilder";
import type { Channel, DailyTime, DraftPost, DraftTone, Experience, Niche, OnboardingProfile, Product } from "@/lib/types";
import { cn } from "@/lib/utils";

type StepId = 1 | 2 | 3 | 4;
type DraftSource = "openai" | "template";

interface DraftApiResponse {
  draft: DraftPost;
  source: DraftSource;
  warning?: string;
}

const profileQuestions: Array<{
  key: keyof OnboardingProfile;
  title: string;
  options: Array<Channel | Niche | DailyTime | Experience>;
}> = [
  {
    key: "channel",
    title: "어디에 발행할까요?",
    options: ["네이버 블로그", "티스토리", "워드프레스", "인스타/틱톡/쇼츠", "아직 모르겠어요"]
  },
  {
    key: "niche",
    title: "이번 글의 큰 주제는요?",
    options: ["자취/생활용품", "디지털/사무용품", "생활가전", "뷰티", "홈트/건강용품", "육아/반려동물"]
  },
  {
    key: "dailyTime",
    title: "오늘 쓸 수 있는 시간은요?",
    options: ["10분", "30분", "1시간 이상"]
  },
  {
    key: "experience",
    title: "쿠팡 파트너스 경험은요?",
    options: ["아직 가입 전", "가입은 했지만 글은 안 써봄", "글을 몇 개 써봤음"]
  }
];

const steps: Array<{ id: StepId; title: string; description: string }> = [
  { id: 1, title: "방향 선택", description: "발행 채널과 주제를 정합니다." },
  { id: 2, title: "상품 링크 추가", description: "쿠팡 링크를 넣어 글 재료를 만듭니다." },
  { id: 3, title: "글 설정", description: "주제, 톤, 사용할 상품을 고릅니다." },
  { id: 4, title: "초안 확인", description: "제목을 고치고 글을 복사합니다." }
];

const tones: DraftTone[] = ["친절한 설명형", "가성비 추천형", "초보자 가이드형"];

function isCompleteProfile(profile: Partial<OnboardingProfile>): profile is OnboardingProfile {
  return Boolean(profile.channel && profile.niche && profile.dailyTime && profile.experience);
}

function buildDefaultTopic(profile: Partial<OnboardingProfile>, products: Product[]) {
  const firstTitle = products[0]?.title.replace(/\s+/g, " ").trim() ?? "";

  if (/맥북|macbook/i.test(firstTitle)) {
    return "맥북 추천";
  }

  if (/노트북/i.test(firstTitle)) {
    return "노트북 구매 전 비교 추천";
  }

  if (/모니터|키보드|마우스|거치대/i.test(firstTitle)) {
    return "디지털 사무용품 구매 전 비교 추천";
  }

  return `${profile.niche ?? "쿠팡 상품"} 추천`;
}

function draftToClipboardText(draft: DraftPost, title: string) {
  return `${title || draft.titleCandidates[0]}\n\n${draft.body}`;
}

function isDraftResponse(value: unknown): value is DraftApiResponse {
  if (!value || typeof value !== "object") {
    return false;
  }

  const record = value as Record<string, unknown>;
  return Boolean(record.draft && (record.source === "openai" || record.source === "template"));
}

function renderTextWithLinks(text: string) {
  return text.split(/(https?:\/\/\S+)/g).map((part, index) => {
    if (/^https?:\/\//.test(part)) {
      return (
        <a key={`${part}-${index}`} className="break-all font-semibold text-blue-700 underline decoration-blue-200 underline-offset-4" href={part} target="_blank" rel="noreferrer">
          {part}
        </a>
      );
    }

    return <span key={`${part}-${index}`}>{part}</span>;
  });
}

function parseTableCells(line: string) {
  return line
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map((cell) => cell.trim());
}

function DraftBody({ body }: { body: string }) {
  const lines = body.split("\n");
  const elements: ReactNode[] = [];
  let index = 0;

  while (index < lines.length) {
    const line = lines[index].trim();

    if (!line) {
      index += 1;
      continue;
    }

    if (line.startsWith("|") && lines[index + 1]?.trim().startsWith("|---")) {
      const headers = parseTableCells(line);
      const rows: string[][] = [];
      index += 2;

      while (index < lines.length && lines[index].trim().startsWith("|")) {
        rows.push(parseTableCells(lines[index]));
        index += 1;
      }

      elements.push(
        <div key={`table-${index}`} className="my-5 overflow-x-auto rounded-lg border border-slate-200">
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50 text-xs font-bold uppercase text-slate-500">
              <tr>
                {headers.map((header) => (
                  <th key={header} className="px-4 py-3">
                    {header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {rows.map((row, rowIndex) => (
                <tr key={`${row.join("-")}-${rowIndex}`}>
                  {row.map((cell, cellIndex) => (
                    <td key={`${cell}-${cellIndex}`} className="min-w-36 px-4 py-3 align-top text-slate-700">
                      {renderTextWithLinks(cell)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
      continue;
    }

    if (line.startsWith("### ")) {
      elements.push(
        <h4 key={`h4-${index}`} className="mb-2 mt-6 text-lg font-black text-ink">
          {line.replace(/^###\s*/, "")}
        </h4>
      );
      index += 1;
      continue;
    }

    if (line.startsWith("## ")) {
      elements.push(
        <h3 key={`h3-${index}`} className="mb-3 mt-8 border-t border-slate-100 pt-6 text-2xl font-black text-ink first:mt-0 first:border-t-0 first:pt-0">
          {line.replace(/^##\s*/, "")}
        </h3>
      );
      index += 1;
      continue;
    }

    if (line.startsWith("- ")) {
      const items: string[] = [];

      while (index < lines.length && lines[index].trim().startsWith("- ")) {
        items.push(lines[index].trim().replace(/^-\s*/, ""));
        index += 1;
      }

      elements.push(
        <ul key={`list-${index}`} className="my-4 grid gap-2 text-sm leading-7 text-slate-700">
          {items.map((item) => (
            <li key={item} className="flex gap-2 rounded-lg bg-slate-50 px-3 py-2">
              <Check className="mt-1 h-4 w-4 shrink-0 text-mint" />
              <span>{renderTextWithLinks(item)}</span>
            </li>
          ))}
        </ul>
      );
      continue;
    }

    if (line.startsWith("#")) {
      elements.push(
        <div key={`tags-${index}`} className="mt-6 flex flex-wrap gap-2">
          {line.split(/\s+/).map((tag) => (
            <span key={tag} className="rounded-lg bg-calm px-3 py-2 text-sm font-bold text-mint">
              {tag}
            </span>
          ))}
        </div>
      );
      index += 1;
      continue;
    }

    const isDisclosure = line.includes("쿠팡 파트너스 활동의 일환");
    elements.push(
      <p
        key={`p-${index}`}
        className={cn(
          "my-4 text-base leading-8 text-slate-700",
          isDisclosure && "rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-bold text-amber-900"
        )}
      >
        {renderTextWithLinks(line)}
      </p>
    );
    index += 1;
  }

  return <article className="rounded-lg border border-slate-200 bg-white p-5 shadow-soft md:p-7">{elements}</article>;
}

export default function StartPage() {
  const [currentStep, setCurrentStep] = useState<StepId>(1);
  const [profile, setProfile] = useState<Partial<OnboardingProfile>>({});
  const [products, setProducts] = useState<Product[]>([]);
  const [editing, setEditing] = useState<Product | null>(null);
  const [showProductForm, setShowProductForm] = useState(true);
  const [topic, setTopic] = useState("");
  const [tone, setTone] = useState<DraftTone>("친절한 설명형");
  const [draftPrompt, setDraftPrompt] = useState("");
  const [isPromptEdited, setIsPromptEdited] = useState(false);
  const [isLoaded, setIsLoaded] = useState(false);
  const [selectedProductIds, setSelectedProductIds] = useState<string[]>([]);
  const [draft, setDraft] = useState<DraftPost | null>(null);
  const [draftSource, setDraftSource] = useState<DraftSource | null>(null);
  const [draftWarning, setDraftWarning] = useState("");
  const [selectedTitleIndex, setSelectedTitleIndex] = useState(0);
  const [selectedTitle, setSelectedTitle] = useState("");
  const [copyMessage, setCopyMessage] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [syncMessage, setSyncMessage] = useState("");

  useEffect(() => {
    async function loadData() {
      try {
        const currentUser = await getCurrentUser();
        setUser(currentUser);

        if (currentUser) {
          const migrated = await migrateLocalDataToSupabase(currentUser, 7);
          setSyncMessage(migrated ? "기존 임시 저장 데이터는 Supabase 계정으로 옮겼고, 새 글은 빈 상태로 시작합니다." : "새 글은 빈 상태로 시작하고 Supabase 계정에 저장됩니다.");
          return;
        }

        setSyncMessage("새 글은 빈 상태로 시작합니다. 로그인 전에는 완성한 결과만 이 브라우저에 임시 저장됩니다.");
      } catch (error) {
        setSyncMessage(error instanceof Error ? error.message : "계정 상태를 확인하지 못했습니다.");
      } finally {
        setIsLoaded(true);
      }
    }

    void loadData();
  }, []);

  useEffect(() => {
    if (!isLoaded || !isCompleteProfile(profile)) {
      return;
    }

    if (user) {
      void saveProfileToSupabase(user, profile).catch((error) => {
        setSyncMessage(error instanceof Error ? error.message : "프로필을 Supabase에 저장하지 못했습니다.");
      });
      return;
    }

    saveProfileLocally(profile);
  }, [isLoaded, profile, user]);

  useEffect(() => {
    setSelectedProductIds((current) => {
      if (products.length === 0) {
        return [];
      }

      const existing = current.filter((id) => products.some((product) => product.id === id));
      const added = products.filter((product) => !current.includes(product.id)).map((product) => product.id);
      return existing.length === 0 ? products.map((product) => product.id) : [...existing, ...added];
    });
  }, [products]);

  const selectedProducts = useMemo(
    () => products.filter((product) => selectedProductIds.includes(product.id)),
    [products, selectedProductIds]
  );
  const promptPreset = useMemo(() => getDraftPromptPreset(selectedProducts), [selectedProducts]);
  const defaultDraftPrompt = useMemo(
    () =>
      buildDefaultDraftPrompt({
        topic: topic.trim(),
        tone,
        products: selectedProducts
      }),
    [topic, tone, selectedProducts]
  );

  useEffect(() => {
    if (isLoaded && !isPromptEdited) {
      setDraftPrompt(defaultDraftPrompt);
    }
  }, [defaultDraftPrompt, isLoaded, isPromptEdited]);

  const canContinueProfile = isCompleteProfile(profile);
  const canGenerate = topic.trim().length > 0 && selectedProducts.length >= 1;
  const currentStepMeta = steps.find((step) => step.id === currentStep) ?? steps[0];

  function canAccessStep(stepId: StepId) {
    if (stepId === 1) {
      return true;
    }

    if (stepId === 2) {
      return canContinueProfile;
    }

    if (stepId === 3) {
      return canContinueProfile && products.length >= 1;
    }

    return Boolean(draft);
  }

  function isStepDone(stepId: StepId) {
    if (stepId === 1) {
      return canContinueProfile;
    }

    if (stepId === 2) {
      return products.length >= 1;
    }

    if (stepId === 3) {
      return Boolean(draft);
    }

    return Boolean(copyMessage);
  }

  function goToStep(stepId: StepId) {
    if (canAccessStep(stepId)) {
      setCurrentStep(stepId);
    }
  }

  function goBack() {
    setCurrentStep((step) => Math.max(1, step - 1) as StepId);
  }

  function chooseProfile(key: keyof OnboardingProfile, value: Channel | Niche | DailyTime | Experience) {
    setProfile((current) => ({ ...current, [key]: value }));
    if (key === "niche" && !topic.trim()) {
      setTopic(`${value} 추천`);
    }
  }

  function persistProducts(nextProducts: Product[]) {
    setProducts(nextProducts);
    if (!user) {
      saveProductsLocally(nextProducts);
    }
  }

  async function upsertProduct(product: Product) {
    try {
      const savedProduct = user ? await upsertProductToSupabase(user.id, product) : product;
      const exists = products.some((item) => item.id === product.id || item.id === savedProduct.id);
      const nextProducts = exists
        ? products.map((item) => (item.id === product.id || item.id === savedProduct.id ? savedProduct : item))
        : [savedProduct, ...products];
      persistProducts(nextProducts);
      setEditing(null);
      setShowProductForm(false);
      setSyncMessage(user ? "상품을 Supabase에 저장했어요." : "상품을 이 브라우저에 임시 저장했어요.");

      if (!topic.trim()) {
        setTopic(buildDefaultTopic(profile, nextProducts));
      }
    } catch (error) {
      setSyncMessage(error instanceof Error ? error.message : "상품을 저장하지 못했습니다.");
    }
  }

  function startEditProduct(product: Product) {
    setEditing(product);
    setShowProductForm(true);
  }

  async function deleteProduct(productId: string) {
    try {
      if (user) {
        await deleteProductFromSupabase(user.id, productId);
      }

      const nextProducts = products.filter((product) => product.id !== productId);
      persistProducts(nextProducts);
      setSelectedProductIds((current) => current.filter((id) => id !== productId));
      setSyncMessage(user ? "상품을 Supabase에서 삭제했어요." : "상품을 삭제했어요.");

      if (editing?.id === productId) {
        setEditing(null);
      }

      if (nextProducts.length === 0) {
        setShowProductForm(true);
      }
    } catch (error) {
      setSyncMessage(error instanceof Error ? error.message : "상품을 삭제하지 못했습니다.");
    }
  }

  function continueFromProfile() {
    if (!canContinueProfile) {
      return;
    }

    if (user) {
      void saveProfileToSupabase(user, profile);
    } else {
      saveProfileLocally(profile);
    }
    setTopic((current) => current.trim() || buildDefaultTopic(profile, products));
    setCurrentStep(2);
  }

  function continueFromProducts() {
    if (products.length < 1) {
      return;
    }

    setTopic((current) => current.trim() || buildDefaultTopic(profile, products));
    setCurrentStep(3);
  }

  function toggleProduct(productId: string) {
    setSelectedProductIds((current) =>
      current.includes(productId) ? current.filter((id) => id !== productId) : [...current, productId]
    );
  }

  function updateDraftPrompt(value: string) {
    setDraftPrompt(value);
    setIsPromptEdited(value.trim() !== defaultDraftPrompt.trim());
  }

  function resetDraftPrompt() {
    setDraftPrompt(defaultDraftPrompt);
    setIsPromptEdited(false);
  }

  async function persistCreatedDraft(nextDraft: DraftPost, source: DraftSource, warning = "") {
    const savedDraft = user ? await saveDraftToSupabase(user.id, nextDraft, source) : nextDraft;
    if (!user) {
      saveDraftLocally(savedDraft);
    }

    setDraft(savedDraft);
    setDraftSource(source);
    setDraftWarning(warning);
    setSelectedTitleIndex(0);
    setSelectedTitle(savedDraft.titleCandidates[0] ?? "");
    setSyncMessage(user ? "초안을 Supabase에 저장했어요." : "초안을 이 브라우저에 임시 저장했어요.");
    setCurrentStep(4);
  }

  async function createDraft() {
    if (!canGenerate) {
      return;
    }

    setIsGenerating(true);
    setDraftWarning("");
    setCopyMessage("");

    try {
      const response = await fetch("/api/draft", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          topic: topic.trim(),
          products: selectedProducts,
          tone,
          prompt: draftPrompt.trim() || defaultDraftPrompt
        })
      });
      const data = (await response.json()) as unknown;

      if (!response.ok || !isDraftResponse(data)) {
        const message = typeof (data as { message?: unknown })?.message === "string" ? (data as { message: string }).message : "초안을 만들지 못했습니다.";
        throw new Error(message);
      }

      await persistCreatedDraft(data.draft, data.source, data.warning ?? "");
    } catch (error) {
      try {
        const fallbackDraft = generatePostDraft({
          topic: topic.trim(),
          products: selectedProducts,
          tone,
          prompt: draftPrompt.trim() || defaultDraftPrompt,
          promptPreset
        });
        await persistCreatedDraft(
          fallbackDraft,
          "template",
          "서버 초안 생성이 어려워 템플릿 초안으로 만들었어요. GitHub Pages에서도 이 방식으로 계속 사용할 수 있습니다."
        );
      } catch (fallbackError) {
        setDraftWarning(
          fallbackError instanceof Error
            ? fallbackError.message
            : error instanceof Error
              ? error.message
              : "초안을 만들지 못했습니다. 잠시 후 다시 시도해주세요."
        );
      }
    } finally {
      setIsGenerating(false);
    }
  }

  async function copyDraft() {
    if (!draft) {
      return;
    }

    await navigator.clipboard.writeText(draftToClipboardText(draft, selectedTitle));
    setCopyMessage("초안을 복사했어요. 블로그에 붙여넣은 뒤 광고 표시와 링크만 한 번 더 확인하세요.");
  }

  return (
    <main className="min-h-screen bg-[#fbfcfb]">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4">
          <Link href="/" className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-ink">
            <ArrowLeft className="h-4 w-4" />
            Pickly
          </Link>
          <div className="flex items-center gap-2">
            <Link href="/workspace" className={buttonStyles({ variant: "secondary", size: "sm" })}>
              워크스페이스
            </Link>
            <AuthStatus />
          </div>
        </div>
      </header>

      <section className="mx-auto max-w-6xl px-5 py-8 md:py-10">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div>
            <p className="text-sm font-bold text-mint">첫 글 만들기</p>
            <h1 className="mt-2 max-w-3xl text-3xl font-black tracking-normal text-ink md:text-4xl">
              번호대로 진행하면, 마지막에는 복사할 초안이 나옵니다.
            </h1>
            <p className="mt-4 max-w-2xl text-base leading-8 text-slate-600">
              상품은 1개만 있어도 시작할 수 있습니다. 더 비교하고 싶으면 같은 단계에서 계속 추가하면 됩니다.
            </p>
          </div>
          <div className="rounded-lg border border-emerald-100 bg-calm px-4 py-3 text-sm font-semibold leading-6 text-mint">
            {syncMessage || "OpenAI 키가 있으면 AI 초안, 없으면 템플릿 초안으로 작동합니다."}
          </div>
        </div>

        <ol className="mt-8 grid gap-3 md:grid-cols-4">
          {steps.map((step) => {
            const active = step.id === currentStep;
            const done = isStepDone(step.id);
            const accessible = canAccessStep(step.id);

            return (
              <li key={step.id}>
                <button
                  type="button"
                  disabled={!accessible}
                  className={cn(
                    "h-full w-full rounded-lg border p-4 text-left transition",
                    active && "border-mint bg-white shadow-soft",
                    !active && accessible && "border-slate-200 bg-white hover:border-mint/60",
                    !accessible && "border-slate-100 bg-slate-50 text-slate-400"
                  )}
                  onClick={() => goToStep(step.id)}
                >
                  <span
                    className={cn(
                      "grid h-8 w-8 place-items-center rounded-full text-sm font-black",
                      done ? "bg-mint text-white" : active ? "bg-calm text-mint" : "bg-slate-100 text-slate-500"
                    )}
                  >
                    {done ? <Check className="h-4 w-4" /> : step.id}
                  </span>
                  <span className="mt-3 block text-sm font-black text-ink">
                    {step.id}. {step.title}
                  </span>
                  <span className="mt-1 block text-xs leading-5 text-slate-500">{step.description}</span>
                </button>
              </li>
            );
          })}
        </ol>

        <section className="mt-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-bold text-mint">
                {currentStepMeta.id}. {currentStepMeta.title}
              </p>
              <h2 className="mt-1 text-2xl font-black text-ink">{currentStepMeta.description}</h2>
            </div>
            {currentStep > 1 ? (
              <Button type="button" variant="ghost" icon={<ChevronLeft className="h-4 w-4" />} onClick={goBack}>
                이전 단계
              </Button>
            ) : null}
          </div>

          {currentStep === 1 ? (
            <Card className="p-5 md:p-6">
              <div className="grid gap-5 lg:grid-cols-2">
                {profileQuestions.map((question) => (
                  <div key={question.key} className="rounded-lg bg-slate-50 p-4">
                    <h3 className="text-sm font-bold text-slate-700">{question.title}</h3>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {question.options.map((option) => {
                        const selected = profile[question.key] === option;
                        return (
                          <button
                            key={option}
                            type="button"
                            className={cn(
                              "inline-flex min-h-10 items-center gap-2 rounded-lg border px-3 py-2 text-sm font-semibold transition",
                              selected ? "border-mint bg-calm text-ink" : "border-slate-200 bg-white text-slate-600 hover:bg-white"
                            )}
                            onClick={() => chooseProfile(question.key, option)}
                          >
                            {selected ? <Check className="h-4 w-4 text-mint" /> : null}
                            {option}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
              <div className="mt-6 flex flex-col items-stretch justify-between gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:items-center">
                <p className="text-sm leading-6 text-slate-500">이 선택은 초안의 주제, 말투, 기본 예시를 잡는 데만 사용됩니다.</p>
                <Button type="button" disabled={!canContinueProfile} onClick={continueFromProfile}>
                  2. 상품 링크 추가로 이동
                </Button>
              </div>
            </Card>
          ) : null}

          {currentStep === 2 ? (
            <div className="grid gap-6 lg:grid-cols-[0.92fr_1.08fr]">
              <div className="grid gap-4 self-start">
                <Card>
                  <p className="text-sm font-bold text-mint">상품은 하나부터</p>
                  <h3 className="mt-1 text-xl font-black text-ink">링크를 넣으면 가능한 정보부터 채웁니다.</h3>
                  <p className="mt-3 text-sm leading-7 text-slate-600">
                    쿠팡 페이지가 일부 정보를 막을 수 있어서, 자동 입력 후 부족한 상품명이나 가격 메모만 직접 보완하면 됩니다.
                  </p>
                </Card>

                {showProductForm || products.length === 0 || editing ? (
                  <ProductForm
                    initialProduct={editing}
                    onSubmit={upsertProduct}
                    onCancelEdit={() => {
                      setEditing(null);
                      setShowProductForm(products.length === 0);
                    }}
                  />
                ) : (
                  <Button type="button" variant="secondary" icon={<Plus className="h-4 w-4" />} onClick={() => setShowProductForm(true)}>
                    상품 추가하기
                  </Button>
                )}
              </div>

              <div>
                <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
                  <div>
                    <p className="text-sm font-bold text-mint">글 재료</p>
                    <h3 className="text-2xl font-black text-ink">저장된 상품 {products.length}개</h3>
                  </div>
                  <span className="rounded-lg bg-calm px-3 py-2 text-sm font-bold text-mint">
                    {products.length >= 1 ? "초안 생성 가능" : "상품 1개 필요"}
                  </span>
                </div>
                <ProductList products={products} onEdit={startEditProduct} onDelete={deleteProduct} />
                <div className="mt-5 flex justify-end">
                  <Button type="button" disabled={products.length < 1} onClick={continueFromProducts}>
                    3. 글 설정으로 이동
                  </Button>
                </div>
              </div>
            </div>
          ) : null}

          {currentStep === 3 ? (
            <div className="grid gap-6 lg:grid-cols-[0.78fr_1.22fr]">
              <Card>
                <p className="text-sm font-bold text-mint">초안 설정</p>
                <h3 className="mt-1 text-xl font-black text-ink">글의 제목 방향과 말투를 정합니다.</h3>
                <label className="mt-5 grid gap-2 text-sm font-semibold text-slate-700">
                  글 주제
                  <input
                    className="h-11 rounded-lg border border-slate-200 bg-white px-3 text-sm font-normal text-ink outline-none transition placeholder:text-slate-400 focus:border-mint focus:ring-2 focus:ring-mint/20"
                    value={topic}
                    placeholder="예: 맥북 추천"
                    onChange={(event) => setTopic(event.target.value)}
                  />
                </label>
                <div className="mt-5">
                  <p className="text-sm font-semibold text-slate-700">글 톤</p>
                  <div className="mt-2 grid gap-2">
                    {tones.map((option) => (
                      <button
                        key={option}
                        type="button"
                        className={cn(
                          "rounded-lg border px-3 py-3 text-left text-sm font-semibold transition",
                          tone === option ? "border-mint bg-calm text-ink" : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                        )}
                        onClick={() => setTone(option)}
                      >
                        {option}
                      </button>
                    ))}
                  </div>
                </div>
              </Card>

              <Card>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-bold text-mint">초안에 넣을 상품</p>
                    <h3 className="mt-1 text-xl font-black text-ink">1개만 선택해도 만들 수 있습니다.</h3>
                  </div>
                  <Link href="#" className={buttonStyles({ variant: "secondary", size: "sm" })} onClick={(event) => {
                    event.preventDefault();
                    setCurrentStep(2);
                    setShowProductForm(true);
                  }}>
                    <Plus className="h-4 w-4" />상품 추가
                  </Link>
                </div>
                <div className="mt-4 grid gap-2">
                  {products.map((product) => {
                    const selected = selectedProductIds.includes(product.id);
                    return (
                      <button
                        key={product.id}
                        type="button"
                        className={cn(
                          "flex items-start justify-between gap-3 rounded-lg border px-3 py-3 text-left transition",
                          selected ? "border-mint bg-calm" : "border-slate-200 bg-white hover:bg-slate-50"
                        )}
                        onClick={() => toggleProduct(product.id)}
                      >
                        <span className="min-w-0">
                          <span className="block text-sm font-bold text-ink">{product.title}</span>
                          <span className="mt-1 block text-xs leading-5 text-slate-500">
                            {[product.priceMemo, product.reviewMemo, product.ratingMemo].filter(Boolean).join(" / ") || "메모 없음"}
                          </span>
                        </span>
                        {selected ? <Check className="mt-1 h-4 w-4 shrink-0 text-mint" /> : null}
                      </button>
                    );
                  })}
                </div>
              </Card>

              <Card className="lg:col-span-2">
                <div className="flex flex-col justify-between gap-4 md:flex-row md:items-start">
                  <div>
                    <p className="text-sm font-bold text-mint">AI 작성 지시문</p>
                    <h3 className="mt-1 text-xl font-black text-ink">사용자가 직접 고칠 수 있는 프롬프트입니다.</h3>
                    <p className="mt-2 text-sm leading-6 text-slate-600">
                      현재 기본값은 {getDraftPromptPresetLabel(promptPreset)}입니다. 직접 고치기 전까지는 상품 개수와 설정에 맞춰 자동으로 바뀝니다.
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-wrap gap-2">
                    <span className="inline-flex h-9 items-center rounded-lg bg-calm px-3 text-sm font-bold text-mint">
                      {getDraftPromptPresetLabel(promptPreset)}
                    </span>
                    <Button type="button" variant="secondary" size="sm" icon={<RotateCcw className="h-4 w-4" />} onClick={resetDraftPrompt}>
                      기본값으로
                    </Button>
                  </div>
                </div>
                <label className="mt-5 grid gap-2 text-sm font-semibold text-slate-700">
                  프롬프트 수정
                  <textarea
                    className="min-h-96 rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm font-normal leading-7 text-ink outline-none transition placeholder:text-slate-400 focus:border-mint focus:ring-2 focus:ring-mint/20"
                    value={draftPrompt}
                    onChange={(event) => updateDraftPrompt(event.target.value)}
                  />
                </label>
                <div className="mt-4 flex flex-col justify-between gap-3 border-t border-slate-100 pt-4 md:flex-row md:items-center">
                  <p className="text-sm leading-6 text-slate-500">
                    {isPromptEdited ? "수정한 프롬프트가 이번 초안 생성에 사용됩니다." : "Pickly 기본 프롬프트가 이번 초안 생성에 사용됩니다."}
                  </p>
                  <Button type="button" disabled={!canGenerate || isGenerating} icon={isGenerating ? <Loader2 className="h-4 w-4 animate-spin" /> : <PenLine className="h-4 w-4" />} onClick={createDraft}>
                    {isGenerating ? "초안 만드는 중" : "4. 초안 확인으로 이동"}
                  </Button>
                </div>
                {!canGenerate ? <p className="mt-3 text-sm text-slate-500">글 주제와 선택된 상품 1개 이상이 필요합니다.</p> : null}
                {draftWarning ? <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-800">{draftWarning}</p> : null}
              </Card>
            </div>
          ) : null}

          {currentStep === 4 ? (
            <div className="grid gap-6 lg:grid-cols-[0.82fr_1.18fr]">
              <div className="grid gap-4 self-start">
                <Card>
                  <div className="flex items-start gap-3">
                    <div className="rounded-lg bg-calm p-3 text-mint">
                      <Sparkles className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-mint">초안 확인</p>
                      <h3 className="mt-1 text-xl font-black text-ink">제목을 고르고 필요하면 바로 고치세요.</h3>
                    </div>
                  </div>
                  {draftSource ? (
                    <p className="mt-4 rounded-lg bg-slate-50 px-3 py-2 text-sm font-semibold text-slate-600">
                      생성 방식: {draftSource === "openai" ? "AI 초안" : "템플릿 초안"}
                    </p>
                  ) : null}
                  {draftWarning ? <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-800">{draftWarning}</p> : null}
                </Card>

                {draft ? (
                  <Card>
                    <h3 className="text-lg font-black text-ink">제목 후보 5개</h3>
                    <div className="mt-4 grid gap-2">
                      {draft.titleCandidates.map((title, index) => {
                        const selected = selectedTitleIndex === index;
                        return (
                          <button
                            key={`${title}-${index}`}
                            type="button"
                            className={cn(
                              "flex items-start gap-3 rounded-lg border px-3 py-3 text-left text-sm font-semibold transition",
                              selected ? "border-mint bg-calm text-ink" : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                            )}
                            onClick={() => {
                              setSelectedTitleIndex(index);
                              setSelectedTitle(title);
                            }}
                          >
                            <span className={cn("grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs", selected ? "bg-mint text-white" : "bg-slate-100 text-slate-500")}>
                              {selected ? <Check className="h-3.5 w-3.5" /> : index + 1}
                            </span>
                            {title}
                          </button>
                        );
                      })}
                    </div>
                    <label className="mt-5 grid gap-2 text-sm font-semibold text-slate-700">
                      선택한 제목 직접 수정
                      <input
                        className="h-11 rounded-lg border border-slate-200 bg-white px-3 text-sm font-normal text-ink outline-none transition placeholder:text-slate-400 focus:border-mint focus:ring-2 focus:ring-mint/20"
                        value={selectedTitle}
                        onChange={(event) => setSelectedTitle(event.target.value)}
                      />
                    </label>
                    <Button className="mt-5 w-full" type="button" icon={<Clipboard className="h-4 w-4" />} onClick={copyDraft}>
                      제목과 본문 복사하기
                    </Button>
                    {copyMessage ? <p className="mt-3 text-center text-sm font-semibold text-mint">{copyMessage}</p> : null}
                  </Card>
                ) : null}
              </div>

              {draft ? (
                <div>
                  <div className="mb-3 rounded-lg border border-slate-200 bg-white p-4 shadow-soft">
                    <p className="text-sm font-bold text-slate-500">선택한 제목</p>
                    <h3 className="mt-2 text-2xl font-black leading-9 text-ink">{selectedTitle || draft.titleCandidates[0]}</h3>
                  </div>
                  <DraftBody body={draft.body} />
                </div>
              ) : (
                <div className="grid min-h-96 place-items-center rounded-lg border border-dashed border-slate-300 bg-white p-8 text-center">
                  <div>
                    <FileText className="mx-auto h-10 w-10 text-slate-300" />
                    <h3 className="mt-4 text-xl font-black text-ink">아직 초안이 없습니다.</h3>
                    <p className="mt-2 text-sm leading-6 text-slate-600">이전 단계에서 초안을 만든 뒤 확인할 수 있습니다.</p>
                  </div>
                </div>
              )}
            </div>
          ) : null}
        </section>
      </section>
    </main>
  );
}
