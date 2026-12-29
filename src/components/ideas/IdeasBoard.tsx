"use client";

// 第133便: 💡 改善提案の一覧
// - 第140便:「みんなの提案」：原則すべて（名前つき）。院長・河村だけを選んだものは出ない
// - 「私の提案」：自分が出した提案と対応状況・返事
// - 「すべて」（院長・河村だけ）：対応状況・担当・優先度・期限・返事・共有を決める
import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { IdeaForm } from "@/components/ideas/IdeaButton";
import { FormActions } from "@/components/ui/form-actions";
import { IDEA_CATEGORIES, IDEA_PRIORITIES, IDEA_STATUSES, MEETING_DEADLINE_DAY, agendaScore, categoryLabel, kindLabel, meetingMonthOf, type IdeaCategory, type IdeaPriority, type IdeaStatus } from "@/lib/ideas";

type View = {
  id: string; title: string; body: string; screen: string; screenLabel: string; authorName: string; status: IdeaStatus; assignee: string; priority: IdeaPriority;
  due: string; reply: string; replyBy: string; shared: boolean; category: IdeaCategory; autoTagged: boolean; kind: string; meeting: string; meetingResult: string; aiAgenda?: boolean; aiReason?: string; visibility: "all" | "admins"; likeCount: number; liked: boolean; mine: boolean; createdAt: string;
};
type Tab = "shared" | "mine" | "all" | "meeting";
const input = "min-h-[44px] w-full rounded-lg border border-[#DDD6CB] bg-white px-3 text-sm";
const md = (iso: string) => (iso ? new Date(iso).toLocaleDateString("ja-JP", { month: "numeric", day: "numeric" }) : "");

function StatusChip({ s }: { s: IdeaStatus }) {
  const d = IDEA_STATUSES.find((x) => x.value === s)!;
  return <span className={`rounded-full px-2 py-0.5 text-[11px] ${d.cls}`}>{d.label}</span>;
}

