"use client";

// 第33便③ → 第91便: 管理画面のいちばん上「今日の管理」
// 一人ずつ縦に並べていたものを、内容ごとに「振り返りへの返信 5件」のようにまとめる。
// 件数を押すと対象者が開き、そのまま各画面へ。済んだものは元のデータから消えるので、ここからも自動で消える。
// 並び順：緊急（期限切れ・今日の面談）→ 返信・承認待ち → 締切が近い → 今週の予定 → 進み具合。
// 中身（面談の記録・ふりかえりの文）は出さない。数と名前と行き先だけ。
import { useEffect, useState } from "react";
import Link from "next/link";
import { jstTodayYmd } from "@/lib/library";
import { assigneesOf, bucketOf, loadTasks } from "@/lib/staff-tasks";
import { normalizePersonName } from "@/lib/staff-sheet";

type Member = {
  name: string;
  userId?: string;
  next?: { date: string; time: string; answered: boolean } | null;
  yearReview?: { core: number; coreTotal: number; comment: boolean };
  survey?: { state: string; policy: string };
  employment?: string;
  registry?: { workTarget?: boolean };
};

type Row = { name: string; note?: string; href: string };
type Group = {
  key: string;
  level: "urgent" | "wait" | "soon" | "week" | "info";
  icon: string;
  label: string;
  rows: Row[];
  /** まとめて開く画面 */
  href: string;
  /** 件数でなく文で出すもの（進み具合） */
  summary?: string;
};

const LEVEL = {
  urgent: { tag: "緊急", cls: "bg-rose-50 text-rose-700 border-rose-200", bar: "border-l-rose-400" },
  wait: { tag: "返信・承認待ち", cls: "bg-amber-50 text-amber-800 border-amber-200", bar: "border-l-amber-400" },
  soon: { tag: "締切が近い", cls: "bg-orange-50 text-orange-800 border-orange-200", bar: "border-l-orange-300" },
  week: { tag: "今週の予定", cls: "bg-[#E4ECE2] text-[#3F5442] border-[#C9D6C6]", bar: "border-l-[#789480]" },
  info: { tag: "進み具合", cls: "bg-[#F1EEE8] text-[#5F6B64] border-[#E3DED6]", bar: "border-l-[#CFC7BA]" },
} as const;
const ORDER = ["urgent", "wait", "soon", "week", "info"] as const;

function addDays(ymd: string, n: number): string {
  const d = new Date(`${ymd}T00:00:00+09:00`);
  d.setDate(d.getDate() + n);
  return d.toLocaleDateString("sv-SE", { timeZone: "Asia/Tokyo" });
}
const md = (ymd: string) => `${Number(ymd.slice(5, 7))}/${Number(ymd.slice(8, 10))}`;

