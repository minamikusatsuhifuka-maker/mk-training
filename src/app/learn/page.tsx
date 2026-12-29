"use client";

// 第109便→第148便: 📚 学びの棚 — まず「やりたいこと」を4つの大きなボタンから選ぶ（迷わない・すぐ動ける）
// 見られる項目（機能スイッチ・準備中を反映）だけを並べる。資料はいちばん下に小さく
import { useState } from "react";
import Link from "next/link";
import { useResolvedNav } from "@/lib/use-nav";
import { LEARN_SHELVES } from "@/lib/staff-hubs";

const GOALS: { shelf: string; icon: string; title: string; desc: string }[] = [
  { shelf: "clinical", icon: "🔍", title: "調べる", desc: "薬・禁忌・妊娠授乳・病気" },
  { shelf: "work", icon: "📋", title: "手順を見る", desc: "受付・クラーク・算定・マニュアル" },
  { shelf: "practice", icon: "🎯", title: "練習する", desc: "クイズ・ロールプレイ・症例" },
  { shelf: "beauty", icon: "💬", title: "美容・カウンセリング", desc: "美容メニュー・スキンケア" },
];

export default function LearnShelvesPage() {
  const resolved = useResolvedNav();
  const items = new Map(resolved.flatMap((c) => c.items).map((i) => [i.key, i]));
  const [pick, setPick] = useState("clinical");
  const listOf = (id: string) => (LEARN_SHELVES.find((s) => s.id === id)?.keys ?? []).map((k) => items.get(k)).filter((i): i is NonNullable<typeof i> => !!i);
  const shelf = LEARN_SHELVES.find((s) => s.id === pick);
  const docs = listOf("docs");
  return (
    <div className="mx-auto max-w-5xl space-y-5 p-1">
      <div>
        <h1 className="text-2xl font-bold text-[#2F3A34]">📚 学びの棚</h1>
        <p className="mt-1 text-sm text-[#5F6B64]">やりたいことを選んでください。分からないことは、左のメニューの「🤖 AI院長」に聞けます。</p>
      </div>
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-4" role="tablist" aria-label="やりたいこと">
        {GOALS.map((g) => (
          <button
            key={g.shelf}
            type="button"
            role="tab"
            aria-selected={pick === g.shelf}
            onClick={() => setPick(g.shelf)}
            className={`min-h-[88px] rounded-2xl border-2 p-3 text-left transition-colors ${pick === g.shelf ? "border-[#3F5442] bg-[#E4ECE2]" : "border-[#E3DED6] bg-white hover:bg-[#FAF8F4]"}`}
          >
            <span className="text-2xl" aria-hidden>{g.icon}</span>
            <span className="mt-0.5 block text-base font-bold text-[#2F3A34]">{g.title}</span>
            <span className="block text-xs text-[#5F6B64]">{g.desc}</span>
          </button>
        ))}
      </div>
      {shelf && (
        <section>
          <p className="mb-2 text-xs text-[#5F6B64]">{shelf.desc}</p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
            {listOf(shelf.id).map((i) => {
              const m = i.label.match(/^(\p{Extended_Pictographic}\uFE0F?)\s*(.*)$/u);
              return (
                <Link key={i.key} href={i.href} className="flex min-h-[72px] flex-col justify-center rounded-xl border border-[#E3DED6] bg-white p-3 hover:bg-[#FAF8F4]">
                  <span className="text-xl" aria-hidden>{m ? m[1] : "📘"}</span>
                  <span className="mt-1 text-sm font-medium text-[#2F3A34]">{m ? m[2] : i.label}</span>
                </Link>
              );
            })}
          </div>
        </section>
      )}
      {docs.length > 0 && (
        <section className="border-t border-[#E3DED6] pt-3">
          <p className="mb-1.5 text-xs font-semibold text-[#5F6B64]">📖 資料</p>
          <div className="flex flex-wrap gap-1.5">
            {docs.map((i) => (
              <Link key={i.key} href={i.href} className="inline-flex min-h-[40px] items-center rounded-full border border-[#E3DED6] bg-white px-3 text-[13px] text-[#38443E] hover:bg-[#FAF8F4]">
                {i.label}
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
