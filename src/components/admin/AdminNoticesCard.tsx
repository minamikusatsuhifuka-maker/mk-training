"use client";

// 第103便: 管理者への重要なお知らせ。問題があるときだけ出す（何もなければ出さない）。
// - 毎朝8時の自動処理が失敗した／メール送信が止まっている
// - AIの利用額が予算の注意ライン・上限に近い
// 出すのは結果と件数だけ（個人の情報は出さない）。押すと詳しい画面へ。
import { useEffect, useState } from "react";
import Link from "next/link";

type Run = { job: string; record: { at: string; result: string; reason: string; failed: number } | null };
type Notice = { key: string; level: "urgent" | "warn"; text: string; href: string };
const JOB_LABEL: Record<string, string> = { "doc-tasks-alert": "書類の締切のお知らせ", "presurvey-alert": "事前アンケートのお知らせ", "notices-alert": "お知らせ・イベントの通知" };

export function AdminNoticesCard() {
  const [items, setItems] = useState<Notice[]>([]);
  useEffect(() => {
    let alive = true;
    const get = <T,>(u: string) =>
      fetch(u, { cache: "no-store", credentials: "same-origin" })
        .then((r) => (r.ok ? (r.json() as Promise<T>) : null))
        .catch(() => null);
    void Promise.all([
      get<{ runs?: Run[] }>("/api/admin/cron-status"),
      get<{ budget?: { monthlyBudgetYen: number; warnPercent: number }; meter?: { month: string; total?: { yen: number } }[] }>("/api/admin/ai-assistant"),
    ]).then(([cron, ai]) => {
      if (!alive) return;
      const out: Notice[] = [];
      for (const r of cron?.runs ?? []) {
        const rec = r.record;
        if (!rec) continue;
        const label = JOB_LABEL[r.job] ?? r.job;
        if (rec.result === "failed" || rec.failed > 0) out.push({ key: `c-${r.job}`, level: "urgent", text: `毎朝の自動処理「${label}」がうまくいきませんでした（${rec.reason || "詳しくは画面で"}）`, href: "/admin" });
        else if (rec.result === "mail_off") out.push({ key: `m-${r.job}`, level: "warn", text: `「${label}」のメール送信が止まっています`, href: "/admin" });
      }
      const yen = ai?.meter?.[0]?.total?.yen ?? 0;
      const b = ai?.budget;
      if (b && b.monthlyBudgetYen > 0) {
        const pct = Math.round((yen / b.monthlyBudgetYen) * 100);
        if (pct >= 100) out.push({ key: "ai", level: "urgent", text: `今月のAIの利用額が予算に達しました（約${Math.round(yen).toLocaleString()}円）`, href: "/admin/ai-hub" });
        else if (pct >= b.warnPercent) out.push({ key: "ai", level: "warn", text: `今月のAIの利用額が予算の${pct}%です（約${Math.round(yen).toLocaleString()}円）`, href: "/admin/ai-hub" });
      }
      setItems(out);
    });
    return () => {
      alive = false;
    };
  }, []);
  if (items.length === 0) return null;
  return (
    <section className="rounded-2xl border border-rose-200 bg-rose-50/60 p-4" aria-label="管理者への重要なお知らせ" data-admin-notices>
      <h2 className="text-sm font-bold text-rose-900">⚠️ 管理者への重要なお知らせ</h2>
      <ul className="mt-2 space-y-1.5">
        {items.map((n) => (
          <li key={n.key}>
            <Link href={n.href} className={`flex items-center gap-2 rounded-lg border bg-white px-3 py-2 text-sm ${n.level === "urgent" ? "border-rose-200 text-rose-900" : "border-amber-200 text-amber-900"} hover:bg-[#FAF8F4]`}>
              <span className="flex-1">{n.text}</span>
              <span className="shrink-0 text-xs underline">確かめる →</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
