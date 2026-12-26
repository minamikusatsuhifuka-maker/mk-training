"use client";

// 第33便③: 管理画面のいちばん上「今日やること（院長の秘書）」
// スタッフ管理・人事手続き・タスクの情報から、院長が今日やることだけを短く並べる。
// 中身（面談の記録・ふりかえりの文）は出さない。数と名前と行き先だけ。
import { useEffect, useState } from "react";
import Link from "next/link";
import { jstTodayYmd } from "@/lib/library";
import { loadTasks, taskCounts } from "@/lib/staff-tasks";

type Member = {
  name: string;
  userId?: string;
  next?: { date: string; time: string; answered: boolean } | null;
  yearReview?: { core: number; coreTotal: number; comment: boolean };
  survey?: { state: string; policy: string };
  employment?: string;
};

type Item = { key: string; tone: "now" | "todo" | "info"; title: string; detail?: string; href: string; action: string };

function addDays(ymd: string, n: number): string {
  const d = new Date(`${ymd}T00:00:00+09:00`);
  d.setDate(d.getDate() + n);
  return d.toLocaleDateString("sv-SE", { timeZone: "Asia/Tokyo" });
}

export function AdminTodayCard() {
  const [items, setItems] = useState<Item[] | null>(null);

  useEffect(() => {
    let alive = true;
    const today = jstTodayYmd();
    const tomorrow = addDays(today, 1);
    Promise.all([
      fetch("/api/growth/roster", { cache: "no-store", credentials: "same-origin" })
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null) as Promise<{ members?: Member[]; isAdmin?: boolean } | null>,
      fetch("/api/staff-file/hr-events?pending=1", { cache: "no-store", credentials: "same-origin" })
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null) as Promise<{ pendingByUser?: Record<string, number> } | null>,
      loadTasks().catch(() => []),
    ]).then(([roster, hr, tasks]) => {
      if (!alive) return;
      const out: Item[] = [];
      const members = (roster?.members ?? []).filter((m) => m.employment !== "left");
      const sheet = (m: Member) => (m.userId ? `/staff-growth/${encodeURIComponent(m.userId)}` : "/admin/staff-members");

      // 1. 今日・明日の面談
      for (const m of members) {
        if (!m.next) continue;
        if (m.next.date === today || m.next.date === tomorrow) {
          out.push({
            key: `mtg-${m.name}`,
            tone: m.next.date === today ? "now" : "todo",
            title: `${m.next.date === today ? "今日" : "明日"} ${m.next.time} ${m.name}さんと面談`,
            detail: m.next.answered ? "事前アンケートは回答済み" : "事前アンケートはまだ",
            href: sheet(m),
            action: "ポートフォリオを開く",
          });
        }
      }
      // 2. ふりかえりが書けた人に「ひとこと」を返す
      const needComment = members.filter((m) => m.yearReview && m.yearReview.core >= m.yearReview.coreTotal && !m.yearReview.comment);
      for (const m of needComment.slice(0, 5)) {
        out.push({
          key: `cm-${m.name}`,
          tone: "todo",
          title: `${m.name}さんのふりかえりに、ひとことを返す`,
          detail: "書けています。面談タブで読めます",
          href: sheet(m),
          action: "読む",
        });
      }
      if (needComment.length > 5) {
        out.push({ key: "cm-more", tone: "todo", title: `ほかに${needComment.length - 5}人、ひとこと待ち`, href: "/admin/staff-members", action: "一覧へ" });
      }
      // 3. ふりかえりの進み具合
      const withReview = members.filter((m) => m.yearReview);
      if (withReview.length > 0) {
        const done = withReview.filter((m) => m.yearReview!.core >= m.yearReview!.coreTotal).length;
        out.push({
          key: "rv",
          tone: "info",
          title: `今年のふりかえり：${done}/${withReview.length}人 書けています`,
          detail: done < withReview.length ? "まだの人も、面談から始めて大丈夫です" : undefined,
          href: "/admin/staff-members",
          action: "スタッフ管理",
        });
      }
      // 4. サーベイの修正待ち
      const fix = members.filter((m) => m.survey?.state === "partial").length;
      if (fix > 0) {
        out.push({ key: "sv", tone: "info", title: `サーベイの修正待ち：${fix}人`, detail: "本人の画面には、直し終わるまで知らせが出ています", href: "/admin/staff-members", action: "確かめる" });
      }
      // 5. 人事手続きの未提出
      const pending = Object.values(hr?.pendingByUser ?? {}).reduce((a, b) => a + b, 0);
      if (pending > 0) {
        out.push({ key: "hr", tone: "todo", title: `人事手続きの書類 未提出：${pending}件`, href: "/admin/staff-members", action: "確かめる" });
      }
      // 6. タスク
      const c = taskCounts(tasks, new Date());
      if (c.overdue > 0 || c.today > 0) {
        out.push({
          key: "tk",
          tone: c.overdue > 0 ? "now" : "todo",
          title: `みんなのタスク：期限切れ ${c.overdue}件・今日まで ${c.today}件`,
          href: "/tasks",
          action: "開く",
        });
      }
      setItems(out);
    });
    return () => {
      alive = false;
    };
  }, []);

  const tone = { now: "border-l-rose-400", todo: "border-l-amber-400", info: "border-l-slate-300" } as const;
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4" data-admin-today aria-label="今日やること">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-lg font-bold text-slate-800">今日やること</h2>
        <p className="text-xs text-slate-500">面談・ふりかえり・手続き・タスクから、今日の分だけ</p>
      </div>
      {items === null ? (
        <p className="mt-2 text-sm text-slate-500">読み込み中…</p>
      ) : items.length === 0 ? (
        <p className="mt-2 text-sm text-slate-700">今日やることはありません。おつかれさまです。</p>
      ) : (
        <ul className="mt-2 space-y-2">
          {items.map((it) => (
            <li key={it.key}>
              <Link
                href={it.href}
                className={`flex items-center gap-3 rounded-lg border border-slate-100 border-l-4 ${tone[it.tone]} bg-white px-3 py-2.5 hover:bg-slate-50`}
              >
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-slate-800">{it.title}</p>
                  {it.detail && <p className="text-xs text-slate-500">{it.detail}</p>}
                </div>
                <span className="shrink-0 text-xs text-teal-700 underline underline-offset-2">{it.action} →</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
