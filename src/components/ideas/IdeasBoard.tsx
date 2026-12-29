"use client";

// 第133便: 💡 改善提案の一覧
// - 第140便:「みんなの提案」：原則すべて（名前つき）。院長・河村だけを選んだものは出ない
// - 「私の提案」：自分が出した提案と対応状況・返事
// - 「すべて」（院長・河村だけ）：対応状況・担当・優先度・期限・返事・共有を決める
import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { IdeaForm } from "@/components/ideas/IdeaButton";
import { FormActions } from "@/components/ui/form-actions";
import { IDEA_CATEGORIES, IDEA_PRIORITIES, IDEA_STATUSES, categoryLabel, type IdeaCategory, type IdeaPriority, type IdeaStatus } from "@/lib/ideas";

type View = {
  id: string; title: string; body: string; screen: string; screenLabel: string; authorName: string; status: IdeaStatus; assignee: string; priority: IdeaPriority;
  due: string; reply: string; replyBy: string; shared: boolean; category: IdeaCategory; autoTagged: boolean; visibility: "all" | "admins"; likeCount: number; liked: boolean; mine: boolean; createdAt: string;
};
type Tab = "shared" | "mine" | "all";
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

  const list = useMemo(() => {
    const all = items ?? [];
    const base = tab === "shared" ? all.filter((i) => i.shared) : tab === "mine" ? all.filter((i) => i.mine) : all;
    return base.filter((i) => (!statusFilter || i.status === statusFilter) && (!catFilter || i.category === catFilter));
  }, [items, tab, statusFilter, catFilter]);
  const counts = { shared: (items ?? []).filter((i) => i.shared).length, mine: (items ?? []).filter((i) => i.mine).length, all: (items ?? []).length };

  return (
    <div className="mx-auto max-w-4xl space-y-4 p-4 md:p-6">
      <div className="flex flex-wrap items-center gap-2">
        <div className="mr-auto">
          <h1 className="text-xl font-bold text-[#2F3A34]">💡 改善提案</h1>
          <p className="mt-0.5 text-sm text-[#4F5A54]">気づき・アイデアを気軽にどうぞ。どの画面からも 💡（スマホ・タブレットは右下、PCは左のメニューの下）で出せます。名前と内容はスタッフ全員に見えます（分かち合い）。個人的な相談・機密は「院長・河村だけ」を選べます。</p>
        </div>
        <button type="button" onClick={() => setWriting(true)} className="inline-flex min-h-[44px] items-center rounded-lg bg-[#3F5442] px-4 text-sm font-semibold text-white">
          ＋ 提案する
        </button>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <div role="tablist" aria-label="提案の切り替え" className="flex gap-1 rounded-xl border border-[#E3DED6] bg-[#F4F2EE] p-1">
          {(
            [
              ["shared", `🌟 みんなの提案 ${counts.shared}`],
              ["mine", `🙋 私の提案 ${counts.mine}`],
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

      {items === null ? (
        <p className="text-sm text-[#5F6B64]">読み込み中…</p>
      ) : list.length === 0 ? (
        <p className="rounded-xl border border-[#E3DED6] bg-white p-4 text-sm text-[#5F6B64]">
          {tab === "shared" ? "まだ提案はありません。" : tab === "mine" ? "まだ提案していません。右下の 💡 から、いつでもどうぞ。" : "まだ提案はありません。"}
        </p>
      ) : (
        <ul className="space-y-2">
          {list.map((i) => (
            <li key={i.id} className="rounded-xl border border-[#E3DED6] bg-white p-3">
              <div className="flex flex-wrap items-center gap-2">
                <StatusChip s={i.status} />
                <span className="rounded-full bg-[#F4F2EE] px-2 py-0.5 text-[11px] text-[#4F5A54]" title={i.autoTagged ? "内容から自動で付けたジャンルです" : undefined}>{categoryLabel(i.category)}</span>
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
      {writing && <IdeaForm onClose={() => setWriting(false)} onSent={() => void load()} screen="/ideas" screenLabel="💡 改善提案" />}
    </div>
  );
}

function ManagePanel({ i, onSave, onCancel }: { i: View; onSave: (b: Record<string, unknown>) => Promise<void>; onCancel: () => void }) {
  const [f, setF] = useState({ status: i.status, assignee: i.assignee, priority: i.priority, due: i.due, reply: i.reply, category: i.category });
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
      <FormActions saving={saving} onCancel={onCancel} onSave={async () => { setSaving(true); await onSave(f); setSaving(false); }} />
    </div>
  );
}
