"use client";

// 第153便: 🗓️ 休診日の段取り（📅 予定／🙋 立ち会い・出勤／📇 関係先）
// - スタッフ全員：予定と関係先を見る・立ち会いの希望を出す
// - 担当（管理者・任された人）：予定を登録・直す・消す、希望を見て決める（決まった人にホームの通知）
import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { AddButton, FormActions } from "@/components/ui/form-actions";
import { KYUSHIN_KINDS, dateLabel, kindLabel, looksClosed, type KyushinEvent, type KyushinKind, type KyushinPlan, type PublicContact } from "@/lib/kyushin";

type Tab = "plan" | "attend" | "contacts";
type Person = { userId: string; name: string };
type Data = { plan: KyushinPlan; contacts: PublicContact[]; canManage: boolean; canEditBook?: boolean; me?: Person; staff?: Person[] };

const input = "min-h-[44px] w-full rounded-lg border border-[#DDD6CB] bg-white px-3 text-sm";
const todayYmd = () => new Date(Date.now() + 9 * 3600_000).toISOString().slice(0, 10);

function when(e: KyushinEvent) {
  return `${dateLabel(e.date)}${e.start ? ` ${e.start}${e.end ? `〜${e.end}` : ""}` : ""}`;
}

function ContactLine({ c, compact = false }: { c: PublicContact; compact?: boolean }) {
  return (
    <div className="min-w-0 text-sm">
      <p className="font-semibold text-[#2F3A34]">
        {c.org || c.name}
        {c.org && c.name && <span className="ml-1 font-normal text-[#4F5A54]">{c.name}{c.dept ? `（${c.dept}）` : ""}</span>}
      </p>
      {!compact && c.whatFor && <p className="text-xs text-[#5F6B64]">{c.whatFor}</p>}
      <p className="mt-0.5 flex flex-wrap gap-x-3 gap-y-1 text-xs">
        {c.tel && <a href={`tel:${c.tel}`} className="text-[#2F5D8A] underline">☎ {c.tel}</a>}
        {c.mobile && <a href={`tel:${c.mobile}`} className="text-[#2F5D8A] underline">📱 {c.mobile}</a>}
        {c.email && <a href={`mailto:${c.email}`} className="text-[#2F5D8A] underline">✉ {c.email}</a>}
        {c.staffInCharge && <span className="text-[#4F5A54]">院内の担当：{c.staffInCharge}</span>}
      </p>
      {!compact && c.howToContact && <p className="text-xs text-[#5F6B64]">連絡のしかた：{c.howToContact}</p>}
    </div>
  );
}

