"use client";

import { FormEvent, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Lock, Mail, Sparkles } from "lucide-react";
import { Button } from "@/components/Button";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { cn } from "@/lib/utils";

type AuthMode = "signin" | "signup";

const futureProviders = ["Google", "Naver", "Kakao"];

function getFriendlyError(message: string) {
  if (message.includes("Invalid login credentials")) {
    return "이메일 또는 비밀번호가 맞지 않습니다.";
  }

  if (message.includes("User already registered")) {
    return "이미 가입된 이메일입니다. 로그인으로 다시 시도해보세요.";
  }

  if (message.includes("Password should be")) {
    return "비밀번호는 최소 6자 이상으로 입력해주세요.";
  }

  return message || "인증 처리 중 문제가 생겼습니다.";
}

export function AuthForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = useMemo(() => searchParams.get("next") || "/workspace", [searchParams]);
  const initialMode = searchParams.get("mode") === "signup" ? "signup" : "signin";
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");

    if (!isSupabaseConfigured()) {
      setMessage("Supabase URL과 anon key를 .env.local에 먼저 설정해주세요.");
      return;
    }

    if (password.length < 6) {
      setMessage("비밀번호는 최소 6자 이상으로 입력해주세요.");
      return;
    }

    setIsSubmitting(true);

    try {
      const supabase = createSupabaseBrowserClient();

      if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextPath)}`
          }
        });

        if (error) {
          throw error;
        }

        if (data.session) {
          router.push(nextPath);
          router.refresh();
          return;
        }

        setMessage("가입 확인 메일을 보냈어요. 메일의 확인 링크를 누르면 Pickly로 돌아옵니다.");
        return;
      }

      const { error } = await supabase.auth.signInWithPassword({
        email,
        password
      });

      if (error) {
        throw error;
      }

      router.push(nextPath);
      router.refresh();
    } catch (error) {
      setMessage(getFriendlyError(error instanceof Error ? error.message : ""));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-soft md:p-6">
      <div className="grid grid-cols-2 rounded-lg bg-slate-100 p-1">
        {([
          ["signin", "로그인"],
          ["signup", "회원가입"]
        ] as const).map(([value, label]) => (
          <button
            key={value}
            type="button"
            className={cn(
              "h-10 rounded-md text-sm font-bold transition",
              mode === value ? "bg-white text-ink shadow-sm" : "text-slate-500 hover:text-ink"
            )}
            onClick={() => {
              setMode(value);
              setMessage("");
            }}
          >
            {label}
          </button>
        ))}
      </div>

      <form className="mt-5 grid gap-4" onSubmit={handleSubmit}>
        <label className="grid gap-2 text-sm font-semibold text-slate-700">
          이메일
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              className="h-11 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-sm font-normal text-ink outline-none transition placeholder:text-slate-400 focus:border-mint focus:ring-2 focus:ring-mint/20"
              type="email"
              autoComplete="email"
              required
              value={email}
              placeholder="you@example.com"
              onChange={(event) => setEmail(event.target.value)}
            />
          </div>
        </label>

        <label className="grid gap-2 text-sm font-semibold text-slate-700">
          비밀번호
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              className="h-11 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-sm font-normal text-ink outline-none transition placeholder:text-slate-400 focus:border-mint focus:ring-2 focus:ring-mint/20"
              type="password"
              autoComplete={mode === "signup" ? "new-password" : "current-password"}
              minLength={6}
              required
              value={password}
              placeholder="6자 이상"
              onChange={(event) => setPassword(event.target.value)}
            />
          </div>
        </label>

        <Button className="h-12 w-full" type="submit" disabled={isSubmitting}>
          {isSubmitting ? "처리 중" : mode === "signup" ? "이메일로 회원가입" : "이메일로 로그인"}
        </Button>
      </form>

      {message ? <p className="mt-4 rounded-lg bg-calm px-3 py-3 text-sm font-semibold leading-6 text-mint">{message}</p> : null}

      <div className="mt-6 border-t border-slate-100 pt-5">
        <div className="flex items-center gap-2 text-sm font-bold text-slate-500">
          <Sparkles className="h-4 w-4" />
          다음 로그인 확장 자리
        </div>
        <div className="mt-3 grid gap-2 sm:grid-cols-3">
          {futureProviders.map((provider) => (
            <button
              key={provider}
              type="button"
              disabled
              className="h-10 rounded-lg border border-slate-200 bg-slate-50 text-sm font-bold text-slate-400"
            >
              {provider}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
