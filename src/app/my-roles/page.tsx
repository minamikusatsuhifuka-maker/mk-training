"use client";

// 第83便: 🧑‍💼 私の担当・役割 — 自分が任されていること・すること・どこから操作するかを、ひと目で
// - 院長・事務長から任された仕事は、管理画面に移らず、この画面から通常の画面の中で開く（/my-roles/<項目>）
// - 見られるかどうかは今までどおりサーバー側の判定（任されていないものは出ない・開いても 404）
// - 管理画面に入るのは管理者だけ（左下の名前のメニューから）
import Link from "next/link";
import { useEffect, useState } from "react";
import { useGatedAccess } from "@/components/GatedNavLinks";
import { ADMIN_ITEMS } from "@/lib/admin-items";
import type { Duty } from "@/lib/role-board";

type Row = { href: string; label: string; note?: string; badge?: number };

function Card({ title, rows, empty }: { title: string; rows: Row[]; empty?: string }) {
  return (
    <section className="rounded-2xl border border-[#E3DED6] bg-white p-4">
      <h2 className="text-sm font-semibold text-[#38443E]">{title}</h2>
      {rows.length === 0 ? (
        <p className="mt-2 text-sm text-[#5F6B64]">{empty ?? "いまはありません"}</p>
      ) : (
        <ul className="mt-2 divide-y divide-[#EFEAE2]">
          {rows.map((r) => (
            <li key={r.href}>
              <Link href={r.href} className="flex items-center gap-3 rounded-lg px-2 py-2.5 hover:bg-[#F7F5F0]">
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px] text-[#2F3A34]">{r.label}</span>
                  {r.note && <span className="block text-xs text-[#5F6B64]">{r.note}</span>}
                </span>
                {!!r.badge && r.badge > 0 && <span className="rounded-full bg-[#C2574F] px-2 text-xs font-bold leading-5 text-white">{r.badge}</span>}
                <span className="text-[#789480]" aria-hidden="true">
                  ›
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** 管理画面のパス（/admin/xxx）を、通常の画面の中で開くパス（/my-roles/xxx）に */
const roleHref = (href: string) => (href.startsWith("/admin/") ? `/my-roles/${href.slice("/admin/".length)}` : href);

export default function MyRolesPage() {
  const access = useGatedAccess();
  const [me, setMe] = useState<{ isAdmin: boolean; items: string[] } | null>(null);
  // 第84便: みんなの担当・役割で、わたしが担当している業務
  const [duties, setDuties] = useState<Row[]>([]);
  useEffect(() => {
    fetch("/api/role-board", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { duties?: Duty[]; me?: string } | null) => {
        const mine = (j?.duties ?? []).filter((d) => d.members.some((m) => m.userId === j?.me));
        setDuties(
          mine.map((d) => {
            const kind = d.members.find((m) => m.userId === j?.me)?.kind;
            return { href: d.links[0]?.href ?? "/roles", label: `${kind === "sub" ? "（副）" : "（主）"}${d.name}`, note: [d.summary, d.consult && `相談先：${d.consult}`].filter(Boolean).join("　") };
          })
        );
      })
      .catch(() => {});
  }, []);
  useEffect(() => {
    fetch("/api/admin/my-items", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { isAdmin?: boolean; items?: string[] } | null) => setMe({ isAdmin: !!j?.isAdmin, items: j?.items ?? [] }))
      .catch(() => setMe({ isAdmin: false, items: [] }));
  }, []);

  // 院長・事務長から任された仕事（管理者は管理画面で全部できるので、ここには出さない）
  const delegated: Row[] = me && !me.isAdmin
    ? me.items
        .filter((k) => k !== "dashboard")
        .map((k) => ADMIN_ITEMS.find((i) => i.key === k))
        .filter((i): i is (typeof ADMIN_ITEMS)[number] => !!i)
        .map((i) => ({ href: roleHref(i.href), label: i.label, note: i.reason.length > 40 ? `${i.reason.slice(0, 40)}…` : i.reason }))
    : [];

  const growth: Row[] = [
    access["/staff-growth"] && { href: "/staff-growth", label: "🌱 可能性ノート（育成を担当している人）", note: "1on1・目標・フィードバックの記録と支援" },
    access["/admin/people-training"] && { href: "/my-roles/people-training", label: "🎓 人材育成研修" },
    access["/admin/people-training/guide"] && { href: "/my-roles/people-training/guide", label: "📘 欲求別成長支援ガイド" },
    access["/director-retrospective"] && { href: "/director-retrospective", label: "🧭 院長の振り返り記録" },
    access["/staff-contacts"] && { href: "/staff-contacts", label: "📇 スタッフ連絡先" },
  ].filter(Boolean) as Row[];

  const office: Row[] = [
    access["/doc-tasks"] && { href: "/doc-tasks", label: "📋 書類進捗", badge: access["/doc-tasks"]?.badge },
    access["/gifts"] && { href: "/gifts", label: "📇 関係先の名簿（取引先・年賀状）" },
  ].filter(Boolean) as Row[];

  const daily: Row[] = [
    { href: "/tasks", label: "✅ タスク・締切", note: "自分に割り当てられたタスクと、今週の締切" },
    { href: "/operations", label: "📋 業務チェック", note: "毎日の業務の確認" },
    { href: "/gantt", label: "🏁 年間計画・チーム活動", note: "院の計画と、参加しているチームプロジェクト" },
  ];

  return (
    <div className="mx-auto max-w-3xl space-y-4 p-4 md:p-6">
      <div>
        <h1 className="text-lg font-bold text-[#2F3A34]">🧑‍💼 私の担当・役割</h1>
        <p className="mt-1 text-sm text-[#4F5A54]">任されていること・すること・開く場所をまとめています。押すと、この画面の中で開きます。</p>
      </div>
      {me === null ? (
        <p className="text-sm text-[#5F6B64]">読み込み中…</p>
      ) : (
        <>
          {me.isAdmin && (
            <section className="rounded-2xl border border-[#CCD8CA] bg-[#F3F6F1] p-4 text-sm text-[#38443E]">
              管理者として、すべての設定は
              <Link href="/admin" className="mx-1 font-semibold underline underline-offset-2">
                管理画面
              </Link>
              から行えます。
            </section>
          )}
          <Card title="担当業務（みんなの担当・役割）" rows={duties} empty="いま登録されている担当業務はありません" />
          {!me.isAdmin && <Card title="院長・事務長から任された仕事" rows={delegated} empty="いま任されている仕事はありません" />}
          {growth.length > 0 && <Card title="人材育成・支援" rows={growth} />}
          {office.length > 0 && <Card title="院の事務" rows={office} />}
          <Card title="いつもの仕事" rows={daily} />
          <p className="px-1 text-xs text-[#5F6B64]">
            月当番は、いまはありません。スタッフ全員の担当は
            <Link href="/roles" className="mx-1 underline underline-offset-2">
              みんなの担当・役割
            </Link>
            で見られます。
          </p>
        </>
      )}
    </div>
  );
}
