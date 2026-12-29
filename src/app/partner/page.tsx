"use client";

// 第127便: 外部のサポートメンバーの入口（スタッフ用のメニュー・外枠は読み込まない）
// - ここで開けるのは、参加しているプロジェクトだけ（判定はサーバーと proxy）
// - スタッフがここを開いたときは、スタッフ用の 🤝 プロジェクトへ案内する
import { useEffect, useState } from "react";
import Link from "next/link";
import { ProjectsBoard } from "@/components/projects/ProjectsBoard";
import { getSupabaseBrowserClient } from "@/lib/supabase-browser";
import { reloadTo } from "@/lib/auth-navigation";
import { formatPersonName } from "@/lib/staff-sheet";

export default function PartnerPage() {
  const [who, setWho] = useState<{ name: string; external: boolean } | null>(null);
  useEffect(() => {
    getSupabaseBrowserClient()
      .auth.getUser()
      .then(({ data }) => {
        const u = data.user;
        if (!u) return;
        const meta = (u.user_metadata ?? {}) as Record<string, unknown>;
        const app = (u.app_metadata ?? {}) as Record<string, unknown>;
        setWho({ name: formatPersonName(typeof meta.display_name === "string" ? meta.display_name : "") || u.email || "", external: app.role === "external" });
      })
      .catch(() => {});
  }, []);
  const logout = async () => {
    await getSupabaseBrowserClient().auth.signOut();
    reloadTo("/login");
  };
  return (
    <div className="min-h-screen bg-[#FAF8F4]">
      <header className="flex flex-wrap items-center gap-2 border-b border-[#E3DED6] bg-white px-4 py-3">
        <span className="mr-auto font-bold text-[#2F3A34]">南草津皮フ科 <span className="font-normal text-[#5F6B64]">プロジェクト</span></span>
        {who && <span className="text-sm text-[#38443E]">👤 {who.name}</span>}
        <button type="button" onClick={logout} className="min-h-[44px] rounded-lg border border-[#DDD6CB] bg-white px-3 text-sm text-[#38443E]">
          ログアウト
        </button>
      </header>
      {who && !who.external ? (
        <p className="m-4 rounded-xl border border-[#E3DED6] bg-white p-4 text-sm">
          ここは外部のサポートメンバーの入口です。スタッフの方は <Link href="/projects" className="text-[#3F5442] underline">🤝 プロジェクト</Link> から開いてください。
        </p>
      ) : (
        <ProjectsBoard mode="partner" />
      )}
    </div>
  );
}
