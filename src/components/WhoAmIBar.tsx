"use client";

// 第12便: いまログインしているのは誰か（名前と立場）を画面の右上に常に出す。
// 立場: 管理者／任された機能あり／スタッフ（判定は /api/admin/my-items＝自分の情報だけ）。
// あわせて「管理画面へ」「スタッフ画面へ」の切り替えをここに1つだけ置く（どちらにいるかも表示）。

import { formatPersonName } from "@/lib/staff-sheet";
import { useEffect, useState } from "react";
import Link from "next/link";
import type { User } from "@supabase/supabase-js";
import { getSupabaseBrowserClient } from "@/lib/supabase-browser";

type Role = "admin" | "delegate" | "staff" | null;

function nameOf(user: User): string {
  const meta = user.user_metadata as Record<string, unknown> | null;
  const n = typeof meta?.display_name === "string" ? formatPersonName(meta.display_name) : ""; // 第116便
  return n || user.email || "";
}

const ROLE_LABEL: Record<Exclude<Role, null>, string> = {
  admin: "管理者",
  delegate: "任された機能あり",
  staff: "スタッフ",
};

export function WhoAmIBar({ where, dark = false }: { where: "staff" | "admin"; dark?: boolean }) {
  const [name, setName] = useState("");
  const [role, setRole] = useState<Role>(null);

  useEffect(() => {
    let alive = true;
    getSupabaseBrowserClient()
      .auth.getUser()
      .then(({ data }) => alive && data.user && setName(nameOf(data.user)))
      .catch(() => {});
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

  if (!name) return null;
  const canAdmin = role === "admin" || role === "delegate";
  const chip = dark
    ? "border-slate-500 bg-slate-700/60 text-slate-100"
    : "border-gray-300 bg-white text-gray-800";
  return (
    <div className="flex flex-wrap items-center justify-end gap-2" data-whoami>
      {/* 第21便: 使い方ガイド（スタッフ画面） */}
      {where === "staff" && (
        <Link
          href="/guide"
          className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs min-h-[32px] ${chip} hover:bg-gray-50`}
          title="よくある質問・使い方"
        >
          ❓ 使い方
        </Link>
      )}
      {where === "staff" ? (
        <Link
          href="/profile"
          className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs min-h-[32px] hover:bg-gray-50 ${chip}`}
          title="いまログインしているアカウント（押すとマイプロフィール）"
        >
          👤 {name}
          {role && <span className="opacity-75">・{ROLE_LABEL[role]}</span>}
        </Link>
      ) : (
        <span
        className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2.5 py-1 text-xs ${chip}`}
        title="いまこの画面を開いている（ログインしている）アカウント"
      >
        👤 {name}
        {/* 第123便: スマホでは名前だけ（折り返して帯が高くならないように） */}
        {role && <span className="hidden opacity-75 sm:inline">・{ROLE_LABEL[role]}</span>}
        </span>
      )}
      {where === "staff" && canAdmin && (
        <Link
          href="/admin"
          className="inline-flex items-center rounded-full bg-slate-800 px-3 py-1 text-xs text-white hover:bg-slate-700 min-h-[32px]"
          title="設定・スタッフ管理・ポートフォリオなど運営の作業"
        >
          ⚙ 管理画面へ
        </Link>
      )}
      {where === "admin" && (
        <Link
          href="/"
          className="inline-flex items-center rounded-full bg-teal-600 px-3 py-1 text-xs text-white hover:bg-teal-500 min-h-[32px]"
          title="ホーム・私のポートフォリオ・タスクなど毎日の利用"
        >
          🏠 スタッフ画面へ
        </Link>
      )}
    </div>
  );
}
