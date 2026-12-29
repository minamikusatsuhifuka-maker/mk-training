"use client";

// 第150便: 🔄 改善のPDCA — ポータルとAI院長を、常にブラッシュアップする仕組み（院長・河村）
// SBCにならい「小さく始めて、数字で確かめ、よかったものを広げる」を、毎日・毎週・毎月のリズムにする
// - 毎日：A.I.R.通信で最新の情報を集める（リサーチし続ける）
// - 毎週：この画面で数字を見て、次にすることを決める（Check → Act）
// - 毎月：みんなの声を全体ミーティングで話し合う（20日しめ）
// 数字はポータルの中のもの（みんなの声・AIの利用）。AI院長の数字は、AI院長の管理画面のPDCAで
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AI_INCHO_URL } from "@/lib/external-links";
import { MEETING_DEADLINE_DAY, meetingMonthOf } from "@/lib/ideas";

type Idea = { status: string; meeting: string; createdAt: string; kind: string; visibility: string; priority?: string; aiAgenda?: boolean };
type MeterRow = { calls: number; errors: number; yen: number; helpful: number; minutesSaved: number };
type AiView = { meter: { month: string; total: MeterRow }[]; budget: { monthlyBudgetYen: number } };

const card = "rounded-2xl border border-[#E3DED6] bg-white p-4";
const yen = (n: number) => `${Math.round(n).toLocaleString("ja-JP")}円`;

