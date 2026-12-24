"use client";

// 第37便: 🎁 ごあいさつ・贈り物名簿（院長と任された人だけ）
// タブ：📇 名簿（名刺の内容も） / 📮 毎年の記録（年×種類で、送った・届いた・品物・金額） / ❓ 使い方
import { useCallback, useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  GIFT_CATEGORIES,
  GIFT_KINDS,
  HONORIFICS,
  SEED_CONTACTS,
  addressee,
  emptySends,
  giftKindLabel,
  isGoods,
  lastYear,
  newId,
  rowsToAdd,
  type GiftBook,
  type GiftContact,
  type GiftKind,
  type GiftRecord,
} from "@/lib/gifts";

type Tab = "contacts" | "records" | "help";

function thisYearFor(kind: GiftKind): number {
  // 年賀状は「来年の正月」の分を年末に用意するので、10月以降は次の年をはじめに出す
  const now = new Date();
  const y = Number(now.toLocaleDateString("sv-SE", { timeZone: "Asia/Tokyo" }).slice(0, 4));
  const m = Number(now.toLocaleDateString("sv-SE", { timeZone: "Asia/Tokyo" }).slice(5, 7));
  return kind === "nenga" && m >= 10 ? y + 1 : y;
}

function blankContact(): GiftContact {
  return {
    id: newId("gc"),
    category: "取引先",
    org: "",
    name: "",
    honorific: "様",
    dept: "",
    zip: "",
    address: "",
    tel: "",
    mobile: "",
    email: "",
    kana: "",
    cardDate: "",
    memo: "",
    sends: emptySends(),
    archived: false,
  };
}

