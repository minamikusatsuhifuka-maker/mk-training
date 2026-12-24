"use client";

// 第38便: 🎁 ごあいさつ・贈り物名簿（スタッフの画面と管理画面で同じもの）
// - 見る・「送った」「届いた」を押す：ログインしているスタッフ全員
// - 名簿を直す・その年の行をつくる・品物と金額：院長と任された人（canManage・サーバーでも判定）
// 画面の作り：いちばん上で種類（年賀状・暑中見舞い・お歳暮・お中元）を大きく選ぶ → 年 → 進み具合 → 1件ずつのカード
import { useCallback, useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ContactForm } from "@/components/gifts/GiftContactForm";
import {
  GIFT_KINDS,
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

const KIND_LOOK: Record<GiftKind, { icon: string; on: string }> = {
  nenga: { icon: "🎍", on: "bg-[#8E6257] text-white" },
  shochu: { icon: "🎐", on: "bg-[#5B6F80] text-white" },
  oseibo: { icon: "🎁", on: "bg-[#7F624E] text-white" },
  ochugen: { icon: "🍉", on: "bg-[#5F735D] text-white" },
};

type View = "records" | "contacts";
type Show = "all" | "todo" | "done";

function jstYm(): [number, number] {
  const s = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Tokyo" });
  return [Number(s.slice(0, 4)), Number(s.slice(5, 7))];
}

/** その種類の「今年の分」：年賀状は10月から翌年のお正月の分 */
function currentYearFor(kind: GiftKind): number {
  const [y, m] = jstYm();
  return kind === "nenga" && m >= 10 ? y + 1 : y;
}

/** 今の時期にいちばん用がある種類 */
function seasonKind(): GiftKind {
  const [, m] = jstYm();
  if (m >= 11 || m <= 1) return m === 11 ? "oseibo" : "nenga";
  if (m >= 6 && m <= 8) return m === 6 ? "ochugen" : "shochu";
  return "nenga";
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

export function GiftsBoard() {
  const [book, setBook] = useState<GiftBook | null>(null);
  const [canManage, setCanManage] = useState(false);
  const [view, setView] = useState<View>("records");
  const [kind, setKind] = useState<GiftKind>(() => seasonKind());
  const [year, setYear] = useState(() => currentYearFor(seasonKind()));
  const [show, setShow] = useState<Show>("all");
  const [q, setQ] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<GiftContact | null>(null);

  const load = useCallback(async () => {
    const r = await fetch("/api/gifts", { cache: "no-store", credentials: "same-origin" });
    const j = (await r.json().catch(() => null)) as { book?: GiftBook; canManage?: boolean; error?: string } | null;
    if (!r.ok || !j?.book) {
      setMsg(j?.error || "読み込めませんでした");
      return;
    }
    setBook(j.book);
    setCanManage(j.canManage === true);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const flash = (t: string) => {
    setMsg(t);
    setTimeout(() => setMsg((m) => (m === t ? "" : m)), 2500);
  };

  /** 名簿ごと保存（院長と任された人） */
  const saveBook = useCallback(
    async (next: GiftBook, done: string) => {
      if (!book) return false;
      setBusy(true);
      try {
        const r = await fetch("/api/admin/gifts", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          credentials: "same-origin",
          body: JSON.stringify({ book: next, base: book.updatedAt }),
        });
        const j = (await r.json().catch(() => null)) as { book?: GiftBook; error?: string } | null;
        if (j?.book) setBook(j.book);
        if (!r.ok) {
          setMsg(j?.error || "保存できませんでした");
          return false;
        }
        flash(done);
        return true;
      } finally {
        setBusy(false);
      }
    },
    [book]
  );

  /** 「送った」「届いた」だけ（スタッフ全員） */
  const tick = async (rec: GiftRecord, field: "sent" | "received") => {
    if (!book) return;
    const value = !rec[field];
    setBook({ ...book, records: book.records.map((r) => (r.id === rec.id ? { ...r, [field]: value } : r)) });
    const r = await fetch("/api/gifts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify({ recordId: rec.id, field, value }),
    });
    const j = (await r.json().catch(() => null)) as { book?: GiftBook; error?: string } | null;
    if (j?.book) setBook(j.book);
    if (!r.ok) setMsg(j?.error || "保存できませんでした");
  };

  const contactById = useMemo(() => new Map((book?.contacts ?? []).map((c) => [c.id, c])), [book]);

  if (!book) return <div className="p-4 text-sm text-gray-600">{msg || "読み込み中…"}</div>;

  const goods = isGoods(kind);
  const all = book.records.filter((r) => r.year === year && r.kind === kind);
  const sent = all.filter((r) => r.sent).length;
  const recv = all.filter((r) => r.received).length;
  const pct = all.length ? Math.round((sent / all.length) * 100) : 0;
  const toAdd = rowsToAdd(book, year, kind);
  const total = all.reduce((s, r) => s + (r.amount ?? 0), 0);
  const match = (c: GiftContact | undefined) => !q.trim() || (c && `${c.org}${c.name}${c.kana}${c.address}`.includes(q.trim()));
  const rows = all
    .filter((r) => (show === "todo" ? !r.sent : show === "done" ? r.sent : true))
    .filter((r) => match(contactById.get(r.contactId)))
    .sort((a, b) => Number(a.sent) - Number(b.sent) || (contactById.get(a.contactId)?.org ?? "").localeCompare(contactById.get(b.contactId)?.org ?? "", "ja"));

  const pickKind = (k: GiftKind) => {
    setKind(k);
    setYear(currentYearFor(k));
    setShow("all");
  };

  const setLocal = (id: string, patch: Partial<GiftRecord>) =>
    setBook((b) => (b ? { ...b, records: b.records.map((r) => (r.id === id ? { ...r, ...patch } : r)) } : b));

  return (
    <div className="mx-auto max-w-3xl space-y-4 pb-10" data-gifts-board>
      <header className="space-y-1">
        <h1 className="text-xl font-bold text-gray-900">🎁 ごあいさつ・贈り物名簿</h1>
        <p className="text-sm text-gray-600">年賀状・暑中見舞い・お歳暮・お中元を、だれに送ったか・届いたかをみんなで確かめる名簿です。</p>
      </header>

      {/* いちばん上：見るもの */}
      <div className="grid grid-cols-2 gap-2 rounded-full bg-gray-100 p-1 text-sm" role="tablist">
        {(
          [
            ["records", "📮 送った記録"],
            ["contacts", `📇 名簿（${book.contacts.filter((c) => !c.archived).length}件）`],
          ] as [View, string][]
        ).map(([v, label]) => (
          <button
            key={v}
            type="button"
            role="tab"
            aria-selected={view === v}
            onClick={() => setView(v)}
            className={`min-h-[40px] rounded-full ${view === v ? "bg-white font-semibold text-gray-900 shadow-sm" : "text-gray-600"}`}
          >
            {label}
          </button>
        ))}
      </div>

      {msg && (
        <p className="rounded-lg bg-gray-800 px-3 py-2 text-sm text-white" role="status">
          {msg}
        </p>
      )}

      {view === "records" && (
        <>
          {/* 種類 */}
          <div className="grid grid-cols-4 gap-2">
            {GIFT_KINDS.map((k) => (
              <button
                key={k.id}
                type="button"
                onClick={() => pickKind(k.id)}
                aria-pressed={kind === k.id}
                className={`flex min-h-[64px] flex-col items-center justify-center rounded-xl border text-xs sm:text-sm ${
                  kind === k.id ? `${KIND_LOOK[k.id].on} border-transparent` : "border-gray-200 bg-white text-gray-700 hover:bg-gray-50"
                }`}
              >
                <span className="text-xl" aria-hidden="true">
                  {KIND_LOOK[k.id].icon}
                </span>
                {k.label}
              </button>
            ))}
          </div>

          {/* 年と進み具合 */}
          <div className="rounded-xl border border-gray-200 bg-white p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1">
                <button type="button" onClick={() => setYear((y) => y - 1)} className="h-9 w-9 rounded-full border border-gray-300 text-gray-700" aria-label="前の年">
                  ‹
                </button>
                <span className="min-w-[8.5em] text-center font-semibold text-gray-900">
                  {year}年の{giftKindLabel(kind)}
                </span>
                <button type="button" onClick={() => setYear((y) => y + 1)} className="h-9 w-9 rounded-full border border-gray-300 text-gray-700" aria-label="次の年">
                  ›
                </button>
              </div>
              {year !== currentYearFor(kind) && (
                <button type="button" onClick={() => setYear(currentYearFor(kind))} className="text-xs text-gray-600 underline underline-offset-2">
                  今年の分へ
                </button>
              )}
            </div>
            {all.length > 0 && (
              <>
                <div className="flex justify-between text-xs text-gray-700">
                  <span>
                    送った <b className="text-base">{sent}</b> / {all.length}件
                  </span>
                  <span>
                    {goods ? "いただいた" : "届いた"} {recv}件
                    {goods && canManage && total > 0 ? `　合計 ${total.toLocaleString()}円` : ""}
                  </span>
                </div>
                <div className="h-2.5 rounded-full bg-gray-100" aria-hidden="true">
                  <div className="h-2.5 rounded-full bg-[#5F735D] transition-all" style={{ width: `${pct}%` }} />
                </div>
              </>
            )}
          </div>

          {/* 行をつくる（院長と任された人） */}
          {toAdd.length > 0 && canManage && (
            <div className="rounded-xl border border-[#CCD8CA] bg-[#EFF3EE] p-3 text-sm text-gray-800">
              名簿で「{giftKindLabel(kind)}」を送る方のうち、{toAdd.length}件の行がまだありません。
              <Button
                size="sm"
                className="ml-2"
                disabled={busy}
                onClick={() => saveBook({ ...book, records: [...book.records, ...toAdd] }, `${toAdd.length}件の行をつくりました`)}
              >
                {year}年の行をつくる
              </Button>
            </div>
          )}

          {all.length === 0 ? (
            <div className="rounded-xl border border-dashed border-gray-300 p-6 text-center text-sm text-gray-600">
              {year}年の{giftKindLabel(kind)}は、まだ始まっていません。
              {!canManage && <span className="block mt-1 text-xs">院長か担当の人が始めると、ここに送り先が並びます。</span>}
              {canManage && toAdd.length === 0 && (
                <span className="block mt-1 text-xs">「📇 名簿」で、送る方に「{giftKindLabel(kind)}」の印をつけてください。</span>
              )}
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-2">
                {(
                  [
                    ["all", "すべて"],
                    ["todo", "まだ送っていない"],
                    ["done", "送った"],
                  ] as [Show, string][]
                ).map(([s, label]) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setShow(s)}
                    aria-pressed={show === s}
                    className={`min-h-[36px] rounded-full px-3 text-xs ${show === s ? "bg-gray-800 text-white" : "border border-gray-300 bg-white text-gray-700"}`}
                  >
                    {label}
                  </button>
                ))}
                <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="名前・会社でさがす" className="h-9 max-w-[14rem] text-sm" />
              </div>

              <ul className="space-y-2">
                {rows.map((r) => {
                  const c = contactById.get(r.contactId);
                  return (
                    <li key={r.id} className={`rounded-xl border bg-white p-3 ${r.sent ? "border-gray-200" : "border-[#CCD8CA]"}`}>
                      <div className="flex items-start gap-3">
                        <div className="min-w-0 flex-1">
                          <p className="font-medium text-gray-900">{c ? addressee(c) : "（名簿から外れた方）"}</p>
                          {c && (
                            <p className="mt-0.5 text-xs text-gray-600">
                              {c.zip && `〒${c.zip} `}
                              {c.address || <span className="text-amber-700">住所がまだありません</span>}
                            </p>
                          )}
                          {r.memo && <p className="mt-0.5 text-xs text-amber-700">📝 {r.memo}</p>}
                        </div>
                        <div className="flex shrink-0 flex-col gap-1.5 sm:flex-row">
                          <ToggleButton on={r.sent} label="送った" onClick={() => void tick(r, "sent")} />
                          <ToggleButton on={r.received} label={goods ? "いただいた" : "届いた"} onClick={() => void tick(r, "received")} />
                        </div>
                      </div>
                      {canManage && (
                        <div className={`mt-2 grid gap-2 ${goods ? "sm:grid-cols-3" : ""}`}>
                          {goods && (
                            <Input
                              value={r.item}
                              placeholder="品物"
                              onChange={(e) => setLocal(r.id, { item: e.target.value })}
                              onBlur={() => void saveBook(book, "保存しました")}
                              className="h-9 text-sm"
                            />
                          )}
                          {goods && (
                            <Input
                              inputMode="numeric"
                              value={r.amount ?? ""}
                              placeholder="金額（円）"
                              onChange={(e) => {
                                const t = e.target.value.replace(/[^\d]/g, "");
                                setLocal(r.id, { amount: t === "" ? null : Number(t) });
                              }}
                              onBlur={() => void saveBook(book, "保存しました")}
                              className="h-9 text-sm"
                            />
                          )}
                          <Input
                            value={r.memo}
                            placeholder="メモ（喪中など）"
                            onChange={(e) => setLocal(r.id, { memo: e.target.value })}
                            onBlur={() => void saveBook(book, "保存しました")}
                            className="h-9 text-sm"
                          />
                        </div>
                      )}
                      {!canManage && goods && r.item && <p className="mt-1 text-xs text-gray-600">品物：{r.item}</p>}
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </>
      )}

      {view === "contacts" && (
        <section className="space-y-3">
          {book.contacts.length === 0 && canManage && (
            <div className="rounded-xl border border-[#CCD8CA] bg-[#EFF3EE] p-4 text-sm">
              まだ名簿がありません。12月24日に作った表の11件を取り込めます。
              <Button
                className="ml-2"
                size="sm"
                disabled={busy}
                onClick={() => saveBook({ ...book, contacts: SEED_CONTACTS.map((c) => ({ ...c, id: newId("gc") })) }, "表の11件を取り込みました")}
              >
                表の11件を取り込む
              </Button>
            </div>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="名前・会社・住所でさがす" className="h-9 max-w-xs text-sm" />
            {canManage && (
              <Button size="sm" variant="outline" onClick={() => setEditing(blankContact())}>
                ＋ 1件たす
              </Button>
            )}
          </div>

          {editing && (
            <ContactForm
              value={editing}
              saving={busy}
              onCancel={() => setEditing(null)}
              onSave={async (c) => {
                const exists = book.contacts.some((x) => x.id === c.id);
                const next = { ...book, contacts: exists ? book.contacts.map((x) => (x.id === c.id ? c : x)) : [...book.contacts, c] };
                if (await saveBook(next, "保存しました")) setEditing(null);
              }}
            />
          )}

          <ul className="space-y-2">
            {book.contacts
              .filter((c) => match(c) || (q.trim() && `${c.address}${c.memo}`.includes(q.trim())))
              .sort((a, b) => Number(a.archived) - Number(b.archived))
              .map((c) => {
                const last = lastYear(book.records, c.id, null, "sent");
                return (
                  <li key={c.id} className={`rounded-xl border bg-white p-3 ${c.archived ? "border-dashed border-gray-300 opacity-60" : "border-gray-200"}`}>
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-[11px] text-gray-500">{c.category}{c.archived ? "・今はおつきあいなし" : ""}</p>
                        <p className="font-medium text-gray-900">{addressee(c) || "（宛名なし）"}</p>
                        <p className="text-xs text-gray-600">
                          {c.zip && `〒${c.zip} `}
                          {c.address || "住所：まだありません"}
                          {c.tel && `　☎ ${c.tel}`}
                        </p>
                        {c.memo && <p className="mt-0.5 text-xs text-amber-700">{c.memo}</p>}
                        <div className="mt-1 flex flex-wrap gap-1">
                          {GIFT_KINDS.filter((k) => c.sends[k.id]).map((k) => (
                            <span key={k.id} className="rounded-full bg-gray-100 px-2 py-0.5 text-[11px] text-gray-700">
                              {KIND_LOOK[k.id].icon} {k.label}
                            </span>
                          ))}
                        </div>
                      </div>
                      <div className="flex flex-col items-end gap-1">
                        <span className="text-[11px] text-gray-500">{last ? `最後に送った年：${last}` : "まだ送った記録なし"}</span>
                        {canManage && (
                          <Button size="sm" variant="outline" onClick={() => setEditing(c)}>
                            直す
                          </Button>
                        )}
                      </div>
                    </div>
                  </li>
                );
              })}
          </ul>
          {!canManage && <p className="text-xs text-gray-500">名簿を直すのは、院長と担当の人です。まちがいに気づいたら、担当の人に伝えてください。</p>}
        </section>
      )}
    </div>
  );
}

function ToggleButton({ on, label, onClick }: { on: boolean; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      className={`min-h-[44px] min-w-[5.5rem] rounded-full px-3 text-sm font-medium transition-colors ${
        on ? "bg-[#5F735D] text-white" : "border border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
      }`}
    >
      {on ? `✓ ${label}` : label}
    </button>
  );
}
