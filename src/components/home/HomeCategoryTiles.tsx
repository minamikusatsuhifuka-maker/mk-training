"use client";

// 第72便: ホームの9つのカテゴリー（大きなタイル）
// - 押すと、そのカテゴリーの既存の機能が一覧で開く（中身は左のメニューと同じ行き先へのリンクだけ。新しく作り直さない）
// - 出すのは、この人に見えている項目だけ（院長のメニュー構成と権限の判定をそのまま使う）
// - まだ無い機能は「準備中」と明示する
import { hideHubChildren } from "@/lib/staff-hubs";
import { useMemo, useState } from "react";
import type React from "react";
import Link from "next/link";
import { useResolvedNav } from "@/lib/use-nav";
import { filterNavForViewer, useGatedAccess } from "@/components/GatedNavLinks";
import { ALWAYS_ENTRIES, PORTAL_CATEGORIES as HOME_CATEGORIES } from "@/lib/portal-categories";

export function HomeCategoryTiles({ extras = {}, embedded = false }: { extras?: Record<string, React.ReactNode[]>; embedded?: boolean } = {}) {
  const gated = useGatedAccess();
  const resolved = hideHubChildren(useResolvedNav());
  const visible = useMemo(() => {
    const { sections, bottom } = filterNavForViewer(resolved, gated);
    const m = new Map<string, { href: string; label: string }>();
    for (const i of sections.flatMap((x) => x.items)) m.set(i.key, { href: i.href, label: i.label });
    for (const g of bottom) m.set(g.key, { href: g.href, label: g.label });
    for (const [href, label] of Object.entries(ALWAYS_ENTRIES)) m.set(href, { href, label });
    return m;
  }, [resolved, gated]);
  const [open, setOpen] = useState("");
  const cat = HOME_CATEGORIES.find((c) => c.id === open);

  return (
    <section className={embedded ? "" : "px-4 pt-4"} aria-label="カテゴリー" data-home-categories>
      {/* 第123便: 3列×3段の縦型タイル（名前を省略せずに出す・どの端末でもスクロールせずに9つが見える大きさ） */}
      <div className="grid grid-cols-3 gap-2">
        {HOME_CATEGORIES.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setOpen((v) => (v === c.id ? "" : c.id))}
            aria-expanded={open === c.id}
            className={`group relative flex min-h-[92px] flex-col items-center justify-center gap-1 rounded-2xl border bg-white px-1.5 py-2 text-center shadow-sm lg:min-h-[60px] lg:py-1.5 lg:flex-row lg:justify-start lg:gap-2.5 lg:px-3 lg:text-left transition active:scale-[0.98] ${
              open === c.id ? "border-[#789480] ring-2 ring-[#789480]" : "border-[#E3DED6] hover:border-[#789480] hover:shadow"
            }`}
          >
            {/* 第74便: アイコンの大きさ・高さ・角丸・余白をそろえる。色は丸の中だけ（文字は濃い色で読みやすく） */}
            <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border text-2xl ${c.tone}`} aria-hidden="true">
              {c.icon}
            </span>
            {/* 第125便: PCでは横並び（アイコン｜名前と説明）にして高さを抑え、スクロールせずに全体が見えるように */}
            <span className="block min-w-0 max-w-full">
              <span className="block text-[14px] font-bold leading-tight text-[#2F3A34] sm:text-[15px]">{c.name}</span>
              <span className="hidden max-w-full truncate text-[11px] leading-tight text-[#4A5650] sm:block">{c.desc}</span>
            </span>
            <span className={`absolute right-1.5 top-1 text-sm text-[#789480] transition-transform ${open === c.id ? "rotate-90" : ""}`} aria-hidden="true">
              ›
            </span>
          </button>
        ))}
      </div>
      {cat && (
        <div className="mt-2 rounded-2xl border border-gray-200 bg-white p-3" data-home-category-panel>
          <p className="mb-2 text-sm font-semibold text-gray-900">
            {cat.icon} {cat.name}
          </p>
          <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
            {cat.entries.map((e, i) => {
              if (typeof e === "string") {
                const v = visible.get(e);
                if (!v) return null;
                return (
                  <Link key={i} href={v.href} className="flex min-h-[44px] items-center rounded-lg border border-gray-200 px-3 text-sm text-gray-900 hover:bg-gray-50">
                    {v.label}
                  </Link>
                );
              }
              if ("ext" in e)
                return (
                  <a key={i} href={e.ext} target="_blank" rel="noopener noreferrer" className="flex min-h-[44px] items-center rounded-lg border border-gray-200 px-3 text-sm text-gray-900 hover:bg-gray-50">
                    {e.label} <span className="ml-1 text-xs text-gray-500">↗</span>
                  </a>
                );
              return (
                <span key={i} className="flex min-h-[44px] items-center rounded-lg border border-dashed border-gray-300 px-3 text-sm text-gray-500">
                  {e.soon}
                  <span className="ml-2 shrink-0 rounded-full bg-gray-100 px-2 py-0.5 text-[10px]">準備中</span>
                </span>
              );
            })}
          </div>
          {/* 第75便: ホームから移した欄（経営方針・歩み・ありがとう・気づき・資料庫の新着など）。中身・権限は今までのまま */}
          {(extras[cat.id] ?? []).length > 0 && <div className="mt-3 -mx-3 border-t border-gray-100">{extras[cat.id]}</div>}
        </div>
      )}
    </section>
  );
}
