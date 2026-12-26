"use client";

// ログイン状態メニュー（サイドバー下部・モバイルドロワー用）
// 未ログイン: 「ログイン」リンク ／ ログイン中: 表示名＋マイプロフィール＋ログアウト

import { useEffect, useState } from "react";
import Link from "next/link";
import type { User } from "@supabase/supabase-js";
import { getSupabaseBrowserClient } from "@/lib/supabase-browser";
import { reloadTo } from "@/lib/auth-navigation";
import { clearDraftsIfTerminal } from "@/lib/terminal-client";

function displayNameOf(user: User): string {
  const meta = user.user_metadata as Record<string, unknown> | null;
  const name = typeof meta?.display_name === "string" ? meta.display_name : "";
  return name || user.email || "";
}

const ROLE_LABEL = { admin: "管理者", delegate: "任された機能あり", staff: "スタッフ" } as const;

export function UserMenu({ onNavigate }: { onNavigate?: () => void }) {
  const [user, setUser] = useState<User | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [open, setOpen] = useState(false);
  const [role, setRole] = useState<"admin" | "delegate" | "staff" | null>(null);
  useEffect(() => {
    let alive = true;
    fetch("/api/admin/my-items", { cache: "no-store", credentials: "same-origin" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { isAdmin?: boolean; items?: string[] } | null) => {
        if (!alive || !j) return;
        setRole(j.isAdmin ? "admin" : (j.items ?? []).length > 0 ? "delegate" : "staff");
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    supabase.auth
      .getUser()
      .then(({ data }) => setUser(data.user))
      .catch(() => {})
      .finally(() => setLoaded(true));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => {
      setUser(session?.user ?? null);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  const handleLogout = async () => {
    // 192 D: 院内端末では、そのタブの下書き（176-補）をログアウト時に消す
    clearDraftsIfTerminal();
    const supabase = getSupabaseBrowserClient();
    await supabase.auth.signOut();
    onNavigate?.();
    // 162: 画面ごと読み込み直してログイン画面へ。
    // router.push だとログイン中に読み込んだ画面がクライアント側に残るため、
    // ログアウト後に戻る操作で中身が見えうる（閉じる方向の是正）。
    // 行き先が / ではなく /login なのは、/ は未ログインでは開けないため（160）。
    reloadTo("/login");
  };

  if (!loaded) return null;

  if (!user) {
    return (
      <Link
        href="/login"
        onClick={onNavigate}
        className="flex items-center gap-1.5 rounded-md px-2 py-1.5 text-xs text-muted-foreground hover:text-foreground hover:bg-accent transition-colors"
      >
        <span>🔑</span>
        <span>ログイン</span>
      </Link>
    );
  }

  // 第77便: 名前と役割を出し、押すとマイプロフィール・表示設定・管理画面（権限のある人だけ）・ログアウト
  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left hover:bg-accent"
      >
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#EEF2EC] text-sm" aria-hidden="true">
          👤
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium text-[#38443E]">{displayNameOf(user)}</span>
          {role && <span className="block text-[11px] text-[#4A5650]">{ROLE_LABEL[role]}</span>}
        </span>
        <span className={`text-xs text-[#789480] transition-transform ${open ? "rotate-180" : ""}`} aria-hidden="true">
          ▴
        </span>
      </button>
      {open && (
        <div className="mt-1 space-y-0.5 rounded-lg border border-border bg-white p-1 shadow-sm">
          <Link href="/profile" onClick={onNavigate} className="flex items-center gap-2 rounded-md px-2 py-2 text-sm text-[#38443E] hover:bg-accent">
            <span aria-hidden="true">✏️</span>マイプロフィール
          </Link>
          {(role === "admin" || role === "delegate") && (
            <Link href="/admin" onClick={onNavigate} className="flex items-center gap-2 rounded-md px-2 py-2 text-sm text-[#38443E] hover:bg-accent">
              <span aria-hidden="true">⚙</span>管理画面へ
            </Link>
          )}
          <button type="button" onClick={handleLogout} className="flex w-full items-center gap-2 rounded-md px-2 py-2 text-sm text-[#38443E] hover:bg-accent">
            <span aria-hidden="true">🚪</span>ログアウト
          </button>
        </div>
      )}
    </div>
  );
}