export default function PdcaPage() {
  const [ideas, setIdeas] = useState<Idea[] | null>(null);
  const [ai, setAi] = useState<AiView | null>(null);
  const [nowIso] = useState(() => new Date().toISOString());
  useEffect(() => {
    fetch("/api/ideas", { cache: "no-store", credentials: "same-origin" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { items?: Idea[] } | null) => setIdeas(j?.items ?? []))
      .catch(() => setIdeas([]));
    fetch("/api/admin/ai-assistant", { cache: "no-store", credentials: "same-origin" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j: AiView | null) => setAi(j))
      .catch(() => {});
  }, []);

  const month = meetingMonthOf(nowIso);
  const ym = nowIso.slice(0, 7);
  const v = useMemo(() => {
    const all = ideas ?? [];
    const thisMonth = all.filter((i) => i.createdAt.slice(0, 7) === ym).length;
    const waiting = all.filter((i) => i.status === "new").length;
    const agenda = all.filter((i) => i.meeting === month).length;
    const done = all.filter((i) => i.status === "done").length;
    // 第151便: AIが「議題にするとよい」とした、優先度が高い声（早めに話し合う候補）
    const urgent = all.filter((i) => i.aiAgenda && i.priority === "high" && !i.meeting && i.status !== "done" && i.status !== "declined").length;
    return { total: all.length, thisMonth, waiting, agenda, done, urgent };
  }, [ideas, month, ym]);
  const daysToDeadline = (() => {
    const d = new Date(new Date(nowIso).toLocaleString("en-US", { timeZone: "Asia/Tokyo" }));
    const [y, m] = month.split("-").map(Number);
    const deadline = new Date(y, m - 1, MEETING_DEADLINE_DAY);
    return Math.max(0, Math.ceil((deadline.getTime() - d.getTime()) / 86400000));
  })();
  const cur = ai?.meter?.[0]?.total;
  const budget = ai?.budget?.monthlyBudgetYen ?? 0;

  // Act：次にすること（数字から決まりで出す。声のジャンル・議題の目安は第151便からAIが付ける）
  const acts: { text: string; href: string; label: string; ext?: boolean }[] = [];
  if (v.urgent > 0) acts.push({ text: `AIが「優先度が高く、みんなで話し合うとよい」とした声が ${v.urgent}件。20日を待たず、早めに話し合う候補です。`, href: "/ideas", label: "⚡ 早めに話し合う" });
  if (v.waiting > 0) acts.push({ text: `まだ「受付」のままの声が ${v.waiting}件。返事を書くと、出した人の励みになります。`, href: "/ideas", label: "💡 みんなの声" });
  if (v.agenda === 0) acts.push({ text: `${Number(month.slice(5))}月の全体ミーティングの議題がまだありません（しめきりまで あと${daysToDeadline}日）。おすすめから選べます。`, href: "/ideas", label: "📅 議題を選ぶ" });
  acts.push({ text: "AI院長でよく聞かれていること・答えられなかった質問を確かめ、知識を足します。", href: `${AI_INCHO_URL}admin?tab=pdca`, label: "🤖 AI院長のPDCA ↗", ext: true });
  if (cur && cur.errors > 0) acts.push({ text: `今月、AIの失敗が ${cur.errors}回ありました。設定を確かめましょう。`, href: "/admin/ai-hub", label: "✨ AIの管理" });
  acts.push({ text: "今日の新しい情報（医療・美容・経営）を読み、取り入れたいものを みんなの声 か タスク にします。", href: "/admin/air-news", label: "📰 A.I.R.通信" });

  return (
    <div className="mx-auto max-w-5xl space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-[#2F3A34]">🔄 改善のPDCA</h1>
        <p className="mt-1 text-sm text-[#5F6B64]">ポータルとAI院長を、いつも良くし続ける仕組みです。毎日 情報を集め、毎週 数字を見て、毎月 みんなで話し合います。</p>
      </div>

      {/* リズム（迷わないように、いつ何をするかを1行で） */}
      <div className="grid gap-2 md:grid-cols-3">
        {[
          ["📰 毎日", "A.I.R.通信で最新の情報を集める（毎朝8時に自動）", "/admin/air-news"],
          ["🔄 毎週", "この画面とAI院長のPDCAで数字を見て、次にすることを決める", ""],
          ["📅 毎月", `みんなの声を全体ミーティングで話し合う（${MEETING_DEADLINE_DAY}日しめ）`, "/ideas"],
        ].map(([t, d, href]) => (
          <div key={t} className={card}>
            <p className="font-semibold text-[#2F3A34]">{t}</p>
            <p className="mt-1 text-sm text-[#4F5A54]">{d}</p>
            {href && <Link href={href} className="mt-1 inline-block text-xs text-[#3F5442] underline">開く →</Link>}
          </div>
        ))}
      </div>

      {/* Check：数字 */}
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        <div className={card}>
          <p className="text-xs text-[#5F6B64]">💡 今月のみんなの声</p>
          <p className="text-2xl font-bold text-[#2F3A34]">{ideas === null ? "…" : v.thisMonth}<span className="ml-1 text-sm font-normal">件</span></p>
          <p className="text-xs text-[#5F6B64]">受付のまま {v.waiting}件／実施済み {v.done}件</p>
        </div>
        <div className={card}>
          <p className="text-xs text-[#5F6B64]">📅 {Number(month.slice(5))}月の議題</p>
          <p className="text-2xl font-bold text-[#2F3A34]">{ideas === null ? "…" : v.agenda}<span className="ml-1 text-sm font-normal">件</span></p>
          <p className="text-xs text-[#5F6B64]">しめきりまで あと{daysToDeadline}日</p>
        </div>
        <div className={card}>
          <p className="text-xs text-[#5F6B64]">✨ 今月のAIの利用（ポータル）</p>
          <p className="text-2xl font-bold text-[#2F3A34]">{cur ? cur.calls : "—"}<span className="ml-1 text-sm font-normal">回</span></p>
          <p className="text-xs text-[#5F6B64]">{cur ? `概算 ${yen(cur.yen)}${budget ? `／予算 ${yen(budget)}` : ""}` : "AIの管理で開始すると数えます"}</p>
        </div>
        <div className={card}>
          <p className="text-xs text-[#5F6B64]">⏱ AIで減った時間（ポータル）</p>
          <p className="text-2xl font-bold text-[#2F3A34]">{cur ? cur.minutesSaved : "—"}<span className="ml-1 text-sm font-normal">分</span></p>
          <p className="text-xs text-[#5F6B64]">役に立った {cur?.helpful ?? 0}回（スタッフが押した数）</p>
        </div>
      </div>

      {/* Act：次にすること */}
      <section className={card}>
        <h2 className="font-semibold text-[#2F3A34]">🛠 次にすること（自動の提案）</h2>
        <ul className="mt-2 space-y-2">
          {acts.map((a, i) => (
            <li key={i} className="flex flex-wrap items-center gap-2 rounded-xl bg-[#F4F2EE] px-3 py-2 text-sm">
              <span className="min-w-0 flex-1 text-[#38443E]">{a.text}</span>
              {a.ext ? (
                <a href={a.href} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-[40px] items-center rounded-lg border border-[#3F5442] bg-white px-3 text-xs font-semibold text-[#3F5442]">{a.label}</a>
              ) : (
                <Link href={a.href} className="inline-flex min-h-[40px] items-center rounded-lg border border-[#3F5442] bg-white px-3 text-xs font-semibold text-[#3F5442]">{a.label}</Link>
              )}
            </li>
          ))}
        </ul>
      </section>

      {/* リサーチし続ける */}
      <section className={card}>
        <h2 className="font-semibold text-[#2F3A34]">🔬 リサーチし続ける</h2>
        <div className="mt-2 flex flex-wrap gap-2">
          <Link href="/admin/air-news" className="inline-flex min-h-[44px] items-center rounded-xl border border-[#E3DED6] px-3 text-sm hover:bg-[#FAF8F4]">📰 A.I.R.通信（毎朝の新着・情報源の管理）</Link>
          <Link href="/admin/deep-research" className="inline-flex min-h-[44px] items-center rounded-xl border border-[#E3DED6] px-3 text-sm hover:bg-[#FAF8F4]">🔬 ディープリサーチ（テーマを深く調べる）</Link>
          <a href={`${AI_INCHO_URL}admin?tab=pdca`} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-[44px] items-center rounded-xl border border-[#E3DED6] px-3 text-sm hover:bg-[#FAF8F4]">🤖 AI院長のPDCA（よく聞かれること・時間帯）↗</a>
        </div>
      </section>
    </div>
  );
}