export default function GiftsPage() {
  const [book, setBook] = useState<GiftBook | null>(null);
  const [tab, setTab] = useState<Tab>("contacts");
  const [msg, setMsg] = useState("");
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState<GiftContact | null>(null);
  const [q, setQ] = useState("");
  const [kind, setKind] = useState<GiftKind>("nenga");
  const [year, setYear] = useState(() => thisYearFor("nenga"));

  const load = useCallback(async () => {
    const r = await fetch("/api/admin/gifts", { cache: "no-store", credentials: "same-origin" });
    const j = (await r.json().catch(() => null)) as { book?: GiftBook; error?: string } | null;
    if (!r.ok || !j?.book) {
      setMsg(j?.error || "読み込めませんでした");
      return;
    }
    setBook(j.book);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const save = useCallback(
    async (next: GiftBook, done: string) => {
      if (!book) return false;
      setSaving(true);
      setMsg("");
      try {
        const r = await fetch("/api/admin/gifts", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          credentials: "same-origin",
          body: JSON.stringify({ book: next, base: book.updatedAt }),
        });
        const j = (await r.json().catch(() => null)) as { book?: GiftBook; error?: string } | null;
        if (r.status === 409 && j?.book) {
          setBook(j.book);
          setMsg(j.error || "ほかの人が先に直しました。もう一度入れてください");
          return false;
        }
        if (!r.ok || !j?.book) throw new Error(j?.error || "保存できませんでした");
        setBook(j.book);
        setMsg(done);
        return true;
      } catch (e) {
        setMsg(e instanceof Error ? e.message : "保存できませんでした");
        return false;
      } finally {
        setSaving(false);
      }
    },
    [book]
  );

  const contactById = useMemo(() => new Map((book?.contacts ?? []).map((c) => [c.id, c])), [book]);

  if (!book) {
    return <div className="p-4 text-sm text-gray-600">{msg || "読み込み中…"}</div>;
  }

  const shown = book.contacts.filter((c) => {
    if (!q.trim()) return true;
    const s = `${c.org} ${c.name} ${c.kana} ${c.category} ${c.address} ${c.memo}`;
    return s.includes(q.trim());
  });

  const records = book.records
    .filter((r) => r.year === year && r.kind === kind)
    .sort((a, b) => (contactById.get(a.contactId)?.org ?? "").localeCompare(contactById.get(b.contactId)?.org ?? "", "ja"));
  const toAdd = rowsToAdd(book, year, kind);
  const sentCount = records.filter((r) => r.sent).length;
  const recvCount = records.filter((r) => r.received).length;
  const total = records.reduce((s, r) => s + (r.sent && r.amount ? r.amount : 0), 0);

  const setRecord = (id: string, patch: Partial<GiftRecord>) => {
    const next = { ...book, records: book.records.map((r) => (r.id === id ? { ...r, ...patch } : r)) };
    setBook(next);
    return next;
  };

  return (
    <div className="mx-auto max-w-5xl space-y-4">
      <div>
        <h1 className="text-xl font-bold text-slate-800">🎁 ごあいさつ・贈り物名簿</h1>
        <p className="mt-1 text-sm text-slate-600">
          年賀状・暑中見舞い・お歳暮・お中元の送り先と、毎年の記録。見られるのは院長と、この名簿を任された人だけです。
        </p>
      </div>

      <div className="flex flex-wrap gap-2" role="tablist">
        {(
          [
            ["contacts", `📇 名簿（${book.contacts.filter((c) => !c.archived).length}件）`],
            ["records", "📮 毎年の記録"],
            ["help", "❓ 使い方"],
          ] as [Tab, string][]
        ).map(([k, label]) => (
          <button
            key={k}
            type="button"
            role="tab"
            aria-selected={tab === k}
            onClick={() => setTab(k)}
            className={`min-h-[40px] rounded-full px-4 text-sm ${tab === k ? "bg-teal-700 text-white" : "border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"}`}
          >
            {label}
          </button>
        ))}
      </div>

      {msg && <p className="rounded-md bg-slate-100 px-3 py-2 text-sm text-slate-700">{msg}</p>}

      {tab === "contacts" && (
        <section className="space-y-3">
          {book.contacts.length === 0 && (
            <div className="rounded-xl border border-teal-200 bg-teal-50 p-4 text-sm">
              <p>まだ名簿がありません。12月24日に作った表の11件を取り込めます。</p>
              <Button
                className="mt-2"
                disabled={saving}
                onClick={() =>
                  save({ ...book, contacts: SEED_CONTACTS.map((c) => ({ ...c, id: newId("gc") })) }, "表の11件を取り込みました")
                }
              >
                表の11件を取り込む
              </Button>
            </div>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="名前・会社・住所でさがす" className="max-w-xs" />
            <Button variant="outline" onClick={() => setEditing(blankContact())}>
              ＋ 1件たす
            </Button>
          </div>

          {editing && (
            <ContactForm
              value={editing}
              saving={saving}
              onCancel={() => setEditing(null)}
              onSave={async (c) => {
                const exists = book.contacts.some((x) => x.id === c.id);
                const next = { ...book, contacts: exists ? book.contacts.map((x) => (x.id === c.id ? c : x)) : [...book.contacts, c] };
                if (await save(next, "保存しました")) setEditing(null);
              }}
            />
          )}

          <ul className="space-y-2">
            {shown.map((c) => {
              const lastSent = lastYear(book.records, c.id, null, "sent");
              return (
                <li key={c.id} className={`rounded-xl border bg-white p-3 ${c.archived ? "border-dashed border-slate-300 opacity-60" : "border-slate-200"}`}>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs text-slate-500">{c.category}</p>
                      <p className="font-medium text-slate-900">{addressee(c) || "（宛名なし）"}</p>
                      <p className="text-xs text-slate-600">
                        {c.zip && `〒${c.zip} `}
                        {c.address || "住所：未記入"}
                        {c.tel && `　☎ ${c.tel}`}
                      </p>
                      {c.memo && <p className="mt-0.5 text-xs text-amber-700">{c.memo}</p>}
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      <div className="flex flex-wrap gap-1">
                        {GIFT_KINDS.filter((k) => c.sends[k.id]).map((k) => (
                          <span key={k.id} className="rounded-full bg-teal-50 px-2 py-0.5 text-[11px] text-teal-800">
                            {k.label}
                          </span>
                        ))}
                      </div>
                      <span className="text-[11px] text-slate-500">{lastSent ? `最後に送った年：${lastSent}` : "まだ送った記録なし"}</span>
                      <Button size="sm" variant="outline" onClick={() => setEditing(c)}>
                        直す
                      </Button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {tab === "records" && (
        <section className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={kind}
              onChange={(e) => {
                const k = e.target.value as GiftKind;
                setKind(k);
                setYear(thisYearFor(k));
              }}
              className="min-h-[40px] rounded-md border border-slate-300 bg-white px-2 text-sm"
              aria-label="種類"
            >
              {GIFT_KINDS.map((k) => (
                <option key={k.id} value={k.id}>
                  {k.label}
                </option>
              ))}
            </select>
            <div className="flex items-center gap-1">
              <Button size="sm" variant="outline" onClick={() => setYear((y) => y - 1)} aria-label="前の年">
                ←
              </Button>
              <span className="min-w-[5em] text-center text-sm font-semibold">{year}年</span>
              <Button size="sm" variant="outline" onClick={() => setYear((y) => y + 1)} aria-label="次の年">
                →
              </Button>
            </div>
            <span className="text-xs text-slate-600">
              送った {sentCount}/{records.length}件　届いた {recvCount}件{isGoods(kind) && total > 0 ? `　合計 ${total.toLocaleString()}円` : ""}
            </span>
          </div>

          {toAdd.length > 0 && (
            <div className="rounded-xl border border-teal-200 bg-teal-50 p-3 text-sm">
              <p>
                名簿で「{giftKindLabel(kind)}」を送る印がある方のうち、{year}年の行がまだ無い方が{toAdd.length}件あります。
              </p>
              <Button
                className="mt-2"
                size="sm"
                disabled={saving}
                onClick={() => save({ ...book, records: [...book.records, ...toAdd] }, `${year}年の${giftKindLabel(kind)}の行を${toAdd.length}件つくりました`)}
              >
                {year}年の行をつくる
              </Button>
            </div>
          )}

          {records.length === 0 ? (
            <p className="text-sm text-slate-500">
              {year}年の{giftKindLabel(kind)}の記録はまだありません。
              {toAdd.length === 0 && `名簿で「${giftKindLabel(kind)}」の印をつけると、ここに行をつくれます。`}
            </p>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-xs text-slate-600">
                  <tr>
                    <th className="px-2 py-2 text-left">宛名</th>
                    <th className="px-2 py-2">送った</th>
                    <th className="px-2 py-2">{isGoods(kind) ? "いただいた" : "届いた"}</th>
                    {isGoods(kind) && <th className="px-2 py-2 text-left">品物</th>}
                    {isGoods(kind) && <th className="px-2 py-2 text-left">金額（円）</th>}
                    <th className="px-2 py-2 text-left">メモ（喪中など）</th>
                  </tr>
                </thead>
                <tbody>
                  {records.map((r) => {
                    const c = contactById.get(r.contactId);
                    return (
                      <tr key={r.id} className="border-t border-slate-100">
                        <td className="px-2 py-1.5">{c ? addressee(c) : "（名簿から消えた方）"}</td>
                        <td className="px-2 py-1.5 text-center">
                          <input
                            type="checkbox"
                            className="h-5 w-5"
                            checked={r.sent}
                            aria-label="送った"
                            onChange={(e) => void save(setRecord(r.id, { sent: e.target.checked }), "保存しました")}
                          />
                        </td>
                        <td className="px-2 py-1.5 text-center">
                          <input
                            type="checkbox"
                            className="h-5 w-5"
                            checked={r.received}
                            aria-label="届いた"
                            onChange={(e) => void save(setRecord(r.id, { received: e.target.checked }), "保存しました")}
                          />
                        </td>
                        {isGoods(kind) && (
                          <td className="px-2 py-1.5">
                            <Input
                              value={r.item}
                              onChange={(e) => setRecord(r.id, { item: e.target.value })}
                              onBlur={() => void save(book, "保存しました")}
                              className="min-w-[10em]"
                            />
                          </td>
                        )}
                        {isGoods(kind) && (
                          <td className="px-2 py-1.5">
                            <Input
                              inputMode="numeric"
                              value={r.amount ?? ""}
                              onChange={(e) => {
                                const n = Number(e.target.value.replace(/[^\d]/g, ""));
                                setRecord(r.id, { amount: e.target.value.trim() === "" ? null : n });
                              }}
                              onBlur={() => void save(book, "保存しました")}
                              className="w-28"
                            />
                          </td>
                        )}
                        <td className="px-2 py-1.5">
                          <Input
                            value={r.memo}
                            onChange={(e) => setRecord(r.id, { memo: e.target.value })}
                            onBlur={() => void save(book, "保存しました")}
                            className="min-w-[10em]"
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {tab === "help" && (
        <section className="space-y-2 rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-700">
          <p className="font-semibold">毎年の流れ</p>
          <ol className="list-decimal space-y-1 pl-5">
            <li>「📇 名簿」で、送る方の印（年賀状・暑中見舞い・お歳暮・お中元）を確かめる。名刺をもらった方は「＋ 1件たす」。</li>
            <li>「📮 毎年の記録」で種類と年を選び、「○年の行をつくる」を押す。</li>
            <li>送ったら「送った」、届いた・いただいたら「届いた」にチェック。お歳暮・お中元は品物と金額も。</li>
            <li>喪中のお知らせが届いた方は、その年のメモに書く。おつきあいがなくなった方は、名簿の「直す」で「今はおつきあいなし」に。</li>
          </ol>
          <p className="text-xs text-slate-500">年賀状は、10月からは次の年（翌年のお正月の分）がはじめに出ます。</p>
        </section>
      )}
    </div>
  );
}

function ContactForm({
  value,
  saving,
  onSave,
  onCancel,
}: {
  value: GiftContact;
  saving: boolean;
  onSave: (c: GiftContact) => void;
  onCancel: () => void;
}) {
  const [c, setC] = useState<GiftContact>(value);
  const set = (patch: Partial<GiftContact>) => setC((p) => ({ ...p, ...patch }));
  const field = (label: string, key: keyof GiftContact, placeholder = "") => (
    <label className="block text-xs text-slate-600">
      {label}
      <Input value={String(c[key] ?? "")} placeholder={placeholder} onChange={(e) => set({ [key]: e.target.value } as Partial<GiftContact>)} />
    </label>
  );
  return (
    <div className="space-y-3 rounded-xl border border-teal-300 bg-white p-4" data-gift-contact-form>
      <div className="grid gap-2 sm:grid-cols-3">
        <label className="block text-xs text-slate-600">
          区分
          <select value={c.category} onChange={(e) => set({ category: e.target.value })} className="mt-0.5 h-9 w-full rounded-md border border-slate-300 bg-white px-2 text-sm">
            {GIFT_CATEGORIES.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
        {field("会社・団体名", "org")}
        {field("部署・役職", "dept")}
        {field("お名前", "name")}
        {field("ふりがな", "kana")}
        <label className="block text-xs text-slate-600">
          敬称
          <select value={c.honorific} onChange={(e) => set({ honorific: e.target.value })} className="mt-0.5 h-9 w-full rounded-md border border-slate-300 bg-white px-2 text-sm">
            {HONORIFICS.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
        {field("郵便番号", "zip", "525-0000")}
        <div className="sm:col-span-2">{field("住所", "address")}</div>
        {field("電話", "tel")}
        {field("携帯", "mobile")}
        {field("メール", "email")}
        <label className="block text-xs text-slate-600">
          名刺をもらった日
          <Input type="date" value={c.cardDate} onChange={(e) => set({ cardDate: e.target.value })} />
        </label>
        <div className="sm:col-span-2">{field("メモ（出会ったきっかけ・確認ごと）", "memo")}</div>
      </div>
      <div className="flex flex-wrap gap-3 text-sm">
        <span className="text-xs text-slate-600">送る：</span>
        {GIFT_KINDS.map((k) => (
          <label key={k.id} className="inline-flex items-center gap-1">
            <input type="checkbox" className="h-4 w-4" checked={c.sends[k.id]} onChange={(e) => set({ sends: { ...c.sends, [k.id]: e.target.checked } })} />
            {k.label}
          </label>
        ))}
        <label className="inline-flex items-center gap-1 text-slate-500">
          <input type="checkbox" className="h-4 w-4" checked={c.archived} onChange={(e) => set({ archived: e.target.checked })} />
          今はおつきあいなし
        </label>
      </div>
      <div className="flex gap-2">
        <Button disabled={saving} onClick={() => onSave(c)}>
          保存する
        </Button>
        <Button variant="outline" onClick={onCancel}>
          やめる
        </Button>
      </div>
    </div>
  );
}
