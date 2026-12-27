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

export function AdminFullDashboard() {
  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#2F3A34]">管理ダッシュボード</h1>
      </div>

      {/* 第103便: 管理者への重要なお知らせ（問題があるときだけ） */}
      <AdminNoticesCard />

      {/* 第33便③: 今日やること（院長の秘書）。いちばん上に */}
      <AdminTodayCard />

      {/* 第91便: 毎日・毎週・月初・月末に確かめること */}
      <AdminRoutinesCard />

      <AdminPurposeHub cards={ADMIN_PURPOSE_CARDS} />

      <PriorityFocusMini />

      <details className="rounded-xl border border-[#E3DED6] bg-white">
        <summary className="cursor-pointer select-none px-4 py-3 text-sm font-medium text-[#38443E]">
          📈 院の動き（画面の使われ方・毎朝の自動処理）
        </summary>
        <div className="space-y-4 px-4 pb-4">
          <UsageCard />
          <CronStatusCard />
        </div>
      </details>
    </div>
  );
}
