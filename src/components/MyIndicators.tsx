"use client";

// 第34便: わたしの画面（ポートフォリオの上）— わたしの締切・目標に向けた指標・続けて記録した日数
// 数字は本人を励ますためだけ（評価・ランキングには使わない）。中身は本人だけ（private_store）。
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import type { Goal, LearningRecord } from "@/lib/staff-growth";
import { loadTasks, assigneesOf, type StaffTask } from "@/lib/staff-tasks";
import { resolveTaskActor } from "@/lib/task-actor";
import { jstTodayYmd } from "@/lib/library";
import {
  loadActivityDays,
  loadWeekChecks,
  markActivityToday,
  saveWeekChecks,
  streakOf,
  weekMonday,
  weeksOfMonth,
} from "@/lib/my-indicators";

function daysLeft(today: string, due: string): number {
  return Math.round((new Date(`${due}T00:00:00+09:00`).getTime() - new Date(`${today}T00:00:00+09:00`).getTime()) / 86400000);
}

export function MyIndicators({
  goals,
  records,
  extraDeadlines,
  onOpenGoals,
}: {
  goals: Goal[];
  records: LearningRecord[];
  /** ふりかえり・サーベイの修正など（ページ側で分かっているもの） */
  extraDeadlines: { title: string; due?: string; href?: string; onClick?: () => void }[];
  onOpenGoals: () => void;
}) {
  const today = jstTodayYmd();
  const ym = today.slice(0, 7);
  const thisWeek = weekMonday(today);
  const weeks = useMemo(() => weeksOfMonth(ym), [ym]);
  const [checks, setChecks] = useState<string[]>([]);
  const [days, setDays] = useState<string[]>([]);
  const [tasks, setTasks] = useState<StaffTask[]>([]);
  const [me, setMe] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let alive = true;
    loadWeekChecks(ym).then((w) => alive && setChecks(w)).catch(() => {});
    loadActivityDays().then((d) => alive && setDays(d)).catch(() => {});
    loadTasks().then((t) => alive && setTasks(t)).catch(() => {});
    resolveTaskActor().then((n) => alive && n && n !== "匿名" && setMe(n)).catch(() => {});
    const onAct = () => loadActivityDays().then((d) => alive && setDays(d)).catch(() => {});
    window.addEventListener("mk-activity", onAct);
    return () => {
      alive = false;
      window.removeEventListener("mk-activity", onAct);
    };
  }, [ym]);

  const monthly = goals
    .filter((g) => g.level === "monthly")
    .sort((a, b) => (b.updatedAt || b.createdAt || "").localeCompare(a.updatedAt || a.createdAt || ""))[0];
  const doneWeeks = checks.filter((w) => weeks.includes(w)).length;
  const checkedThisWeek = checks.includes(thisWeek);
  const yearLearn = records.filter((r) => (r.dates?.[0] || r.createdAt || "").startsWith(today.slice(0, 4))).length;
  const streak = streakOf(days, today);

  const myDeadlines = useMemo(() => {
    const list: { title: string; left: number | null; href?: string; onClick?: () => void }[] = [];
    for (const t of tasks) {
      if (!me || t.status === "done" || !t.due || !assigneesOf(t).includes(me)) continue;
      const due = new Date(t.due).toLocaleDateString("sv-SE", { timeZone: "Asia/Tokyo" });
      list.push({ title: `タスク：${t.title}`, left: daysLeft(today, due), href: "/tasks?mine=1" });
    }
    for (const x of extraDeadlines) list.push({ title: x.title, left: x.due ? daysLeft(today, x.due) : null, href: x.href, onClick: x.onClick });
    return list.sort((a, b) => (a.left ?? 999) - (b.left ?? 999)).slice(0, 5);
  }, [tasks, me, extraDeadlines, today]);

  const toggleWeek = async () => {
    if (saving) return;
    setSaving(true);
    const next = checkedThisWeek ? checks.filter((w) => w !== thisWeek) : [...checks, thisWeek];
    setChecks(next);
    try {
      await saveWeekChecks(ym, next);
      if (!checkedThisWeek) await markActivityToday();
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="grid gap-2 sm:grid-cols-2" data-my-indicators>
      <div className="rounded-xl border border-[var(--sheet-border,#e5e7eb)] bg-white p-3">
        <p className="text-sm font-semibold text-[var(--sheet-text,#111827)]">わたしの締切</p>
        {myDeadlines.length === 0 ? (
          <p className="mt-1 text-xs text-gray-500">今、締切のあることはありません</p>
        ) : (
          <ul className="mt-1 space-y-1">
            {myDeadlines.map((d, i) => {
              const right =
                d.left === null ? "" : d.left < 0 ? "期限切れ" : d.left === 0 ? "今日まで" : `あと${d.left}日`;
              const tone = d.left !== null && d.left <= 0 ? "text-rose-700" : d.left !== null && d.left <= 2 ? "text-amber-700" : "text-gray-600";
              const inner = (
                <>
                  <span className="min-w-0 truncate text-sm text-gray-800">{d.title}</span>
                  {right && <span className={`shrink-0 text-xs font-medium ${tone}`}>{right}</span>}
                </>
              );
              return (
                <li key={i}>
                  {d.onClick ? (
                    <button type="button" onClick={d.onClick} className="flex w-full justify-between gap-2 text-left hover:underline">
                      {inner}
                    </button>
                  ) : (
                    <Link href={d.href ?? "#"} className="flex justify-between gap-2 hover:underline">
                      {inner}
                    </Link>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="rounded-xl border border-[var(--sheet-border,#e5e7eb)] bg-white p-3 space-y-2">
        <p className="text-sm font-semibold text-[var(--sheet-text,#111827)]">目標に向けた指標</p>
        {monthly ? (
          <div>
            <div className="flex justify-between gap-2 text-xs text-gray-700">
              <span className="min-w-0 truncate">今月：{monthly.title}</span>
              <span className="shrink-0">
                {doneWeeks}/{weeks.length}週
              </span>
            </div>
            <div className="mt-1 h-2.5 rounded-full bg-gray-100" aria-hidden="true">
              <div
                className="h-2.5 rounded-full bg-[var(--sheet-btn,#0d9488)] transition-all"
                style={{ width: `${weeks.length ? Math.round((doneWeeks / weeks.length) * 100) : 0}%` }}
              />
            </div>
            <button
              type="button"
              onClick={toggleWeek}
              disabled={saving}
              aria-pressed={checkedThisWeek}
              className={`mt-2 min-h-[40px] w-full rounded-full text-sm font-medium ${
                checkedThisWeek
                  ? "border border-[var(--sheet-btn,#0d9488)] bg-[var(--sheet-band,#f0fdfa)] text-[var(--sheet-text,#134e4a)]"
                  : "bg-[var(--sheet-btn,#0d9488)] text-white hover:bg-[var(--sheet-btn-hover,#0f766e)]"
              }`}
            >
              {checkedThisWeek ? "✓ 今週やった（押すと取り消し）" : "今週やった ✓"}
            </button>
          </div>
        ) : (
          <button type="button" onClick={onOpenGoals} className="text-xs text-[var(--sheet-text,#0f766e)] underline underline-offset-2">
            今月の目標を決めると、ここで「今週やった ✓」を数えられます →
          </button>
        )}
        <div className="flex justify-between text-xs text-gray-700">
          <span>学び（今年）</span>
          <b>{yearLearn}件</b>
        </div>
        <div className="flex justify-between text-xs text-gray-700">
          <span>続けて記録した日</span>
          <b>{streak}日{streak >= 3 ? "　いい調子！" : ""}</b>
        </div>
        <p className="text-[10px] text-gray-400">数字は自分の励みのため。評価には使いません。</p>
      </div>
    </section>
  );
}
