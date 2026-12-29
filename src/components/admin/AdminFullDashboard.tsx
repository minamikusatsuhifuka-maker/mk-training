"use client";

// 管理ダッシュボードの本文（院長＝管理者の画面）。255: 任された幹部には AdminDelegateDashboard を出す（どちらを出すかは app/admin/page.tsx＝サーバーが決める）
// 第46便: 一般的な管理画面の形に整理。上から「今日やること」→「やりたいことから選ぶ」→「いま注力すること」。
//   各画面への大きなカードは左のメニューと重なっていたので外した（行き先・権限は左のメニューと入口カードにそのまま残る）。
//   利用状況と定時処理の結果は、いちばん下にたたんで置く。
// 201: 院長の「★ いま注力すること」3件。院長でなければ何も出ない（部品側で fail-close）
import { PriorityFocusMini } from "@/components/admin/PriorityFocusMini";
// 219: 毎朝8時の定時処理の前回の結果。こちらも院長のみ（部品側で fail-close）
import { CronStatusCard } from "@/components/admin/CronStatusCard";
// 第8便: 入口「やりたいことから選ぶ」（目的別・共有範囲の色分き）
import { AdminPurposeHub, ADMIN_PURPOSE_CARDS } from "@/components/admin/AdminPurposeHub";
import { UsageCard } from "@/components/admin/UsageCard";
import { AdminTodayCard } from "@/components/admin/AdminTodayCard";
import { AdminRoutinesCard } from "@/components/admin/AdminRoutinesCard";
import { AdminNoticesCard } from "@/components/admin/AdminNoticesCard";
import { DirectorInboxCard } from "@/components/admin/DirectorInboxCard";
import { useEffect, useState } from "react";

// 第130便: 毎日使うもの（📅 今日）と、たまに使うもの（🗂 機能・設定）をタブで分ける。選んだタブは端末に覚える
type Tab = "today" | "tools";
const TAB_KEY = "mk-admin-dashboard-tab";

export function AdminFullDashboard() {
  const [tab, setTab] = useState<Tab>("today");
  useEffect(() => {
    try {
      if (localStorage.getItem(TAB_KEY) === "tools") void Promise.resolve().then(() => setTab("tools"));
    } catch {
      /* 端末に覚えられないときは「今日」 */
    }
  }, []);
  const choose = (t: Tab) => {
    setTab(t);
    try {
      localStorage.setItem(TAB_KEY, t);
    } catch {
      /* 覚えられなくても切り替えはできる */
    }
  };
  return (
    <div className="max-w-4xl space-y-6">
      <div className="flex flex-wrap items-end gap-3">
        <h1 className="mr-auto text-2xl font-bold text-[#2F3A34]">管理ダッシュボード</h1>
        <div role="tablist" aria-label="ダッシュボードの切り替え" className="flex gap-1 rounded-xl border border-[#E3DED6] bg-[#F4F2EE] p-1">
          {(
            [
              ["today", "📅 今日"],
              ["tools", "🗂 機能・設定"],
            ] as const
          ).map(([k, l]) => (
            <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => choose(k)} className={`min-h-[44px] rounded-lg px-4 text-sm ${tab === k ? "bg-white font-semibold text-[#2F3A34] shadow-sm" : "text-[#5F6B64]"}`}>
              {l}
            </button>
          ))}
        </div>
      </div>

      {tab === "today" ? (
        <>
          {/* 第103便: 管理者への重要なお知らせ（問題があるときだけ） */}
          <AdminNoticesCard />
          {/* 第33便③: 今日やること（院長の秘書）。いちばん上に */}
          <AdminTodayCard />
          {/* 第130便: 院長への相談・確認・承認のお願い */}
          <DirectorInboxCard />
          {/* 201: 院長の「★ いま注力すること」 */}
          <PriorityFocusMini />
          {/* 第91便: 毎日・毎週・月初・月末に確かめること */}
          <AdminRoutinesCard />
        </>
      ) : (
        <>
          <AdminPurposeHub cards={ADMIN_PURPOSE_CARDS} />
          <details className="rounded-xl border border-[#E3DED6] bg-white">
            <summary className="cursor-pointer select-none px-4 py-3 text-sm font-medium text-[#38443E]">
              📈 使われ方と見直し候補・毎朝の自動処理
            </summary>
            <div className="space-y-4 px-4 pb-4">
              <UsageCard />
              <CronStatusCard />
            </div>
          </details>
        </>
      )}
    </div>
  );
}
