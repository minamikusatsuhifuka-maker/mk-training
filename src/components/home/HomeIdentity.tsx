"use client";

// 第125便: ホームの右上に「だれの画面か」を出す（名前・役職・選んだキャラクター）。
// - 出すのは本人の情報だけ（本人の画面で本人に見せる）。他人の情報は読まない
// - 役職は本人のプロフィールの役職（看護師・マルチタスク医療事務・医師など）。管理者なら「管理者」も添える
// - キャラクターはポートフォリオの「キャラ・色を選ぶ」で本人が選んだもの。まだなら当院のチワワの顔＋「選ぶ」
// - 押すと私のポートフォリオ（キャラクターを選び直せる）
import { useEffect, useState } from "react";
import Link from "next/link";
import { getSupabaseBrowserClient } from "@/lib/supabase-browser";
import { formatPersonName } from "@/lib/staff-sheet";
import { loadStaffProfile } from "@/lib/staff-profiles";
import { loadProfileRoleConfig, resolveRole } from "@/lib/profile-roles";
import { useSheetTheme } from "@/lib/sheet-theme";
import { CharacterSVG } from "@/components/CharacterNotification";
import { DogFace } from "@/components/portal-dog/PortalDog";

export function HomeIdentity({ compact = false }: { compact?: boolean }) {
  const [name, setName] = useState("");
  const [roleLabel, setRoleLabel] = useState("");
  const [isAdmin, setIsAdmin] = useState(false);
  const [theme] = useSheetTheme();

  useEffect(() => {
    let alive = true;
    void (async () => {
      try {
        const { data } = await getSupabaseBrowserClient().auth.getUser();
        const u = data.user;
        if (!u || !alive) return;
        const meta = u.user_metadata as Record<string, unknown> | null;
        setName((typeof meta?.display_name === "string" ? formatPersonName(meta.display_name) : "") || u.email || "");
        const [profile, roles] = await Promise.all([loadStaffProfile(u.id), loadProfileRoleConfig()]);
        if (alive) setRoleLabel(resolveRole(roles, profile?.role).label);
      } catch {
        /* 名前が出ないだけ（ホームはそのまま使える） */
      }
    })();
    fetch("/api/admin/my-items", { cache: "no-store", credentials: "same-origin" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { isAdmin?: boolean } | null) => alive && setIsAdmin(!!j?.isAdmin))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  if (!name) return null;
  const sub = [roleLabel, isAdmin ? "管理者" : ""].filter(Boolean).join("・");
  const size = compact ? 34 : 42;
  return (
    <Link
      href="/my-growth"
      data-home-identity
      title="いまログインしている人（押すと私のポートフォリオ・キャラクターを選べます）"
      className="inline-flex min-h-[44px] max-w-full items-center gap-2 rounded-full border border-[#E3DED6] bg-white/90 py-1 pl-1 pr-3 text-left shadow-sm hover:bg-[#F7F5F1]"
    >
      <span className="flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#F7F3EC]" style={{ width: size, height: size }}>
        {theme.character ? <CharacterSVG type={theme.character} size={size} /> : <DogFace size={size} mood="happy" />}
      </span>
      <span className="min-w-0 leading-tight">
        <span className="block truncate text-[14px] font-semibold text-[#2F3A34]">{name}</span>
        <span className="block truncate text-[11.5px] text-[#5F6B64]">
          {sub || "スタッフ"}
          {!theme.character && <span className="ml-1 text-[#56705A] underline">キャラを選ぶ</span>}
        </span>
      </span>
    </Link>
  );
}
