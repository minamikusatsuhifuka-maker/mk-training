"use client";

// 第131便→第135便: ホームの「🦉 AI秘書からの案内」（段階1：AIは使わない・無料・外部AIに何も送らない）
// スタッフ一人ひとりに、自分の「担当・役割」「今日の予定」「締切（自分の担当のタスク・7日以内）」「やること（今日まで・期限切れ）」を1行で。
// 押すと詳しく開く（名前の一覧）。院長・河村には「院長への相談の返事待ち」「改善提案の新着」も。
// 今日やることの中身・院内全体の予定と締切は、すぐ下のカードにあるので、ここは「自分の分」の要約に絞る
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AiSecretary } from "@/components/AiSecretary";
import { GREETING, phaseOf } from "@/lib/day-phase";
import { assigneesOf, loadTasks, type StaffTask } from "@/lib/staff-tasks";
import { formatPersonName } from "@/lib/staff-sheet";
import { getSupabaseBrowserClient } from "@/lib/supabase-browser";

type Duty = { title?: string; name?: string; members: { userId: string; kind: "main" | "sub" }[] };
type Ev = { title: string; start: string; end?: string; allDay?: boolean };

const ymdJst = (d: Date | string) => new Date(d).toLocaleDateString("sv-SE", { timeZone: "Asia/Tokyo" });
const daysLeft = (from: string, to: string) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86400000);