export function IdeasBoard() {
  const [items, setItems] = useState<View[] | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [tab, setTab] = useState<Tab>("shared");
  const [statusFilter, setStatusFilter] = useState<"" | IdeaStatus>("");
  const [catFilter, setCatFilter] = useState<"" | IdeaCategory>("");
  const [writing, setWriting] = useState(false);
  const [editing, setEditing] = useState<string>("");

  const load = useCallback(async () => {
    const r = await fetch("/api/ideas", { cache: "no-store", credentials: "same-origin" }).catch(() => null);
    const j = r?.ok ? ((await r.json()) as { items: View[]; isAdmin: boolean }) : null;
    setItems(j?.items ?? []);
    setIsAdmin(!!j?.isAdmin);
  }, []);
  useEffect(() => {
    void Promise.resolve().then(load);
  }, [load]);

  const post = async (body: Record<string, unknown>) => {
    const r = await fetch("/api/ideas", { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "same-origin", body: JSON.stringify(body) });
    if (r.ok) await load();
    return r.ok;
  };

  // 第148便: いま集めている議題の月（20日までの声はその月・21日からは翌月）
  const [nowIso] = useState(() => new Date().toISOString());
  const meetingMonth = meetingMonthOf(nowIso);
  const list = useMemo(() => {
    const all = items ?? [];
    const base =
      tab === "shared" ? all.filter((i) => i.shared) : tab === "mine" ? all.filter((i) => i.mine) : tab === "meeting" ? all.filter((i) => i.meeting === meetingMonth) : all;
    return base.filter((i) => (!statusFilter || i.status === statusFilter) && (!catFilter || i.category === catFilter));
  }, [items, tab, statusFilter, catFilter, meetingMonth]);
  // 議題のおすすめ（院長・河村だけ）：まだ議題にしていない声を、優先度・いいね・種類・AIの目安（第151便）で並べる
  const suggestions = useMemo(
    () =>
      (items ?? [])
        .filter((i) => !i.meeting && i.visibility === "all")
        .map((i) => ({ i, sc: agendaScore({ priority: i.priority, likes: i.likeCount, kind: i.kind, status: i.status, aiAgenda: i.aiAgenda }) }))
        .filter((x) => x.sc >= 0)
        .sort((a, b) => b.sc - a.sc)
        .slice(0, 5),
    [items]
  );
  const counts = { shared: (items ?? []).filter((i) => i.shared).length, mine: (items ?? []).filter((i) => i.mine).length, all: (items ?? []).length, meeting: (items ?? []).filter((i) => i.meeting === meetingMonth).length };

  return (
    <div className="mx-auto max-w-4xl space-y-4 p-4 md:p-6">
      <div className="flex flex-wrap items-center gap-2">
        <div className="mr-auto">
          <h1 className="text-xl font-bold text-[#2F3A34]">💡 みんなの声</h1>
          <p className="mt-0.5 text-sm text-[#4F5A54]">どの画面からも 💡（スマホ・タブレットは右下、PCは左のメニューの下）で出せます。改善したい・やってみたい・ほしい・相談、なんでもどうぞ。名前と内容はスタッフ全員に見えます（分かち合い）。相談・機密は「院長・河村だけ」。毎月{MEETING_DEADLINE_DAY}日までの声は、その月の全体ミーティングの議題の候補です。</p>
        </div>
        <button type="button" onClick={() => setWriting(true)} className="inline-flex min-h-[44px] items-center rounded-lg bg-[#3F5442] px-4 text-sm font-semibold text-white">
          ＋ 声を出す
        </button>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <div role="tablist" aria-label="提案の切り替え" className="flex gap-1 rounded-xl border border-[#E3DED6] bg-[#F4F2EE] p-1">
          {(
            [
              ["shared", `🌟 みんなの声 ${counts.shared}`],
              ["mine", `🙋 わたしの声 ${counts.mine}`],
              ["meeting", `📅 ${Number(meetingMonth.slice(5))}月の議題 ${counts.meeting}`],
              ...(isAdmin ? ([["all", `📋 すべて ${counts.all}`]] as const) : []),
            ] as const
          ).map(([k, l]) => (
            <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k as Tab)} className={`min-h-[44px] rounded-lg px-3 text-sm ${tab === k ? "bg-white font-semibold text-[#2F3A34] shadow-sm" : "text-[#5F6B64]"}`}>
              {l}
            </button>
          ))}
        </div>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as "" | IdeaStatus)} aria-label="対応状況で絞り込む" className="min-h-[44px] rounded-lg border border-[#DDD6CB] bg-white px-2 text-sm">
          <option value="">すべての対応状況</option>
          {IDEA_STATUSES.map((s) => (
            <option key={s.value} value={s.value}>{s.label}</option>
          ))}
        </select>
        <select value={catFilter} onChange={(e) => setCatFilter(e.target.value as "" | IdeaCategory)} aria-label="ジャンルで絞り込む" className="min-h-[44px] rounded-lg border border-[#DDD6CB] bg-white px-2 text-sm">
          <option value="">すべてのジャンル</option>
          {IDEA_CATEGORIES.map((c) => (
            <option key={c.value} value={c.value}>{c.label}</option>
          ))}
        </select>
      </div>

      {tab === "meeting" && (
        <div className="rounded-xl border border-[#D6D0DE] bg-[#F7F5FA] p-3 text-sm">
          <p className="text-[#4B445C]">
            📅 {Number(meetingMonth.slice(5))}月の全体ミーティングの議題です（しめきり：{Number(meetingMonth.slice(5))}月{MEETING_DEADLINE_DAY}日）。内容によっては、早めに話し合います。
          </p>
          {isAdmin && suggestions.length > 0 && (
            <div className="mt-2">
              <p className="text-xs font-semibold text-[#4B445C]">🦉 議題のおすすめ（AIの目安・優先度・いいね・種類から選びました。決めるのは院長・河村です）</p>
              <ul className="mt-1 space-y-1">
                {suggestions.map(({ i }) => (
                  <li key={i.id} className="flex items-center gap-2 rounded-lg bg-white px-2 py-1.5">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate">{kindLabel(i.kind)} {i.title}</span>
                      {i.aiAgenda && i.aiReason && <span className="block truncate text-[11px] text-[#6B6480]">🤖 {i.aiReason}</span>}
                    </span>
                    <span className="shrink-0 text-[11px] text-[#8A938D]">👍{i.likeCount}</span>
                    <button type="button" onClick={() => void post({ action: "manage", id: i.id, status: i.status, assignee: i.assignee, priority: i.priority, due: i.due, reply: i.reply, category: i.category, meeting: meetingMonth, meetingResult: i.meetingResult })} className="min-h-[36px] shrink-0 rounded-lg border border-[#4B445C] px-2 text-xs text-[#4B445C]">
                      議題にする
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
      {items === null ? (
        <p className="text-sm text-[#5F6B64]">読み込み中…</p>
      ) : list.length === 0 ? (
        <p className="rounded-xl border border-[#E3DED6] bg-white p-4 text-sm text-[#5F6B64]">
          {tab === "shared" ? "まだ声はありません。" : tab === "mine" ? "まだ出していません。💡 から、いつでもどうぞ。" : tab === "meeting" ? "今月の議題はまだありません。" : "まだ声はありません。"}
        </p>
      ) : (
        <ul className="space-y-2">
          {list.map((i) => (
            <li key={i.id} className="rounded-xl border border-[#E3DED6] bg-white p-3">
              <div className="flex flex-wrap items-center gap-2">
                <StatusChip s={i.status} />
                <span className="rounded-full bg-[#FFF8DF] px-2 py-0.5 text-[11px] text-[#7A5B1E]">{kindLabel(i.kind)}</span>
                <span className="rounded-full bg-[#F4F2EE] px-2 py-0.5 text-[11px] text-[#4F5A54]" title={i.autoTagged ? "内容から自動で付けたジャンルです" : undefined}>{categoryLabel(i.category)}</span>
                {i.meeting && <span className="rounded-full bg-[#EAE6F2] px-2 py-0.5 text-[11px] text-[#4B445C]">📅 {Number(i.meeting.slice(5))}月の議題</span>}
                {i.visibility === "admins" && <span className="rounded-full bg-[#F1EEE8] px-2 py-0.5 text-[11px] text-[#5F6B64]">🔒 院長・河村だけ</span>}
                <span className="flex-1 font-semibold text-[#2F3A34]">{i.title}</span>
                <span className="text-xs text-[#5F6B64]">{i.authorName}・{md(i.createdAt)}</span>
              </div>
              {i.body && <p className="mt-1 whitespace-pre-wrap text-sm text-[#38443E]">{i.body}</p>}
              <p className="mt-1 text-xs text-[#8A938D]">
                {i.screenLabel && <>画面：{i.screen ? <Link href={i.screen} className="underline">{i.screenLabel}</Link> : i.screenLabel}</>}
                {i.assignee && <>・担当：{i.assignee}</>}
                {i.due && <>・期限：{md(`${i.due}T00:00:00+09:00`)}</>}
                {i.priority && <>・優先度：{IDEA_PRIORITIES.find((p) => p.value === i.priority)?.label}{i.autoTagged && "（自動）"}</>}
              </p>
              {i.meetingResult && (
                <p className="mt-2 rounded-lg bg-[#EAE6F2] px-3 py-2 text-sm text-[#2F3A34]">
                  <span className="text-xs text-[#4B445C]">📅 ミーティングで話し合った結果：</span>
                  <span className="whitespace-pre-wrap">{i.meetingResult}</span>
                </p>
              )}
              {i.reply && (
                <p className="mt-2 rounded-lg bg-[#EEF3EC] px-3 py-2 text-sm text-[#2F3A34]">
                  <span className="text-xs text-[#5F6B64]">{i.status === "done" ? "✅ 対応結果" : "返事"}（{i.replyBy}）：</span>
                  <span className="whitespace-pre-wrap">{i.reply}</span>
                </p>
              )}
              <div className="mt-2 flex flex-wrap gap-2">
                {i.shared && (
                  <button type="button" onClick={() => void post({ action: "like", id: i.id })} aria-pressed={i.liked} className={`min-h-[40px] rounded-lg border px-3 text-sm ${i.liked ? "border-[#E8D9A6] bg-[#FFF8DF]" : "border-[#DDD6CB] bg-white"}`}>
                    👍 いいね {i.likeCount}
                  </button>
                )}
                {i.mine && (
                  <button
                    type="button"
                    onClick={() => void post({ action: "visibility", id: i.id, visibility: i.visibility === "admins" ? "all" : "admins" })}
                    className="min-h-[40px] rounded-lg border border-[#DDD6CB] bg-white px-3 text-sm"
                  >
                    {i.visibility === "admins" ? "🌟 みんなに見せる" : "🔒 院長・河村だけにする"}
                  </button>
                )}
                {i.mine && i.status === "new" && (
                  <button
                    type="button"
                    onClick={() => {
                      if (window.confirm("この提案を取り下げます。よろしいですか？")) void post({ action: "withdraw", id: i.id });
                    }}
                    className="min-h-[40px] rounded-lg px-3 text-sm text-[#A9443C]"
                  >
                    取り下げる
                  </button>
                )}
                {isAdmin && (
                  <button type="button" onClick={() => setEditing(editing === i.id ? "" : i.id)} className="min-h-[40px] rounded-lg border border-[#3F5442] bg-white px-3 text-sm text-[#3F5442]">
                    {editing === i.id ? "閉じる" : "対応する"}
                  </button>
                )}
              </div>
              {isAdmin && editing === i.id && <ManagePanel i={i} onSave={async (b) => { if (await post({ action: "manage", id: i.id, ...b })) setEditing(""); }} onCancel={() => setEditing("")} />}
            </li>
          ))}
        </ul>
      )}
      {writing && <IdeaForm onClose={() => setWriting(false)} onSent={() => void load()} screen="/ideas" screenLabel="💡 みんなの声" />}
    </div>
  );
}

function ManagePanel({ i, onSave, onCancel }: { i: View; onSave: (b: Record<string, unknown>) => Promise<void>; onCancel: () => void }) {
  const [f, setF] = useState({ status: i.status, assignee: i.assignee, priority: i.priority, due: i.due, reply: i.reply, category: i.category, meeting: i.meeting, meetingResult: i.meetingResult });
  const [nowIso] = useState(() => new Date().toISOString());
  const month = meetingMonthOf(nowIso);
  const [saving, setSaving] = useState(false);
  return (
    <div className="mt-3 space-y-2 rounded-lg bg-[#FAF8F4] p-3 text-sm">
      <label className="block">
        <span className="text-xs text-[#5F6B64]">ジャンル{i.autoTagged && "（自動で付けたもの・変えられます）"}</span>
        <select className={input} value={f.category} onChange={(e) => setF({ ...f, category: e.target.value as IdeaCategory })}>
          {IDEA_CATEGORIES.map((c) => (
            <option key={c.value} value={c.value}>{c.label}</option>
          ))}
        </select>
      </label>
      <div className="grid gap-2 sm:grid-cols-4">
        <label className="block">
          <span className="text-xs text-[#5F6B64]">対応状況</span>
          <select className={input} value={f.status} onChange={(e) => setF({ ...f, status: e.target.value as IdeaStatus })}>
            {IDEA_STATUSES.map((s) => (
              <option key={s.value} value={s.value}>{s.label}</option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="text-xs text-[#5F6B64]">担当</span>
          <input className={input} value={f.assignee} onChange={(e) => setF({ ...f, assignee: e.target.value })} placeholder="例：河村" />
        </label>
        <label className="block">
          <span className="text-xs text-[#5F6B64]">優先度{i.autoTagged && "（自動の目安）"}</span>
          <select className={input} value={f.priority} onChange={(e) => setF({ ...f, priority: e.target.value as IdeaPriority })}>
            {IDEA_PRIORITIES.map((p) => (
              <option key={p.value} value={p.value}>{p.label}</option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="text-xs text-[#5F6B64]">期限</span>
          <input type="date" className={input} value={f.due} onChange={(e) => setF({ ...f, due: e.target.value })} />
        </label>
      </div>
      <textarea className={`${input} min-h-[72px] py-2`} placeholder="返事・お礼・対応結果（本人に通知され、みんなにも見えます）" value={f.reply} onChange={(e) => setF({ ...f, reply: e.target.value })} aria-label="返事" />
      <p className="text-xs text-[#5F6B64]">{i.visibility === "admins" ? "🔒 出した人が「院長・河村だけ」を選んだ提案です（ほかのスタッフには見えません）。" : "🌟 スタッフ全員が見られます。「実施済み」にして返事を書くと、対応結果としてみんなに共有されます。"}</p>
      <label className="flex min-h-[44px] items-center gap-2">
        <input type="checkbox" className="h-5 w-5" checked={!!f.meeting} onChange={(e) => setF({ ...f, meeting: e.target.checked ? f.meeting || month : "" })} />
        📅 {Number((f.meeting || month).slice(5))}月の全体ミーティングで話す
      </label>
      {f.meeting && (
        <textarea className={`${input} min-h-[64px] py-2`} placeholder="ミーティングで話し合った結果（みんなに共有され、出した人に通知されます）" value={f.meetingResult} onChange={(e) => setF({ ...f, meetingResult: e.target.value })} aria-label="話し合った結果" />
      )}
      <FormActions saving={saving} onCancel={onCancel} onSave={async () => { setSaving(true); await onSave(f); setSaving(false); }} />
    </div>
  );
}
