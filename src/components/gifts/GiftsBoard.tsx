"use client";

// 第38便→第49便: 📇 関係先の名簿（スタッフ以外で関わる方すべて。年賀状・お歳暮などの記録も）
// - 見る・「送った」「届いた」を押す：ログインしているスタッフ全員
// - 名簿を直す・その年の行をつくる・品物と金額：院長と任された人（canManage・サーバーでも判定）
// 画面の作り：いちばん上で種類（年賀状・暑中見舞い・お歳暮・お中元）を大きく選ぶ → 年 → 進み具合 → 1件ずつのカード
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { loadStaffMembers } from "@/lib/staff-tasks";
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
  listCsv,
  listPrintHtml,
  safeShopUrl,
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
    category: "取引先・業者",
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
    whatFor: "",
    howToContact: "",
    staffInCharge: "",
    past: [],
  };
}

export function GiftsBoard() {
  const [book, setBook] = useState<GiftBook | null>(null);
  const [canManage, setCanManage] = useState(false);
  const [view, setView] = useState<View>("contacts");
  const [kind, setKind] = useState<GiftKind>(() => seasonKind());
  const [year, setYear] = useState(() => currentYearFor(seasonKind()));
  const [show, setShow] = useState<Show>("all");
  const [q, setQ] = useState("");
  const [msg, setMsg] = useState("");
  const [editing, setEditing] = useState<GiftContact | null>(null);
  const [shopEdit, setShopEdit] = useState(false);
  // 第48便: 名簿を「送る種類」でしぼる（院内で書くときの送り先リスト）
  const [listKind, setListKind] = useState<GiftKind | "all">("all");
  // 第49便: 院内の担当でしぼる・担当の候補（スタッフ名簿）
  const [staffFilter, setStaffFilter] = useState("");
  const [staffNames, setStaffNames] = useState<string[]>([]);
  useEffect(() => {
    let alive = true;
    loadStaffMembers()
      .then((v) => alive && setStaffNames(v.filter((x) => typeof x === "string" && x.trim())))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);
  const [shopLabel, setShopLabel] = useState("");
  const [shopUrl, setShopUrl] = useState("");

  const load = useCallback(async () => {
    const r = await fetch("/api/gifts", { cache: "no-store", credentials: "same-origin" });
    const j = (await r.json().catch(() => null)) as { book?: GiftBook; canManage?: boolean; error?: string } | null;
    if (!r.ok || !j?.book) {
      setMsg(j?.error || "読み込めませんでした");
      return;
    }
    baseRef.current = j.book.updatedAt;
    setBook(j.book);
    setCanManage(j.canManage === true);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);


  // 第43便: 押したらすぐ画面に反映し、保存はうしろで順番に送る（待たせない）。下に「保存中… / ✓ 保存しました」
  const baseRef = useRef("");
  const pendingRef = useRef<GiftBook | null>(null);
  const runningRef = useRef(false);
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [statusText, setStatusText] = useState("");

  const flush = useCallback(async () => {
    if (runningRef.current) return;
    runningRef.current = true;
    try {
      while (pendingRef.current) {
        const next = pendingRef.current;
        pendingRef.current = null;
        setStatus("saving");
        const r = await fetch("/api/admin/gifts", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          credentials: "same-origin",
          body: JSON.stringify({ book: next, base: baseRef.current }),
        }).catch(() => null);
        const j = r ? ((await r.json().catch(() => null)) as { book?: GiftBook; error?: string } | null) : null;
        if (r?.status === 409 && j?.book) {
          baseRef.current = j.book.updatedAt;
          setBook(j.book);
          setStatus("error");
          setStatusText("ほかの人が先に直したので、新しい内容を読み込みました。もう一度入れてください");
          return;
        }
        if (!r || !r.ok || !j?.book) {
          pendingRef.current = pendingRef.current ?? next;
          setStatus("error");
          setStatusText(j?.error || "保存できませんでした。通信を確かめて「もう一度」を押してください");
          return;
        }
        baseRef.current = j.book.updatedAt;
      }
      setStatus("saved");
    } finally {
      runningRef.current = false;
    }
  }, []);

  useEffect(() => {
    if (status !== "saved") return;
    const t = setTimeout(() => setStatus("idle"), 2200);
    return () => clearTimeout(t);
  }, [status]);

  const commit = useCallback(
    (next: GiftBook, done = "保存しました") => {
      setBook(next);
      setStatusText(done);
      pendingRef.current = next;
      void flush();
    },
    [flush]
  );

  /** 名簿ごと保存（院長と任された人）— すぐ反映、保存はうしろで */
  const saveBook = useCallback(
    async (next: GiftBook, done: string) => {
      commit(next, done);
      return true;
    },
    [commit]
  );

  /** 「送った」「届いた」 */
  const tick = (rec: GiftRecord, field: "sent" | "received") => {
    if (!book) return;
    const value = !rec[field];
    commit(
      { ...book, records: book.records.map((r) => (r.id === rec.id ? { ...r, [field]: value } : r)) },
      value ? (field === "sent" ? "「送った」にしました" : "「届いた」にしました") : "チェックを外しました"
    );
  };

  /** その年の行から外す */
  const removeRecord = (rec: GiftRecord, who: string) => {
    if (!book) return;
    if (!window.confirm(`${who} を、${rec.year}年の${giftKindLabel(rec.kind)}から外しますか？（名簿には残ります）`)) return;
    commit({ ...book, records: book.records.filter((r) => r.id !== rec.id) }, "外しました");
  };

  /** 名簿から消す（その方の記録もいっしょに消す） */
  const removeContact = (c: GiftContact) => {
    if (!book) return;
    const n = book.records.filter((r) => r.contactId === c.id).length;
    if (!window.confirm(`${addressee(c) || "この方"} を名簿から消しますか？${n ? `\n送った記録 ${n}件も消えます。` : ""}\nおつきあいが一時的にないだけなら「今はおつきあいなし」のチェックをおすすめします。`)) return;
    commit({ ...book, contacts: book.contacts.filter((x) => x.id !== c.id), records: book.records.filter((r) => r.contactId !== c.id) }, "名簿から消しました");
    setEditing(null);
  };

  /** 名簿の1件を保存（記録の画面から足したときは、その年の行もつくる） */
  const saveContact = (c: GiftContact) => {
    if (!book) return;
    const exists = book.contacts.some((x) => x.id === c.id);
    let next: GiftBook = { ...book, contacts: exists ? book.contacts.map((x) => (x.id === c.id ? c : x)) : [...book.contacts, c] };
    if (!exists && view === "records" && c.sends[kind]) {
      next = { ...next, records: [...next.records, ...rowsToAdd(next, year, kind).filter((r) => r.contactId === c.id)] };
    }
    commit(next, exists ? "直しました" : "名簿に足しました");
    setEditing(null);
  };

  // 直す欄を開いたら、その欄までスクロール
  useEffect(() => {
    if (!editing) return;
    const t = setTimeout(() => document.querySelector("[data-gift-contact-form]")?.scrollIntoView({ behavior: "smooth", block: "center" }), 50);
    return () => clearTimeout(t);
  }, [editing]);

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

  /** 第48便: 送り先リストを印刷・ファイルにする（名簿の画面から） */
  const printList = (list: GiftContact[], title: string) => {
    const f = document.createElement("iframe");
    f.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0";
    document.body.appendChild(f);
    const d = f.contentDocument;
    if (!d || !f.contentWindow) return f.remove();
    d.open();
    d.write(listPrintHtml(list, title));
    d.close();
    setTimeout(() => {
      f.contentWindow?.focus();
      f.contentWindow?.print();
      setTimeout(() => f.remove(), 1000);
    }, 300);
  };
  const downloadList = (list: GiftContact[], title: string) => {
    const url = URL.createObjectURL(new Blob([listCsv(list)], { type: "text/csv;charset=utf-8" }));
    const el = document.createElement("a");
    el.href = url;
    el.download = `${title}.csv`;
    el.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setStatus("saved");
    setStatusText("ファイルを保存しました");
  };

  const setLocal = (id: string, patch: Partial<GiftRecord>) =>
    setBook((b) => (b ? { ...b, records: b.records.map((r) => (r.id === id ? { ...r, ...patch } : r)) } : b));

  return (
    <div className="mx-auto max-w-3xl space-y-4 pb-10" data-gifts-board>
      <header className="space-y-1">
        <h1 className="text-xl font-bold text-gray-900">📇 関係先の名簿</h1>
        <p className="text-sm text-gray-600">取引先・連携先・士業など、スタッフ以外で関わる方の名簿です。だれに・どう連絡するか、院内の担当、年賀状やお歳暮もここで分かります。</p>
      </header>

      {/* いちばん上：見るもの */}
      <div className="grid grid-cols-2 gap-2 rounded-full bg-gray-100 p-1 text-sm" role="tablist">
        {(
          [
            ["contacts", `📇 名簿（${book.contacts.filter((c) => !c.archived).length}件）`],
            ["records", "📮 年賀状・お歳暮の記録"],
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

      {/* 第43便: 名簿の1件を足す・直す（どの画面からでも同じ欄） */}
      {editing && (
        <ContactForm
          value={editing}
          saving={false}
          title={book.contacts.some((x) => x.id === editing.id) ? "名簿の1件を直す" : "名簿に1件たす"}
          onCancel={() => setEditing(null)}
          onSave={saveContact}
          onDelete={book.contacts.some((x) => x.id === editing.id) ? () => removeContact(editing) : undefined}
          staffNames={staffNames}
        />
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

          {canManage && (
            <div className="flex justify-end">
              <Button size="sm" variant="outline" className="min-h-[40px] active:scale-95 transition-transform" onClick={() => setEditing({ ...blankContact(), sends: { ...emptySends(), [kind]: true } })}>
                ＋ 送り先を1件たす
              </Button>
            </div>
          )}

          {/* 第47便: 注文サイトへのリンク（お歳暮・お中元はサイトから直接送る） */}
          {goods && (book.shops.some((x) => x.kind === kind) || canManage) && (
            <div className="rounded-xl border border-gray-200 bg-white p-3 space-y-2" data-gifts-shops>
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-semibold text-gray-900">🛒 {giftKindLabel(kind)}を注文するサイト</p>
                {canManage && (
                  <button type="button" onClick={() => setShopEdit((v) => !v)} className="text-xs text-[#5F735D] underline underline-offset-2">
                    {shopEdit ? "閉じる" : "✏️ リンクを足す・直す"}
                  </button>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                {book.shops
                  .filter((x) => x.kind === kind)
                  .map((x) => (
                    <span key={x.id} className="inline-flex items-center gap-1">
                      <a
                        href={x.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-[40px] items-center rounded-full bg-[#5F735D] px-4 text-sm font-medium text-white active:scale-95 transition-transform"
                      >
                        {x.label} を開く ↗
                      </a>
                      {shopEdit && (
                        <button
                          type="button"
                          aria-label={`${x.label} のリンクを消す`}
                          onClick={() => commit({ ...book, shops: book.shops.filter((y) => y.id !== x.id) }, "リンクを消しました")}
                          className="h-8 w-8 rounded-full border border-gray-300 text-gray-600"
                        >
                          ×
                        </button>
                      )}
                    </span>
                  ))}
                {!book.shops.some((x) => x.kind === kind) && !shopEdit && (
                  <p className="text-xs text-gray-600">いつも注文しているサイトを入れておくと、ここから開けます。</p>
                )}
              </div>
              {shopEdit && (
                <form
                  className="flex flex-wrap gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const url = safeShopUrl(shopUrl);
                    if (!url) {
                      setStatus("error");
                      setStatusText("https:// で始まるアドレスを入れてください");
                      return;
                    }
                    const label = shopLabel.trim() || new URL(url).hostname;
                    commit({ ...book, shops: [...book.shops, { id: newId("gs"), kind, label, url }] }, "リンクを足しました");
                    setShopLabel("");
                    setShopUrl("");
                  }}
                >
                  <Input value={shopLabel} onChange={(e) => setShopLabel(e.target.value)} placeholder="名前（例：高島屋オンライン）" className="h-10 max-w-[14rem] text-sm" />
                  <Input value={shopUrl} onChange={(e) => setShopUrl(e.target.value)} placeholder="https://…（サイトのアドレス）" inputMode="url" className="h-10 min-w-[14rem] flex-1 text-sm" />
                  <Button type="submit" size="sm" className="min-h-[40px] active:scale-95 transition-transform">
                    足す
                  </Button>
                </form>
              )}
            </div>
          )}

          {/* 行をつくる（院長と任された人） */}
          {toAdd.length > 0 && canManage && (
            <div className="rounded-xl border border-[#CCD8CA] bg-[#EFF3EE] p-3 text-sm text-gray-800">
              名簿で「{giftKindLabel(kind)}」を送る方のうち、{toAdd.length}件の行がまだありません。
              <Button
                size="sm"
                className="ml-2"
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
                          {canManage && (
                            <div className="mt-1.5 flex flex-wrap gap-3 text-xs">
                              {c && (
                                <button type="button" onClick={() => setEditing(c)} className="min-h-[32px] text-[#5F735D] underline underline-offset-2 active:opacity-60">
                                  宛先・住所を直す
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => removeRecord(r, c ? addressee(c) : "この方")}
                                className="min-h-[32px] text-gray-500 underline underline-offset-2 active:opacity-60"
                              >
                                この年から外す
                              </button>
                            </div>
                          )}
                        </div>
                        <div className="flex shrink-0 flex-col gap-1.5 sm:flex-row">
                          <ToggleButton on={r.sent} label="送った" onClick={() => tick(r, "sent")} />
                          <ToggleButton on={r.received} label={goods ? "いただいた" : "届いた"} onClick={() => tick(r, "received")} />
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
                onClick={() => saveBook({ ...book, contacts: SEED_CONTACTS.map((c) => ({ ...c, id: newId("gc") })) }, "表の11件を取り込みました")}
              >
                表の11件を取り込む
              </Button>
            </div>
          )}
          {/* 第48便: 送る種類でしぼる → そのまま院内で書く送り先リストになる */}
          <div className="flex flex-wrap gap-2" role="group" aria-label="送る種類でしぼる">
            {([["all", "すべて"], ...GIFT_KINDS.map((k) => [k.id, `${KIND_LOOK[k.id].icon} ${k.label}`])] as [GiftKind | "all", string][]).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setListKind(k)}
                aria-pressed={listKind === k}
                className={`min-h-[40px] rounded-full px-4 text-sm active:scale-95 transition-transform ${listKind === k ? "bg-[#5F735D] font-semibold text-white" : "border border-gray-300 bg-white text-gray-700"}`}
              >
                {label}
              </button>
            ))}
          </div>
          {staffNames.length > 0 && (
            <label className="flex items-center gap-2 text-sm text-gray-700">
              院内の担当
              <select value={staffFilter} onChange={(e) => setStaffFilter(e.target.value)} className="h-9 rounded-md border border-gray-300 bg-white px-2 text-sm">
                <option value="">すべて</option>
                {staffNames.map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </select>
            </label>
          )}
          {listKind !== "all" &&
            (() => {
              const list = book.contacts
                .filter((c) => c.sends[listKind] && !c.archived)
                .sort((x, y) => (x.kana || x.org || x.name).localeCompare(y.kana || y.org || y.name, "ja"));
              const missing = list.filter((c) => !c.zip || !c.address).length;
              const title = `${giftKindLabel(listKind)} 送り先リスト`;
              return (
                <div className="rounded-xl border border-[#CCD8CA] bg-[#EFF3EE] p-3 space-y-2" data-gifts-list>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-gray-900">
                      📝 {giftKindLabel(listKind)}を送る方：{list.length}件
                    </p>
                    {list.length > 0 && (
                      <div className="flex flex-wrap gap-2">
                        <Button size="sm" className="min-h-[40px] active:scale-95 transition-transform" onClick={() => printList(list, title)}>
                          🖨 印刷
                        </Button>
                        <Button size="sm" variant="outline" className="min-h-[40px] bg-white active:scale-95 transition-transform" onClick={() => downloadList(list, title)}>
                          ⬇ 宛名印刷用ファイル
                        </Button>
                      </div>
                    )}
                  </div>
                  {missing > 0 && <p className="text-xs font-medium text-red-700">郵便番号か住所がない方が{missing}件あります。下の「直す」から入れられます。</p>}
                  {list.length === 0 && <p className="text-xs text-gray-600">まだいません。「直す」で、送る種類に印をつけてください。</p>}
                </div>
              );
            })()}
          <div className="flex flex-wrap items-center gap-2">
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="名前・会社・住所でさがす" className="h-9 max-w-xs text-sm" />
            {canManage && (
              <Button size="sm" variant="outline" onClick={() => setEditing(blankContact())}>
                ＋ 1件たす
              </Button>
            )}
          </div>


          <ul className="space-y-2">
            {book.contacts
              .filter((c) => listKind === "all" || (c.sends[listKind] && !c.archived))
              .filter((c) => !staffFilter || c.staffInCharge === staffFilter)
              .filter((c) => match(c) || (q.trim() && `${c.address}${c.memo}${c.whatFor}${c.staffInCharge}${c.past.map((x) => x.name).join("")}`.includes(q.trim())))
              .sort((a, b) => Number(a.archived) - Number(b.archived))
              .map((c) => {
                const last = lastYear(book.records, c.id, null, "sent");
                return (
                  <li key={c.id} className={`rounded-xl border bg-white p-3 ${c.archived ? "border-dashed border-gray-300 opacity-60" : "border-gray-200"}`}>
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-[11px] text-gray-500">{c.category}{c.archived ? "・今はおつきあいなし" : ""}</p>
                        <p className="font-medium text-gray-900">{addressee(c) || "（宛名なし）"}</p>
                        {c.whatFor && <p className="text-xs text-gray-700">{c.whatFor}</p>}
                        <p className="mt-0.5 flex flex-wrap gap-x-3 text-sm">
                          {c.tel && (
                            <a href={`tel:${c.tel.replace(/[^\d+]/g, "")}`} className="text-[#3C4F3D] underline underline-offset-2">
                              ☎ {c.tel}
                            </a>
                          )}
                          {c.mobile && (
                            <a href={`tel:${c.mobile.replace(/[^\d+]/g, "")}`} className="text-[#3C4F3D] underline underline-offset-2">
                              📱 {c.mobile}
                            </a>
                          )}
                          {c.email && (
                            <a href={`mailto:${c.email}`} className="text-[#3C4F3D] underline underline-offset-2">
                              ✉ {c.email}
                            </a>
                          )}
                        </p>
                        {c.howToContact && <p className="text-xs text-gray-700">連絡のしかた：{c.howToContact}</p>}
                        <p className="text-xs text-gray-600">
                          {c.zip && `〒${c.zip} `}
                          {c.address || "住所：まだありません"}
                        </p>
                        {c.past.length > 0 && (
                          <p className="text-[11px] text-gray-500">
                            前の担当：{c.past[0].name || c.past[0].dept}
                            {c.past[0].until && `（〜${c.past[0].until}）`}
                            {c.past.length > 1 && ` ほか${c.past.length - 1}人`}
                          </p>
                        )}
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
                        <span className={`rounded-full px-2 py-0.5 text-[11px] ${c.staffInCharge ? "bg-[#EFF3EE] font-medium text-[#3C4F3D]" : "bg-gray-100 text-gray-500"}`}>
                          院内の担当：{c.staffInCharge || "未定"}
                        </span>
                        {last && <span className="text-[11px] text-gray-500">最後に送った年：{last}</span>}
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
      {/* 第43便: 保存のようす（押したことが分かるように） */}
      {status !== "idle" && (
        <div className="fixed bottom-5 left-1/2 z-50 -translate-x-1/2" role="status" aria-live="polite" data-gift-status>
          {status === "saving" && (
            <span className="flex items-center gap-2 rounded-full bg-gray-800 px-4 py-2 text-sm text-white shadow-lg">
              <span className="h-3 w-3 animate-spin rounded-full border-2 border-white border-t-transparent" aria-hidden="true" />
              保存中…
            </span>
          )}
          {status === "saved" && <span className="rounded-full bg-[#5F735D] px-4 py-2 text-sm text-white shadow-lg">✓ {statusText}</span>}
          {status === "error" && (
            <span className="flex items-center gap-3 rounded-full bg-rose-700 px-4 py-2 text-sm text-white shadow-lg">
              {statusText}
              <button type="button" className="rounded-full bg-white/20 px-3 py-1 text-xs active:scale-95" onClick={() => (pendingRef.current ? void flush() : void load())}>
                もう一度
              </button>
            </span>
          )}
        </div>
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
      className={`min-h-[44px] min-w-[5.5rem] rounded-full px-3 text-sm font-medium transition-all active:scale-95 ${
        on ? "bg-[#5F735D] text-white" : "border border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
      }`}
    >
      {on ? `✓ ${label}` : label}
    </button>
  );
}