export function SecretaryNote() {
  const [duties, setDuties] = useState<string[] | null>(null);
  const [events, setEvents] = useState<Ev[]>([]);
  const [tasks, setTasks] = useState<StaffTask[]>([]);
  const [myName, setMyName] = useState("");
  const [admin, setAdmin] = useState<{ inbox: number; ideas: number } | null>(null);
  // 第136便: 自分の改善提案のうち、返事か対応状況の変化があったもの（受付のままでないもの）
  const [myIdeas, setMyIdeas] = useState<{ total: number; answered: number }>({ total: 0, answered: 0 });
  const [open, setOpen] = useState(false);
  // 第139便: AI秘書は、いったん院長・河村（管理者）の画面だけに出す
  const [isAdmin, setIsAdmin] = useState(false);
  // 第139便: これからの予定（明日〜7日後・院内＋院長のカレンダー）。読むだけ（登録・変更はしない）
  const [upcoming, setUpcoming] = useState<Ev[]>([]);
  // 第140便: よくある質問ボタン（AIは使わない・外部に送らない。ポータルとカレンダーの情報だけで答える）
  const [ask, setAsk] = useState("");
  const today = ymdJst(new Date());

  useEffect(() => {
    let alive = true;
    fetch("/api/role-board", { cache: "no-store", credentials: "same-origin" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { duties?: Duty[]; me?: string } | null) => {
        if (!alive) return;
        setDuties((j?.duties ?? []).filter((d) => d.members.some((m) => m.userId === j?.me)).map((d) => (d.title || d.name || "").trim()).filter(Boolean));
      })
      .catch(() => alive && setDuties([]));
    fetch(`/api/calendar?from=${today}&to=${today}&home=1`, { cache: "no-store", credentials: "same-origin" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { events?: Ev[] } | null) => {
        if (!alive) return;
        setEvents(
          (j?.events ?? []).filter((e) => {
            const s0 = e.start.slice(0, 10);
            const e0 = (e.end || e.start).slice(0, 10);
            return e.allDay ? s0 <= today && today < (e0 > s0 ? e0 : `${s0}~`) : s0 <= today && today <= e0;
          })
        );
      })
      .catch(() => {});
    loadTasks()
      .then((t) => alive && setTasks(t))
      .catch(() => {});
    getSupabaseBrowserClient()
      .auth.getUser()
      .then(({ data }) => {
        const meta = (data.user?.user_metadata ?? {}) as { display_name?: string };
        if (alive) setMyName(formatPersonName(meta.display_name ?? ""));
      })
      .catch(() => {});
    const ideasP = fetch("/api/ideas", { cache: "no-store", credentials: "same-origin" }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
    void ideasP.then((j: { items?: { mine: boolean; status: string; reply: string }[] } | null) => {
      if (!alive || !j?.items) return;
      const mine = j.items.filter((x) => x.mine);
      setMyIdeas({ total: mine.length, answered: mine.filter((x) => x.reply || x.status !== "new").length });
    });
    fetch("/api/admin/my-items", { cache: "no-store", credentials: "same-origin" })
      .then((r) => (r.ok ? r.json() : null))
      .then(async (j: { isAdmin?: boolean } | null) => {
        if (!j?.isAdmin) return;
        if (alive) setIsAdmin(true);
        const to = ymdJst(new Date(Date.now() + 7 * 86400000));
        fetch(`/api/calendar?from=${today}&to=${to}`, { cache: "no-store", credentials: "same-origin" })
          .then((r) => (r.ok ? r.json() : null))
          .then((c: { events?: Ev[]; directorEvents?: Ev[] } | null) => {
            if (!alive || !c) return;
            const seen = new Set<string>();
            const list = [...(c.events ?? []), ...(c.directorEvents ?? [])]
              .filter((e) => e.start.slice(0, 10) > today)
              .filter((e) => {
                const k = `${e.start}|${e.title}`;
                if (seen.has(k)) return false;
                seen.add(k);
                return true;
              })
              .sort((a, b) => a.start.localeCompare(b.start));
            setUpcoming(list);
          })
          .catch(() => {});
        const [ib, id] = await Promise.all([
          fetch("/api/admin/director-inbox", { cache: "no-store", credentials: "same-origin" }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
          ideasP,
        ]);
        if (!alive) return;
        setAdmin({
          inbox: ((ib?.items ?? []) as { status: string }[]).filter((x) => x.status === "open").length,
          ideas: ((id?.items ?? []) as { status: string }[]).filter((x) => x.status === "new").length,
        });
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [today]);

  // 自分の担当のタスク（未完了）。締切は7日以内、やることは今日まで・期限切れ
  const mine = useMemo(() => {
    if (!myName) return { due: [] as { title: string; left: number }[], now: [] as { title: string; left: number }[] };
    const first = myName.split(/\s+/)[0];
    const list = tasks
      .filter((t) => t.status !== "done" && t.due && assigneesOf(t).some((a) => formatPersonName(a) === myName || a.split(/\s+/)[0] === first))
      .map((t) => ({ title: t.title, left: daysLeft(today, ymdJst(t.due as string)) }))
      .sort((a, b) => a.left - b.left);
    return { due: list.filter((x) => x.left >= 0 && x.left <= 7), now: list.filter((x) => x.left <= 0) };
  }, [tasks, myName, today]);

  if (duties === null || !isAdmin) return null;
  const hour = Number(new Date().toLocaleString("en-US", { timeZone: "Asia/Tokyo", hour: "numeric", hour12: false }));
  const parts: string[] = [];
  if (duties.length) parts.push(`担当 ${duties.length}件`);
  parts.push(`今日の予定 ${events.length}件`);
  if (mine.due.length) parts.push(`あなたの締切 ${mine.due.length}件`);
  if (mine.now.length) parts.push(`今日まで・期限切れ ${mine.now.length}件`);
  if (myIdeas.answered) parts.push(`あなたの提案に返事・対応 ${myIdeas.answered}件`);
  if (admin?.inbox) parts.push(`相談の返事待ち ${admin.inbox}件`);
  if (admin?.ideas) parts.push(`改善提案の新着 ${admin.ideas}件`);
  const busy = mine.now.length > 0 || (admin?.inbox ?? 0) > 0;
  const tomorrow = ymdJst(new Date(Date.parse(`${today}T12:00:00+09:00`) + 86400000));
  const evText = (e: Ev) => `${e.allDay ? "終日" : e.start.slice(11, 16)} ${e.title}`;
  const answerOf = (q: string): string => {
    if (q === "今日の予定とやること") {
      const a = events.length ? `今日の予定は${events.length}件です。\n${events.map((e) => `・${evText(e)}`).join("\n")}` : "今日の予定はカレンダーにありません。";
      const b = mine.now.length ? `\n今日までのタスクが${mine.now.length}件あります。\n${mine.now.map((x) => `・${x.title}`).join("\n")}` : "\n今日までのタスクはありません。";
      return a + b;
    }
    if (q === "今週の締切") {
      return mine.due.length ? `7日以内の締切は${mine.due.length}件です。\n${mine.due.map((x) => `・${x.title}（${x.left === 0 ? "今日" : `あと${x.left}日`}）`).join("\n")}` : "7日以内の締切はありません。";
    }
    if (q === "明日の準備") {
      const tm = upcoming.filter((e) => e.start.slice(0, 10) === tomorrow);
      if (!tm.length) return "明日の予定はカレンダーにありません。";
      return `明日は${tm.length}件の予定があります。\n${tm.map((e) => `・${evText(e)}`).join("\n")}\n今日のうちに、①目的と話し合うこと ②資料・持ち物 ③参加する人への連絡 ④前回決めたことの進み具合 を確かめておきましょう。`;
    }
    if (q === "対応できていないこと") {
      const lines = [
        ...mine.now.filter((x) => x.left < 0).map((x) => `・期限切れのタスク：${x.title}`),
        ...(admin?.inbox ? [`・院長への相談の返事待ち：${admin.inbox}件`] : []),
        ...(admin?.ideas ? [`・改善提案の新着（受付のまま）：${admin.ideas}件`] : []),
      ];
      return lines.length ? `対応が必要なことです。\n${lines.join("\n")}` : "いま対応が遅れていることはありません。";
    }
    const w = [...(admin?.inbox ? [`・院長への相談：${admin.inbox}件（管理ダッシュボードで返事）`] : []), ...(admin?.ideas ? [`・改善提案の新着：${admin.ideas}件（💡 改善提案で対応）`] : [])];
    return w.length ? `返事待ちの案件です。\n${w.join("\n")}` : "返事待ちの案件はありません。";
  };

  return (
    <div className="mb-2 rounded-xl border border-[#E8E2D6] bg-[#FDFBF7]" data-secretary-note>
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} className="flex w-full items-center gap-2 px-2 py-1 text-left">
        <span className="shrink-0" aria-hidden>
          <AiSecretary size={30} mood={busy ? "notice" : "smile"} />
        </span>
        <span className="min-w-0 flex-1 text-[12.5px] leading-snug text-[#38443E]">
          <span className="mr-1 text-[11px] text-[#8A7F6E]">AI秘書より</span>
          {GREETING[phaseOf(hour)]}。{parts.join("・")}
        </span>
        <span className="shrink-0 text-xs text-[#789480]" aria-hidden>{open ? "▴" : "▾"}</span>
      </button>
      {open && (
        <div className="space-y-1.5 border-t border-[#EEE8DC] px-3 py-2 text-[12.5px] text-[#38443E]">
          <p>
            <b className="font-semibold">🧑‍💼 担当・役割：</b>
            {duties.length ? duties.join("・") : "まだありません"}
            <Link href="/my-roles" className="ml-1 whitespace-nowrap text-[#3F5442] underline">私の担当・役割 →</Link>
          </p>
          <p>
            <b className="font-semibold">📅 今日の予定：</b>
            {events.length ? events.slice(0, 4).map((e) => `${e.allDay ? "" : `${e.start.slice(11, 16)} `}${e.title}`).join("・") : "院内カレンダーにはありません"}
          </p>
          <p>
            <b className="font-semibold">📆 これからの予定（7日）：</b>
            {upcoming.length
              ? upcoming.slice(0, 5).map((e) => `${Number(e.start.slice(5, 7))}/${Number(e.start.slice(8, 10))}${e.allDay ? "" : ` ${e.start.slice(11, 16)}`} ${e.title}`).join("・")
              : "ありません"}
            <Link href="/calendar" className="ml-1 whitespace-nowrap text-[#3F5442] underline">院内カレンダー →</Link>
          </p>
          {(() => {
            const tm = upcoming.filter((e) => e.start.slice(0, 10) === tomorrow);
            return tm.length > 0 ? (
              <p>
                <b className="font-semibold">🧭 明日にそなえて：</b>
                {tm.slice(0, 3).map((e) => `「${e.title}」`).join("")}があります。資料・持ち物・参加する人への連絡を今日のうちに確かめておきましょう。
              </p>
            ) : null;
          })()}
          <p>
            <b className="font-semibold">⏰ あなたの締切（7日以内）：</b>
            {mine.due.length ? mine.due.slice(0, 4).map((x) => `${x.title}（${x.left === 0 ? "今日" : `あと${x.left}日`}）`).join("・") : "ありません"}
          </p>
          <p>
            <b className="font-semibold">❗ 今日まで・期限切れ：</b>
            {mine.now.length ? mine.now.slice(0, 4).map((x) => x.title).join("・") : "ありません"}
            {mine.now.length > 0 && <Link href="/tasks?mine=1" className="ml-1 whitespace-nowrap text-[#3F5442] underline">みんなのタスク →</Link>}
          </p>
          <p>
            <b className="font-semibold">💡 あなたの改善提案：</b>
            {myIdeas.total ? `${myIdeas.total}件（返事・対応あり ${myIdeas.answered}件）` : "まだありません"}
            <Link href="/ideas" className="ml-1 whitespace-nowrap text-[#3F5442] underline">改善提案 →</Link>
          </p>
          <p>
            <b className="font-semibold">✨ 聞きたいこと・相談：</b>
            <Link href="/assistant" className="text-[#3F5442] underline">AIアシスタント</Link>
            <span className="text-[#5F6B64]">（使えるかどうかは担当の設定によります）</span>
            <span className="mx-1 text-[#C9CFCB]">｜</span>
            <Link href="/guide" className="text-[#3F5442] underline">❓ 使い方</Link>
          </p>
          <div className="border-t border-[#EEE8DC] pt-2">
            <p className="mb-1 font-semibold">💬 聞いてみる</p>
            <div className="flex flex-wrap gap-1.5">
              {(["今日の予定とやること", "今週の締切", "明日の準備", "対応できていないこと", "返事待ち"] as const).map((q) => (
                <button
                  key={q}
                  type="button"
                  aria-pressed={ask === q}
                  onClick={() => setAsk(ask === q ? "" : q)}
                  className={`min-h-[34px] rounded-full border px-3 text-[12.5px] pointer-coarse:min-h-[44px] ${ask === q ? "border-[#3F5442] bg-[#E4ECE2] font-semibold" : "border-[#DDD6CB] bg-white"}`}
                >
                  {q}
                </button>
              ))}
            </div>
            {ask && (
              <p className="mt-2 whitespace-pre-line rounded-lg bg-white px-3 py-2 leading-relaxed" aria-live="polite" data-secretary-answer>
                {answerOf(ask)}
              </p>
            )}
          </div>
          {admin && (admin.inbox > 0 || admin.ideas > 0) && (
            <p>
              <b className="font-semibold">🔒 担当へ：</b>
              {admin.inbox > 0 && <Link href="/admin" className="mr-2 text-[#3F5442] underline">相談の返事待ち {admin.inbox}件</Link>}
              {admin.ideas > 0 && <Link href="/ideas" className="text-[#3F5442] underline">改善提案の新着 {admin.ideas}件</Link>}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
