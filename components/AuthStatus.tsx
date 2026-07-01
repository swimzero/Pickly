"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import type { User } from "@supabase/supabase-js";
import { Button, buttonStyles } from "@/components/Button";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export function AuthStatus() {
  const router = useRouter();
  const pathname = usePathname();
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(isSupabaseConfigured());

  useEffect(() => {
    if (!isSupabaseConfigured()) {
      setIsLoading(false);
      return;
    }

    const supabase = createSupabaseBrowserClient();

    supabase.auth.getUser().then(({ data }) => {
      setUser(data.user);
      setIsLoading(false);
    });

    const {
      data: { subscription }
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      setIsLoading(false);
    });

    return () => subscription.unsubscribe();
  }, []);

  async function signOut() {
    const supabase = createSupabaseBrowserClient();
    await supabase.auth.signOut();
    setUser(null);
    router.refresh();
  }

  if (isLoading) {
    return <span className="text-sm font-semibold text-slate-400">확인 중</span>;
  }

  if (!user) {
    const next = pathname && pathname !== "/auth" ? `?next=${encodeURIComponent(pathname)}` : "";

    return (
      <Link href={`/auth${next}`} className={buttonStyles({ variant: "secondary", size: "sm" })}>
        로그인
      </Link>
    );
  }

  return (
    <div className="flex items-center gap-2">
      <span className="hidden max-w-44 truncate text-sm font-semibold text-slate-600 sm:inline">{user.email}</span>
      <Button type="button" variant="ghost" size="sm" onClick={signOut}>
        로그아웃
      </Button>
    </div>
  );
}
