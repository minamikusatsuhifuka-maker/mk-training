"use client";

// 第38便→第49便: 📇 関係先の名簿（スタッフ以外で関わる方すべて。年賀状・お歳暮などの記録も）
// - 見る・「送った」「届いた」を押す：ログインしているスタッフ全員
// - 名簿を直す・その年の行をつくる・品物と金額：院長と任された人（canManage・サーバーでも判定）
// 画面の作り：いちばん上で種類（年賀状・暑中見舞い・お歳暮・お中元）を大きく選ぶ → 年 → 進み具合 → 1件ずつのカード
import { useCallback, useEffect, useRef, useState } from "react";
import { loadStaffMembers } from "@/lib/staff-tasks";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ContactForm } from "@/components/gifts/GiftContactForm";
import { GiftsEquipment, KyushinVendorImport } from "@/components/gifts/GiftsExtras";
import {
  GIFT_KINDS,
  SEED_CONTACTS,
  addressee,
  emptySends,
  giftKindLabel,
  isGoods,
  lastYear,
  newId,
  listCsv,
  listPrintHtml,
  honorificOf,
  normalizeContact,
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
    honorific: "",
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
    staffVisible: false,
    legacyId: "",
  };
}

export function GiftsBoard() {
  const [book, setBook] = useState<GiftBook | null>(null);
  const [canManage, setCanManage] = useState(false);
  // 第51便: 名簿と記録を1つの画面に（種類を選ぶと、その年の「送った・届いた」を名簿のカードでつける）
  const [year, setYear] = useState(() => currentYearFor(seasonKind()));
  const [onlyTodo, setOnlyTodo] = useState(false);
  // 第61便: 保存した方のカードへ移動して、少しのあいだ色をつける（足した方が見つからない、をなくす）
  const [flashId, setFlashId] = useState("");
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

  /** 名簿から消す（その方の記録もいっしょに消す） */
  const removeContact = (c: GiftContact) => {
    if (!book) return;
    const n = book.records.filter((r) => r.contactId === c.id).length;
    if (!window.confirm(`${addressee(c) || "この方"} を名簿から消しますか？${n ? `\n送った記録 ${n}件も消えます。` : ""}\nおつきあいが一時的にないだけなら「今はおつきあいなし」のチェックをおすすめします。`)) return;
    commit({ ...book, contacts: book.contacts.filter((x) => x.id !== c.id), records: book.records.filter((r) => r.contactId !== c.id) }, "名簿から消しました");
    setEditing(null);
  };

  /** 名簿の1件を保存 */
  const saveContact = (raw: GiftContact) => {
    if (!book) return;
    // 第59便: 保存する前に表記をそろえる（全角/半角・スペース・ハイフン）
    const c = normalizeContact(raw) ?? raw;
    const exists = book.contacts.some((x) => x.id === c.id);
    const next: GiftBook = { ...book, contacts: exists ? book.contacts.map((x) => (x.id === c.id ? c : x)) : [...book.contacts, c] };
    commit(next, exists ? "直しました" : "名簿に足しました");
    setEditing(null);
    // しぼり込みで隠れてしまうときは、しぼり込みを外して見えるようにする
    if (listKind !== "all" && !(c.sends[listKind] && !c.archived)) setListKind("all");
    if (staffFilter && c.staffInCharge !== staffFilter) setStaffFilter("");
    setOnlyTodo(false);
    setQ("");
    setFlashId(c.id);
  };

  useEffect(() => {
    if (!flashId) return;
    const t1 = setTimeout(() => document.querySelector(`[data-contact-id="${flashId}"]`)?.scrollIntoView({ behavior: "smooth", block: "center" }), 80);
    const t2 = setTimeout(() => setFlashId(""), 3000);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [flashId]);

  // 直す欄を開いたら、その欄までスクロール
  useEffect(() => {
    if (!editing) return;
    const t = setTimeout(() => document.querySelector("[data-gift-contact-form]")?.scrollIntoView({ behavior: "smooth", block: "center" }), 50);
    return () => clearTimeout(t);
  }, [editing]);

  if (!book) return <div className="p-4 text-sm text-gray-600">{msg || "読み込み中…"}</div>;

  const k: GiftKind | null = listKind === "all" ? null : listKind;
  const goods = k ? isGoods(k) : false;
  const recOf = (cid: string) => (k ? book.records.find((r) => r.year === year && r.kind === k && r.contactId === cid) : undefined);
  /** その年・種類の「送った」「届いた」（行がなければ、ここでつくる） */
  const tickFor = (c: GiftContact, field: "sent" | "received") => {
    if (!k) return;
    const r = recOf(c.id);
    if (r) return tick(r, field);
    const nr: GiftRecord = { id: newId("gr"), year, kind: k, contactId: c.id, sent: false, received: false, item: "", amount: null, memo: "", [field]: true };
    commit({ ...book, records: [...book.records, nr] }, field === "sent" ? "「送った」にしました" : goods ? "「いただいた」にしました" : "「届いた」にしました");
  };
  // 第63便: 何でもさがせる（会社・お名前・ふりがな・部署・区分・住所・電話・メール・メモ・院内の担当・前の担当）
  //   全角/半角・ひらがな/カタカナ・スペース・ハイフンのちがいは気にしない
  const fold = (v: string) =>
    v
      .normalize("NFKC")
      .toLowerCase()
      .replace(/[\u3041-\u3096]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) + 0x60))
      .replace(/[\s\u3000\-‐‑–—―−ー]/g, "");
  const qf = fold(q);
  const match = (c: GiftContact) =>
    !qf ||
    fold(
      [c.org, c.dept, c.name, c.kana, c.category, c.address, c.zip, c.tel, c.mobile, c.email, c.memo, c.whatFor, c.howToContact, c.staffInCharge, ...c.past.map((x) => `${x.name}${x.dept}`)].join(" ")
    ).includes(qf);
  const pickKind = (v: GiftKind | "all") => {
    setListKind(v);
    if (v !== "all") setYear(currentYearFor(v));
    setOnlyTodo(false);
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

      {(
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
          {/* 第63便: さがす（いちばん上・何でも当たる） */}
          <div className="relative">
            <Input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="🔎 さがす（会社・お名前・ふりがな・電話・住所・院内の担当など）"
              aria-label="名簿をさがす"
              className="h-11 w-full text-base"
            />
            {qf && (
              <p className="mt-1 text-xs text-gray-600">
                「{q.trim()}」で {book.contacts.filter((c) => match(c)).length}件
                <button type="button" onClick={() => setQ("")} className="ml-2 underline underline-offset-2">
                  消す
                </button>
              </p>
            )}
          </div>
          {/* 第48便: 送る種類でしぼる → そのまま院内で書く送り先リストになる */}
          <div className="flex flex-wrap gap-2" role="group" aria-label="送る種類でしぼる">
            {([["all", "すべて"], ...GIFT_KINDS.map((k) => [k.id, `${KIND_LOOK[k.id].icon} ${k.label}`])] as [GiftKind | "all", string][]).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => pickKind(k)}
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
                  {/* 第51便: 年を選ぶ・進み具合（名簿のカードで「送った・届いた」をつける） */}
                  <div className="flex flex-wrap items-center gap-2">
                    <button type="button" onClick={() => setYear((y) => y - 1)} className="h-9 w-9 rounded-full border border-gray-300 bg-white text-gray-700" aria-label="前の年">
                      ‹
                    </button>
                    <span className="min-w-[9em] text-center font-semibold text-gray-900">
                      {year}年の{giftKindLabel(listKind)}
                    </span>
                    <button type="button" onClick={() => setYear((y) => y + 1)} className="h-9 w-9 rounded-full border border-gray-300 bg-white text-gray-700" aria-label="次の年">
                      ›
                    </button>
                    {year !== currentYearFor(listKind) && (
                      <button type="button" onClick={() => setYear(currentYearFor(listKind))} className="text-xs text-gray-600 underline underline-offset-2">
                        今年の分へ
                      </button>
                    )}
                  </div>
                  {list.length > 0 &&
                    (() => {
                      const done = list.filter((c) => recOf(c.id)?.sent).length;
                      const got = list.filter((c) => recOf(c.id)?.received).length;
                      return (
                        <>
                          <div className="flex flex-wrap justify-between gap-2 text-xs text-gray-700">
                            <span>
                              送った <b className="text-base">{done}</b> / {list.length}件
                            </span>
                            <span>
                              {goods ? "いただいた" : "届いた"} {got}件
                            </span>
                          </div>
                          <div className="h-2.5 rounded-full bg-white" aria-hidden="true">
                            <div className="h-2.5 rounded-full bg-[#5F735D] transition-all" style={{ width: `${Math.round((done / list.length) * 100)}%` }} />
                          </div>
                          <label className="inline-flex items-center gap-2 text-xs text-gray-700">
                            <input type="checkbox" className="h-4 w-4" checked={onlyTodo} onChange={(e) => setOnlyTodo(e.target.checked)} />
                            まだ送っていない方だけ出す
                          </label>
                        </>
                      );
                    })()}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#CCD8CA] pt-2">
                    <p className="text-sm font-semibold text-gray-900">
                      📝 送り先リスト：{list.length}件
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
          {/* 第47便: 注文サイトへのリンク（お歳暮・お中元はサイトから直接送る） */}
          {k && goods && (book.shops.some((x) => x.kind === k) || canManage) && (
            <div className="rounded-xl border border-gray-200 bg-white p-3 space-y-2" data-gifts-shops>
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-semibold text-gray-900">🛒 {giftKindLabel(k)}を注文するサイト</p>
                {canManage && (
                  <button type="button" onClick={() => setShopEdit((v) => !v)} className="text-xs text-[#5F735D] underline underline-offset-2">
                    {shopEdit ? "閉じる" : "✏️ リンクを足す・直す"}
                  </button>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                {book.shops
                  .filter((x) => x.kind === k)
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
                {!book.shops.some((x) => x.kind === k) && !shopEdit && (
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
                    commit({ ...book, shops: [...book.shops, { id: newId("gs"), kind: k, label, url }] }, "リンクを足しました");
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

          <div className="flex flex-wrap items-center gap-2">
            {canManage && (
              <Button size="sm" variant="outline" onClick={() => setEditing(k ? { ...blankContact(), sends: { ...emptySends(), [k]: true } } : blankContact())}>
                ＋ 1件たす
              </Button>
            )}
          </div>


          <ul className="space-y-2">
            {book.contacts
              .filter((c) => listKind === "all" || (c.sends[listKind] && !c.archived))
              .filter((c) => !staffFilter || c.staffInCharge === staffFilter)
              .filter((c) => !onlyTodo || !k || !recOf(c.id)?.sent)
              .filter((c) => match(c))
              // 第61便: 五十音順（ふりがな→会社名→お名前）。今はおつきあいのない方は下
              .sort((a, b) => Number(a.archived) - Number(b.archived) || (a.kana || a.org || a.name).localeCompare(b.kana || b.org || b.name, "ja"))
              .map((c) => {
                const last = lastYear(book.records, c.id, null, "sent");
                return (
                  <li
                    key={c.id}
                    data-contact-id={c.id}
                    className={`rounded-xl border bg-white p-3 transition-shadow ${c.archived ? "border-dashed border-gray-300 opacity-60" : "border-gray-200"} ${flashId === c.id ? "ring-4 ring-[#9FBF9A]" : ""}`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        {/* 第63便: 名刺と同じ並び（1段目 会社名／2段目 部署・役職／3段目 お名前）。区分は小さな札に */}
                        <div className="flex flex-wrap items-center gap-1">
                          {c.category && <span className="rounded-full bg-gray-100 px-2 py-0.5 text-[11px] text-gray-600">{c.category}</span>}
                          {c.archived && <span className="rounded-full bg-gray-100 px-2 py-0.5 text-[11px] text-gray-500">今はおつきあいなし</span>}
                        </div>
                        {c.org && (
                          <p className="mt-1 text-base font-semibold leading-snug text-gray-900">
                            {c.org}
                            {!c.name && <span className="ml-1 text-sm font-normal text-gray-700">御中</span>}
                          </p>
                        )}
                        {c.dept && <p className="text-xs text-gray-600">{c.dept}</p>}
                        {c.name ? (
                          <p className={c.org ? "text-sm text-gray-900" : "mt-1 text-base font-semibold text-gray-900"}>
                            {c.name} {honorificOf(c)}
                            {c.kana && <span className="ml-2 text-[11px] text-gray-500">{c.kana}</span>}
                          </p>
                        ) : (
                          !c.org && <p className="mt-1 text-sm text-gray-500">（宛名なし）</p>
                        )}
                        {c.whatFor && <p className="mt-0.5 text-xs text-gray-700">{c.whatFor}</p>}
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
                    {/* 第51便: 種類を選んでいるときは、その年の「送った・届いた」をここでつける */}
                    {k &&
                      (() => {
                        const r = recOf(c.id);
                        return (
                          <div className="mt-2 border-t border-gray-100 pt-2" data-gift-tick>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-xs text-gray-600">
                                {year}年の{giftKindLabel(k)}：
                              </span>
                              <ToggleButton on={!!r?.sent} label="送った" onClick={() => tickFor(c, "sent")} />
                              <ToggleButton on={!!r?.received} label={goods ? "いただいた" : "届いた"} onClick={() => tickFor(c, "received")} />
                            </div>
                            {r && canManage && (
                              <div className={`mt-2 grid gap-2 ${goods ? "sm:grid-cols-3" : ""}`}>
                                {goods && (
                                  <Input value={r.item} placeholder="品物" onChange={(e) => setLocal(r.id, { item: e.target.value })} onBlur={() => void saveBook(book, "保存しました")} className="h-9 text-sm" />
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
                                <Input value={r.memo} placeholder="メモ（喪中など）" onChange={(e) => setLocal(r.id, { memo: e.target.value })} onBlur={() => void saveBook(book, "保存しました")} className="h-9 text-sm" />
                              </div>
                            )}
                          </div>
                        );
                      })()}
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
      {canManage && <GiftsEquipment book={book} commit={commit} staffNames={staffNames} />}
      {canManage && <KyushinVendorImport onDone={() => void load()} />}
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