export function AdminTodayCard() {
  const [groups, setGroups] = useState<Group[] | null>(null);
  const [open, setOpen] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    const today = jstTodayYmd();
    const tomorrow = addDays(today, 1);
    const weekEnd = addDays(today, 7);
    Promise.all([
      fetch("/api/growth/roster", { cache: "no-store", credentials: "same-origin" })
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null) as Promise<{ members?: Member[] } | null>,
      fetch("/api/staff-file/hr-events?pending=1", { cache: "no-store", credentials: "same-origin" })
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null) as Promise<{ pendingByUser?: Record<string, number> } | null>,
      loadTasks().catch(() => []),
      // 第119便: 講座の承認待ち（管理者だけ読める。ほかの人は404で空）
      fetch("/api/growth/learning/approval", { cache: "no-store", credentials: "same-origin" })
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null) as Promise<{
          items?: { id: string; userName: string; courseName: string; approval: { status: string } }[];
          quals?: { id: string; userName: string; name: string; approval: { status: string } }[];
          expiring?: { id: string; userName: string; name: string; expiresOn: string; expired: boolean }[];
          leaves?: { id: string; userName: string; when: string; kindLabel: string; status: string }[];
        } | null>,
    ]).then(([roster, hr, tasks, appr]) => {
      if (!alive) return;
      const members = (roster?.members ?? []).filter((m) => m.employment !== "left");
      // 第161便: 産休・育休・休職中の人は、面談・振り返り・サーベイ・タスクの「対応すること」から外す（人事手続きの書類は残す）
      const isOff = (m: Member) => m.employment === "maternity" || m.employment === "leave" || m.registry?.workTarget === false;
      const awayNames = new Set(members.filter(isOff).map((m) => normalizePersonName(m.name)));
      const working = members.filter((m) => !isOff(m));
      // 第94便: その人のページ（スタッフ管理の中）の「ポートフォリオ › 面談」を直接開く
      const sheet = (m: Member) => (m.userId ? `/admin/staff-members/${encodeURIComponent(m.userId)}?view=one_on_one` : "/admin/staff-members");
      const nameOf = new Map(members.filter((m) => m.userId).map((m) => [m.userId!, m.name]));
      const now = new Date();
      const out: Group[] = [];
      const push = (g: Group) => {
        if (g.rows.length > 0 || g.summary) out.push(g);
      };

      const openTasks = tasks.filter((t) => t.status !== "done" && !(assigneesOf(t).length > 0 && assigneesOf(t).every((a) => awayNames.has(normalizePersonName(a)))));
      const taskRow = (t: (typeof tasks)[number]): Row => ({
        name: t.title,
        note: [assigneesOf(t).join("・"), t.due ? md(t.due.slice(0, 10)) : ""].filter(Boolean).join("／"),
        href: "/tasks",
      });
      push({ key: "overdue", level: "urgent", icon: "⏰", label: "期限を過ぎたタスク", href: "/tasks", rows: openTasks.filter((t) => bucketOf(t, now) === "overdue").map(taskRow) });
      push({
        key: "mtg-today",
        level: "urgent",
        icon: "🗣️",
        label: "今日の面談",
        href: "/admin/staff-members",
        rows: working
          .filter((m) => m.next?.date === today)
          .map((m) => ({ name: `${m.name}さん`, note: `${m.next!.time}・事前アンケート${m.next!.answered ? "回答済み" : "まだ"}`, href: sheet(m) })),
      });
      push({
        key: "reply",
        level: "wait",
        icon: "💬",
        label: "振り返りへの返信",
        href: "/admin/staff-members",
        rows: working
          .filter((m) => m.yearReview && m.yearReview.core >= m.yearReview.coreTotal && !m.yearReview.comment)
          .map((m) => ({ name: `${m.name}さん`, note: "書けています・ひとこと待ち", href: sheet(m) })),
      });
      push({
        key: "survey",
        level: "wait",
        icon: "📝",
        label: "サーベイの修正待ち",
        href: "/admin/staff-members",
        rows: working.filter((m) => m.survey?.state === "partial").map((m) => ({ name: `${m.name}さん`, note: "本人の画面に知らせが出ています", href: sheet(m) })),
      });
      push({
        key: "leave-approval",
        level: "wait",
        icon: "📝",
        label: "休暇の申請の承認待ち",
        href: "/admin/learning-approvals",
        rows: (appr?.leaves ?? [])
          .filter((l) => l.status === "pending")
          .map((l) => ({ name: `${l.userName}さん`, note: `${l.when}・${l.kindLabel}`, href: "/admin/learning-approvals" })),
      });
      push({
        key: "course-approval",
        level: "wait",
        icon: "🎓",
        label: "講座の承認待ち",
        href: "/admin/learning-approvals",
        rows: (appr?.items ?? [])
          .filter((i) => i.approval.status === "pending")
          .map((i) => ({ name: `${i.userName}さん`, note: i.courseName, href: "/admin/learning-approvals" })),
      });
      push({
        key: "qual-approval",
        level: "wait",
        icon: "🪪",
        label: "資格・免許・賞状の承認待ち",
        href: "/admin/learning-approvals",
        rows: (appr?.quals ?? [])
          .filter((q) => q.approval.status === "pending")
          .map((q) => ({ name: `${q.userName}さん`, note: q.name, href: "/admin/learning-approvals" })),
      });
      push({
        key: "qual-expiry",
        level: "soon",
        icon: "⏳",
        label: "資格の有効期限が近い",
        href: "/admin/learning-approvals",
        rows: (appr?.expiring ?? []).map((e) => ({ name: `${e.userName}さん`, note: `${e.name}・${md(e.expiresOn)}${e.expired ? "（過ぎています）" : ""}`, href: "/admin/learning-approvals" })),
      });
      push({
        key: "hr",
        level: "wait",
        icon: "📄",
        label: "人事手続きの書類 未提出",
        href: "/admin/staff-members",
        rows: Object.entries(hr?.pendingByUser ?? {})
          .filter(([, n]) => n > 0)
          .map(([uid, n]) => ({ name: nameOf.get(uid) ? `${nameOf.get(uid)}さん` : "スタッフ", note: `${n}件`, href: "/admin/staff-members" })),
      });
      push({
        key: "due-soon",
        level: "soon",
        icon: "📌",
        label: "今日・明日が締切のタスク",
        href: "/tasks",
        rows: openTasks.filter((t) => ["today", "tomorrow"].includes(bucketOf(t, now))).map(taskRow),
      });
      push({
        key: "mtg-week",
        level: "week",
        icon: "📅",
        label: "今週の面談",
        href: "/admin/staff-members",
        rows: members
          .filter((m) => m.next && m.next.date >= tomorrow && m.next.date <= weekEnd)
          .sort((a, b) => (a.next!.date + a.next!.time).localeCompare(b.next!.date + b.next!.time))
          .map((m) => ({ name: `${m.name}さん`, note: `${md(m.next!.date)} ${m.next!.time}`, href: sheet(m) })),
      });
      const withReview = members.filter((m) => m.yearReview);
      if (withReview.length > 0) {
        const done = withReview.filter((m) => m.yearReview!.core >= m.yearReview!.coreTotal).length;
        push({
          key: "progress",
          level: "info",
          icon: "🌱",
          label: "今年のふりかえり",
          href: "/admin/staff-members",
          summary: `${done}/${withReview.length}人`,
          rows: withReview
            .filter((m) => m.yearReview!.core < m.yearReview!.coreTotal)
            .map((m) => ({ name: `${m.name}さん`, note: `${m.yearReview!.core}/${m.yearReview!.coreTotal}`, href: sheet(m) })),
        });
      }
      out.sort((a, b) => ORDER.indexOf(a.level) - ORDER.indexOf(b.level));
      setGroups(out);
    });
    return () => {
      alive = false;
    };
  }, []);

  const actionable = (groups ?? []).filter((g) => g.level !== "info").reduce((a, g) => a + g.rows.length, 0);
  return (
    <section className="rounded-2xl border border-[#E3DED6] bg-white p-4" data-admin-today aria-label="今日の管理">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-lg font-bold text-[#2F3A34]">今日の管理</h2>
        {groups && <p className="text-xs text-[#5F6B64]">{actionable > 0 ? `対応すること ${actionable}件` : "対応待ちはありません"}</p>}
        {/* 第150便: いつも良くし続ける入口（毎週ここから） */}
        <Link href="/admin/pdca" className="ml-auto inline-flex min-h-[40px] items-center rounded-full border border-[#3F5442] bg-[#EEF3EC] px-3 text-sm font-semibold text-[#3F5442]">🔄 改善のPDCA</Link>
      </div>
      {groups === null ? (
        <p className="mt-2 text-sm text-[#5F6B64]">読み込み中…</p>
      ) : groups.length === 0 ? (
        <p className="mt-2 text-sm text-[#38443E]">今日やることはありません。おつかれさまです。</p>
      ) : (
        <ul className="mt-3 space-y-2">
          {groups.map((g) => {
            const lv = LEVEL[g.level];
            const isOpen = open === g.key;
            return (
              <li key={g.key} className={`rounded-lg border border-[#EEEAE3] border-l-4 ${lv.bar} bg-white`} data-admin-today-group={g.key}>
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpen(isOpen ? null : g.key)}
                  className="flex w-full items-center gap-3 px-3 py-2.5 text-left hover:bg-[#FAF8F4]"
                >
                  <span className="text-lg" aria-hidden>
                    {g.icon}
                  </span>
                  <span className="min-w-0 flex-1 text-sm font-medium text-[#2F3A34]">{g.label}</span>
                  <span className={`hidden sm:inline rounded-full border px-2 py-0.5 text-[11px] ${lv.cls}`}>{lv.tag}</span>
                  <span className="shrink-0 text-sm font-bold text-[#2F3A34]">{g.summary ?? `${g.rows.length}件`}</span>
                  <span className="shrink-0 text-xs text-[#8A938D]" aria-hidden>
                    {isOpen ? "▴" : "▾"}
                  </span>
                </button>
                {isOpen && (
                  <div className="border-t border-[#EEEAE3] px-3 py-2">
                    {g.rows.length === 0 ? (
                      <p className="py-1 text-xs text-[#5F6B64]">全員済んでいます。</p>
                    ) : (
                      <ul className="divide-y divide-[#F1EEE8]">
                        {g.rows.slice(0, 30).map((r, i) => (
                          <li key={`${r.name}-${i}`}>
                            <Link href={r.href} className="flex items-center gap-2 py-2 text-sm hover:bg-[#FAF8F4]">
                              <span className="min-w-0 flex-1 truncate text-[#2F3A34]">{r.name}</span>
                              {r.note && <span className="shrink-0 text-xs text-[#5F6B64]">{r.note}</span>}
                              <span className="shrink-0 text-xs text-[#56705A]">開く →</span>
                            </Link>
                          </li>
                        ))}
                      </ul>
                    )}
                    <Link href={g.href} className="mt-1 inline-block text-xs text-[#56705A] underline underline-offset-2">
                      まとめて見る
                    </Link>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