function EventForm({ init, contacts, onClose, onSaved }: { init: Partial<KyushinEvent>; contacts: PublicContact[]; onClose: () => void; onSaved: (d: Data) => void }) {
  const [e, setE] = useState<Partial<KyushinEvent>>({ date: todayYmd(), start: "", end: "", kind: "visit", title: "", contactId: "", need: 1, note: "", ...init });
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");
  const set = (p: Partial<KyushinEvent>) => setE((x) => ({ ...x, ...p }));
  const post = async (body: unknown) => {
    setSaving(true);
    setMsg("");
    const r = await fetch("/api/kyushin", { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "same-origin", body: JSON.stringify(body) }).catch(() => null);
    const j = (await r?.json().catch(() => null)) as (Data & { error?: string }) | null;
    setSaving(false);
    if (!r?.ok || !j?.plan) return setMsg(j?.error ?? "保存できませんでした");
    onSaved(j);
    onClose();
  };
  if (typeof document === "undefined") return null;
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label="休診日の予定" className="fixed inset-0 z-[120] flex items-end justify-center bg-black/30 sm:items-center sm:p-4" onClick={onClose}>
      <div className="max-h-[92vh] w-full max-w-lg space-y-3 overflow-y-auto rounded-t-2xl bg-[#FAF8F4] p-4 sm:rounded-2xl" onClick={(x) => x.stopPropagation()}>
        <h2 className="text-lg font-bold text-[#2F3A34]">{init.id ? "予定を直す" : "＋ 休診日の予定"}</h2>
        <div className="grid grid-cols-3 gap-2">
          <label className="col-span-3 text-xs text-[#4F5A54] sm:col-span-1">
            日付
            <input type="date" className={input} value={e.date} onChange={(x) => set({ date: x.target.value })} />
          </label>
          <label className="text-xs text-[#4F5A54]">
            はじまり
            <input type="time" className={input} value={e.start} onChange={(x) => set({ start: x.target.value })} />
          </label>
          <label className="text-xs text-[#4F5A54]">
            おわり
            <input type="time" className={input} value={e.end} onChange={(x) => set({ end: x.target.value })} />
          </label>
        </div>
        {e.date && !looksClosed(e.date) && <p className="text-xs text-[#8A6A2F]">この日は日曜・年末年始ではありません。休診日か、院内カレンダーで確かめてください。</p>}
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {KYUSHIN_KINDS.map((k) => (
            <button key={k.id} type="button" onClick={() => set({ kind: k.id as KyushinKind })} className={`min-h-[44px] rounded-lg border px-2 text-left text-sm ${e.kind === k.id ? "border-[#3F5442] bg-[#EEF3EC] font-semibold" : "border-[#DDD6CB] bg-white"}`}>
              {k.label}
            </button>
          ))}
        </div>
        <input className={input} placeholder="なにをするか（例：エアコンの点検）" value={e.title} onChange={(x) => set({ title: x.target.value })} />
        <label className="block text-xs text-[#4F5A54]">
          関係先（名簿から選ぶと、連絡先と院内の担当が出ます）
          <select className={input} value={e.contactId} onChange={(x) => set({ contactId: x.target.value })}>
            <option value="">— 選ばない —</option>
            {contacts.map((c) => (
              <option key={c.id} value={c.id}>
                {c.org || c.name}
                {c.org && c.name ? ` ${c.name}` : ""}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-xs text-[#4F5A54]">
          立ち会い・出勤が要る人数
          <select className={input} value={e.need} onChange={(x) => set({ need: Number(x.target.value) })}>
            {[0, 1, 2, 3, 4, 5, 6].map((n) => (
              <option key={n} value={n}>
                {n === 0 ? "要らない" : `${n}人`}
              </option>
            ))}
          </select>
        </label>
        <textarea className={`${input} min-h-[80px] py-2`} placeholder="持ち物・鍵・注意すること など" value={e.note} onChange={(x) => set({ note: x.target.value })} />
        <FormActions
          saving={saving}
          onCancel={onClose}
          onSave={() => post({ action: "save", event: e })}
          onDelete={init.id ? () => confirm("この予定を消しますか？（希望・決まった人も消えます）") && post({ action: "delete", id: init.id }) : undefined}
          message={msg ? <span className="text-xs text-[#A9443C]">{msg}</span> : undefined}
        />
      </div>
    </div>,
    document.body,
  );
}

export function KyushinBoard() {
  const [d, setD] = useState<Data | null>(null);
  const [err, setErr] = useState("");
  const [tab, setTab] = useState<Tab>("plan");
  const [editing, setEditing] = useState<Partial<KyushinEvent> | null>(null);
  const [showPast, setShowPast] = useState(false);
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState("");

  useEffect(() => {
    let alive = true;
    fetch("/api/kyushin", { cache: "no-store", credentials: "same-origin" })
      .then(async (r) => ({ ok: r.ok, j: (await r.json().catch(() => null)) as (Data & { error?: string }) | null }))
      .then(({ ok, j }) => {
        if (!alive) return;
        if (!ok || !j?.plan) setErr(j?.error ?? "読み込めませんでした");
        else setD(j);
      })
      .catch(() => alive && setErr("読み込めませんでした"));
    return () => {
      alive = false;
    };
  }, []);

  const post = async (key: string, body: unknown) => {
    setBusy(key);
    const r = await fetch("/api/kyushin", { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "same-origin", body: JSON.stringify(body) }).catch(() => null);
    const j = (await r?.json().catch(() => null)) as (Data & { error?: string }) | null;
    setBusy("");
    if (!r?.ok || !j?.plan) return setErr(j?.error ?? "保存できませんでした");
    setErr("");
    setD((x) => (x ? { ...x, ...j, me: x.me, staff: x.staff, canEditBook: x.canEditBook } : x));
  };

  const today = todayYmd();
  const events = useMemo(() => (d?.plan.events ?? []).filter((e) => (showPast ? e.date < today : e.date >= today)), [d, showPast, today]);
  const byId = useMemo(() => new Map((d?.contacts ?? []).map((c) => [c.id, c])), [d]);
  const needing = (d?.plan.events ?? []).filter((e) => e.date >= today && e.need > 0);
  const contacts = useMemo(() => {
    const t = q.trim();
    const list = d?.contacts ?? [];
    return t ? list.filter((c) => [c.org, c.name, c.whatFor, c.category, c.staffInCharge].join(" ").includes(t)) : list;
  }, [d, q]);
  const me = d?.me?.userId ?? "";
  const myAssigned = (d?.plan.events ?? []).filter((e) => e.date >= today && e.assigned.some((a) => a.userId === me));

  if (!d) return <div className="p-6 text-sm text-[#5F6B64]">{err || "読み込み中…"}</div>;

  return (
    <div className="mx-auto max-w-4xl space-y-4 p-4 md:p-6">
      <div className="flex flex-wrap items-center gap-2">
        <div className="mr-auto">
          <h1 className="text-xl font-bold text-[#2F3A34]">🗓️ 休診日の段取り</h1>
          <p className="mt-0.5 text-sm text-[#4F5A54]">休診日の来院・工事・点検・納品と、だれが立ち会うか。関係先の連絡先と院内の担当もここで見られます。</p>
        </div>
        {d.canManage && <AddButton onClick={() => setEditing({})}>予定を入れる</AddButton>}
      </div>

      {myAssigned.length > 0 && (
        <div className="rounded-xl border border-[#CCD8CA] bg-[#EEF3EC] px-4 py-3 text-sm text-[#2F3A34]">
          🙋 あなたの立ち会い：{myAssigned.map((e) => `${when(e)}「${e.title}」`).join("、")}
        </div>
      )}
      {err && <p className="rounded-lg bg-[#FBEDEC] px-3 py-2 text-sm text-[#A9443C]">{err}</p>}

      <div role="tablist" aria-label="休診日の段取りの切り替え" className="flex w-fit max-w-full gap-1 overflow-x-auto rounded-xl border border-[#E3DED6] bg-[#F4F2EE] p-1">
        {(
          [
            ["plan", "📅 予定"],
            ["attend", `🙋 立ち会い・出勤${needing.length ? ` ${needing.length}` : ""}`],
            ["contacts", `📇 関係先 ${d.contacts.length}`],
          ] as const
        ).map(([k, l]) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={`min-h-[44px] shrink-0 whitespace-nowrap rounded-lg px-2.5 text-sm sm:px-3 ${tab === k ? "bg-white font-semibold text-[#2F3A34] shadow-sm" : "text-[#5F6B64]"}`}>
            {l}
          </button>
        ))}
      </div>

      {tab === "plan" && (
        <section className="space-y-2">
          <label className="flex items-center gap-2 text-sm text-[#4F5A54]">
            <input type="checkbox" checked={showPast} onChange={(e) => setShowPast(e.target.checked)} className="h-5 w-5" />
            終わった予定を見る
          </label>
          {events.length === 0 && <p className="rounded-xl border border-dashed border-[#DDD6CB] px-4 py-6 text-center text-sm text-[#5F6B64]">{showPast ? "終わった予定はありません" : d.canManage ? "これからの予定はありません。右上の「＋ 予定を入れる」から入れられます。" : "これからの予定はありません。"}</p>}
          {events.map((e) => {
            const c = byId.get(e.contactId);
            return (
              <article key={e.id} className="rounded-xl border border-[#E3DED6] bg-white p-3">
                <div className="flex flex-wrap items-start gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="text-xs text-[#5F6B64]">
                      {when(e)} ・ {kindLabel(e.kind)}
                      {looksClosed(e.date) && <span className="ml-1 rounded-full bg-[#F1EEE8] px-2 py-0.5">休診日</span>}
                    </p>
                    <p className="font-semibold text-[#2F3A34]">{e.title}</p>
                  </div>
                  {d.canManage && (
                    <button type="button" onClick={() => setEditing(e)} className="min-h-[44px] rounded-lg border border-[#DDD6CB] bg-white px-3 text-sm">
                      直す
                    </button>
                  )}
                </div>
                {c && (
                  <div className="mt-2 rounded-lg bg-[#F7F5F1] px-3 py-2">
                    <ContactLine c={c} compact />
                  </div>
                )}
                {e.note && <p className="mt-2 whitespace-pre-wrap text-sm text-[#4F5A54]">{e.note}</p>}
                <p className="mt-2 text-xs text-[#4F5A54]">
                  {e.need === 0 ? "立ち会い：要らない" : `立ち会い ${e.need}人：${e.assigned.length ? e.assigned.map((a) => a.name).join("・") : "まだ決まっていません"}`}
                </p>
              </article>
            );
          })}
        </section>
      )}

      {tab === "attend" && (
        <section className="space-y-2">
          <p className="text-sm text-[#4F5A54]">出られる日に「🙋 希望を出す」を押してください。担当が決めると、ホームの通知でお知らせします。</p>
          {needing.length === 0 && <p className="rounded-xl border border-dashed border-[#DDD6CB] px-4 py-6 text-center text-sm text-[#5F6B64]">立ち会い・出勤が要る予定はいまありません。</p>}
          {needing.map((e) => {
            const wished = e.wishes.some((w) => w.userId === me);
            const assignedIds = new Set(e.assigned.map((a) => a.userId));
            const candidates: Person[] = [...e.wishes.map((w) => ({ userId: w.userId, name: w.name })), ...(d.staff ?? []).filter((s) => !e.wishes.some((w) => w.userId === s.userId))];
            return (
              <article key={e.id} className="rounded-xl border border-[#E3DED6] bg-white p-3">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="text-xs text-[#5F6B64]">{when(e)} ・ {kindLabel(e.kind)}</p>
                    <p className="font-semibold text-[#2F3A34]">{e.title}</p>
                    <p className="text-xs text-[#4F5A54]">
                      要る人数 {e.need}人 ・ 希望 {e.wishes.length}人 ・ 決定 {e.assigned.length}人
                    </p>
                  </div>
                  <button type="button" disabled={busy === e.id} onClick={() => post(e.id, { action: wished ? "unwish" : "wish", id: e.id })} className={`min-h-[44px] rounded-lg px-4 text-sm font-semibold ${wished ? "border border-[#DDD6CB] bg-white text-[#38443E]" : "bg-[#3F5442] text-white"}`}>
                    {wished ? "希望を取り下げる" : "🙋 希望を出す"}
                  </button>
                </div>
                {e.wishes.length > 0 && <p className="mt-2 text-xs text-[#4F5A54]">希望：{e.wishes.map((w) => w.name).join("・")}</p>}
                {e.assigned.length > 0 && <p className="mt-1 text-sm text-[#2F3A34]">✅ 決まった人：{e.assigned.map((a) => a.name).join("・")}</p>}
                {d.canManage && (
                  <details className="mt-2 rounded-lg bg-[#F7F5F1] px-3 py-2">
                    <summary className="min-h-[36px] cursor-pointer text-sm font-semibold text-[#3F5442]">担当：だれにするか決める</summary>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {candidates.map((p) => {
                        const on = assignedIds.has(p.userId);
                        const wish = e.wishes.some((w) => w.userId === p.userId);
                        return (
                          <button
                            key={p.userId}
                            type="button"
                            disabled={busy === e.id}
                            onClick={() => post(e.id, { action: "assign", id: e.id, userIds: on ? e.assigned.map((a) => a.userId).filter((x) => x !== p.userId) : [...e.assigned.map((a) => a.userId), p.userId] })}
                            className={`min-h-[44px] rounded-full border px-3 text-sm ${on ? "border-[#3F5442] bg-[#3F5442] text-white" : wish ? "border-[#9DB59A] bg-white" : "border-[#DDD6CB] bg-white text-[#5F6B64]"}`}
                          >
                            {on ? "✓ " : wish ? "🙋 " : ""}
                            {p.name}
                          </button>
                        );
                      })}
                    </div>
                    <p className="mt-2 text-xs text-[#5F6B64]">押すと決定（もう一度押すと外す）。新しく決まった人に、ホームの通知が届きます。🙋＝希望を出した人</p>
                  </details>
                )}
              </article>
            );
          })}
        </section>
      )}

      {tab === "contacts" && (
        <section className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <input className={`${input} max-w-xs`} placeholder="会社・名前・用件・院内の担当で探す" value={q} onChange={(e) => setQ(e.target.value)} />
            {d.canEditBook && (
              <Link href="/gifts" className="ml-auto inline-flex min-h-[44px] items-center rounded-lg border border-[#DDD6CB] bg-white px-3 text-sm">
                📇 名簿を直す（担当）
              </Link>
            )}
          </div>
          <p className="text-xs text-[#5F6B64]">連絡先と院内の担当は、スタッフ全員が見られます。住所・年賀状・お歳暮・メモは担当だけの名簿にあります。</p>
          {contacts.length === 0 && <p className="rounded-xl border border-dashed border-[#DDD6CB] px-4 py-6 text-center text-sm text-[#5F6B64]">{d.contacts.length ? "見つかりません" : "名簿にまだ登録がありません。"}</p>}
          <ul className="grid gap-2 sm:grid-cols-2">
            {contacts.map((c) => (
              <li key={c.id} className="rounded-xl border border-[#E3DED6] bg-white p-3">
                {c.category && <p className="mb-0.5 text-[11px] text-[#6B6480]">{c.category}</p>}
                <ContactLine c={c} />
              </li>
            ))}
          </ul>
        </section>
      )}

      {editing && <EventForm init={editing} contacts={d.contacts} onClose={() => setEditing(null)} onSaved={(j) => setD((x) => (x ? { ...x, ...j, me: x.me, staff: x.staff, canEditBook: x.canEditBook } : x))} />}
    </div>
  );
}
