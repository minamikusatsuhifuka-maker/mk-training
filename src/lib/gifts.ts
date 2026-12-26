import { normAddress, normEmail, normKana, normName, normTel, normText, normZip } from "@/lib/text-normalize";
// 第37便: 🎁 ごあいさつ・贈り物名簿（年賀状・暑中見舞い・お歳暮・お中元）
// 第39便（院長の決定）: 見る・直すのは、院長と「委任の設定」で「gifts」を任された人だけ（/api/gifts・/api/admin/gifts）。
// 保存先は content_store の gift_book（SERVER_ONLY_KEYS＝ふつうの読み書きAPIからは読めない）。
// 毎年つかう：名簿は1つ、記録は「年×種類×宛先」の1行ずつ。

export const GIFT_BOOK_KEY = "gift_book";

export const GIFT_KINDS = [
  { id: "nenga", label: "年賀状", gift: false },
  { id: "shochu", label: "暑中見舞い", gift: false },
  { id: "oseibo", label: "お歳暮", gift: true },
  { id: "ochugen", label: "お中元", gift: true },
] as const;
export type GiftKind = (typeof GIFT_KINDS)[number]["id"];
export const isGiftKind = (v: unknown): v is GiftKind => GIFT_KINDS.some((k) => k.id === v);
export const giftKindLabel = (k: GiftKind) => GIFT_KINDS.find((x) => x.id === k)?.label ?? k;
export const isGoods = (k: GiftKind) => GIFT_KINDS.find((x) => x.id === k)?.gift === true;

// 第49便: スタッフ以外で関わるすべての方の名簿に（区分を広げた。前の区分の値もそのまま使える）
export const GIFT_CATEGORIES = ["取引先・業者", "医療連携", "金融機関", "士業", "アチーブメント株式会社", "コンサル・経営", "団体・行政", "設備・保守", "取引先", "団体", "その他"] as const;

/** 第49便: 先方の前の担当（担当が変わったときに残す） */
export type PastPerson = { name: string; dept: string; until: string; memo: string };
export const HONORIFICS = ["様", "御中", "先生"] as const;

/**
 * 第66便: 敬称は自動でいちばん合うものにする
 * - お名前がある → 様（医療連携で、役職が院長・医師などのときは 先生）
 * - お名前がなく、会社・団体だけ → 御中
 * - 「先生」を選んだときだけ、そのまま（保存する値は "" か "先生" だけ）
 */
const DOCTOR_RE = /院長|副院長|理事長|医師|ドクター|Dr\.?|先生|教授/i;
export function honorificOf(c: Pick<GiftContact, "name" | "org" | "honorific" | "category" | "dept">): string {
  if (c.name) {
    if (c.honorific === "先生") return "先生";
    if (c.category === "医療連携" && DOCTOR_RE.test(c.dept)) return "先生";
    return "様";
  }
  return c.org ? "御中" : "";
}

export type GiftContact = {
  id: string;
  category: string;
  org: string;
  name: string;
  honorific: string;
  dept: string;
  zip: string;
  address: string;
  tel: string;
  mobile: string;
  email: string;
  kana: string;
  cardDate: string; // 名刺をもらった日 YYYY-MM-DD
  memo: string;
  sends: Record<GiftKind, boolean>;
  archived: boolean; // 今はおつきあいがない（名簿には残す）
  // 第49便
  whatFor: string; // どんなことでお世話になっている方か（例：薬の卸・注文）
  howToContact: string; // 連絡のしかた（例：注文はFAX、急ぎは携帯）
  staffInCharge: string; // 院内の担当（スタッフ名簿の名前）
  past: PastPerson[]; // 先方の前の担当
};

export type GiftRecord = {
  id: string;
  year: number;
  kind: GiftKind;
  contactId: string;
  sent: boolean;
  received: boolean; // 届いた・いただいた
  item: string; // 品物（お歳暮・お中元）
  amount: number | null; // 金額（円）
  memo: string; // 喪中など
};

/** 第47便: 注文に使うサイト（お歳暮・お中元はサイトから直接送っている） */
export type GiftShop = { id: string; kind: GiftKind; label: string; url: string };

export type GiftBook = { contacts: GiftContact[]; records: GiftRecord[]; shops: GiftShop[]; updatedAt: string; updatedBy: string };

/** https:// のアドレスだけ通す（それ以外は空） */
export function safeShopUrl(v: unknown): string {
  const t = typeof v === "string" ? v.trim().slice(0, 1000) : "";
  try {
    const u = new URL(t);
    return u.protocol === "https:" ? u.toString() : "";
  } catch {
    return "";
  }
}

export function normalizeShop(v: unknown): GiftShop | null {
  if (!v || typeof v !== "object") return null;
  const o = v as Record<string, unknown>;
  const id = str(o.id, 40);
  const url = safeShopUrl(o.url);
  if (!id || !url || !isGiftKind(o.kind)) return null;
  return { id, kind: o.kind, label: str(o.label, 40).trim() || new URL(url).hostname, url };
}

const str = (v: unknown, max = 300) => (typeof v === "string" ? v.slice(0, max) : "");

export function emptySends(): Record<GiftKind, boolean> {
  return { nenga: false, shochu: false, oseibo: false, ochugen: false };
}

export function newId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
}

export function normalizeContact(v: unknown): GiftContact | null {
  if (!v || typeof v !== "object") return null;
  const o = v as Record<string, unknown>;
  const id = str(o.id, 40);
  if (!id) return null;
  const s = (o.sends ?? {}) as Record<string, unknown>;
  const sends = emptySends();
  for (const k of GIFT_KINDS) sends[k.id] = s[k.id] === true;
  return {
    id,
    category: str(o.category, 30),
    // 第59便: 入れ方にかかわらず同じ形にそろえる（text-normalize）
    org: normText(str(o.org, 120)),
    name: normName(str(o.name, 60)),
    honorific: str(o.honorific, 10) === "先生" ? "先生" : "",
    dept: normText(str(o.dept, 120)),
    zip: normZip(str(o.zip, 10)),
    address: normAddress(str(o.address, 300)),
    tel: normTel(str(o.tel, 30)),
    mobile: normTel(str(o.mobile, 30)),
    email: normEmail(str(o.email, 120)),
    kana: normKana(str(o.kana, 60)),
    cardDate: /^\d{4}-\d{2}-\d{2}$/.test(str(o.cardDate, 10)) ? str(o.cardDate, 10) : "",
    memo: str(o.memo, 1000),
    sends,
    archived: o.archived === true,
    whatFor: str(o.whatFor, 200),
    howToContact: str(o.howToContact, 300),
    staffInCharge: str(o.staffInCharge, 60),
    past: (Array.isArray(o.past) ? o.past : [])
      .map((x) => {
        const q = (x && typeof x === "object" ? x : {}) as Record<string, unknown>;
        return { name: normName(str(q.name, 60)), dept: normText(str(q.dept, 120)), until: /^\d{4}-\d{2}-\d{2}$/.test(str(q.until, 10)) ? str(q.until, 10) : "", memo: str(q.memo, 300) };
      })
      .filter((x) => x.name || x.dept)
      .slice(0, 30),
  };
}

export function normalizeRecord(v: unknown): GiftRecord | null {
  if (!v || typeof v !== "object") return null;
  const o = v as Record<string, unknown>;
  const id = str(o.id, 40);
  const year = typeof o.year === "number" && o.year >= 2000 && o.year <= 2100 ? Math.round(o.year) : 0;
  if (!id || !year || !isGiftKind(o.kind) || !str(o.contactId, 40)) return null;
  const amount = typeof o.amount === "number" && Number.isFinite(o.amount) && o.amount >= 0 ? Math.round(o.amount) : null;
  return {
    id,
    year,
    kind: o.kind,
    contactId: str(o.contactId, 40),
    sent: o.sent === true,
    received: o.received === true,
    item: str(o.item, 200),
    amount,
    memo: str(o.memo, 500),
  };
}

export function normalizeBook(v: unknown): GiftBook {
  const o = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  const contacts = (Array.isArray(o.contacts) ? o.contacts : []).map(normalizeContact).filter((c): c is GiftContact => !!c).slice(0, 1000);
  const records = (Array.isArray(o.records) ? o.records : []).map(normalizeRecord).filter((r): r is GiftRecord => !!r).slice(0, 20000);
  const shops = (Array.isArray(o.shops) ? o.shops : []).map(normalizeShop).filter((x): x is GiftShop => !!x).slice(0, 20);
  return { contacts, records, shops, updatedAt: str(o.updatedAt, 40), updatedBy: str(o.updatedBy, 120) };
}

/** 第60便: 保存されている名簿の表記が、そろえた形とちがうか（ちがえば、読んだときに自動でそろえて保存し直す） */
const TIDY_FIELDS = ["name", "kana", "org", "dept", "zip", "address", "tel", "mobile", "email", "honorific"] as const;
export function bookNeedsTidy(raw: unknown, book: GiftBook): boolean {
  const list = raw && typeof raw === "object" && Array.isArray((raw as { contacts?: unknown }).contacts) ? ((raw as { contacts: unknown[] }).contacts as Record<string, unknown>[]) : [];
  const byId = new Map(book.contacts.map((c) => [c.id, c]));
  return list.some((r) => {
    const c = r && typeof r.id === "string" ? byId.get(r.id) : undefined;
    if (!c) return false;
    if (TIDY_FIELDS.some((f) => typeof r[f] === "string" && r[f] !== c[f])) return true;
    const past = Array.isArray(r.past) ? (r.past as Record<string, unknown>[]) : [];
    return past.some((p, i) => c.past[i] && ((typeof p?.name === "string" && p.name !== c.past[i].name) || (typeof p?.dept === "string" && p.dept !== c.past[i].dept)));
  });
}

/** 宛名（会社名・お名前・敬称） */
export function addressee(c: GiftContact): string {
  const who = c.name ? `${c.name} ${honorificOf(c)}` : c.org ? "御中" : "";
  return [c.org, c.dept, who].filter(Boolean).join(" ");
}

/** その宛先に、その種類を最後に送った年・届いた年 */
export function lastYear(records: GiftRecord[], contactId: string, kind: GiftKind | null, field: "sent" | "received"): number | null {
  let y: number | null = null;
  for (const r of records) if (r.contactId === contactId && (!kind || r.kind === kind) && r[field] && (y === null || r.year > y)) y = r.year;
  return y;
}

/** 名簿の「送る」がついている人の分だけ、その年・種類の行をつくる（すでにある人は足さない） */
export function rowsToAdd(book: GiftBook, year: number, kind: GiftKind): GiftRecord[] {
  const have = new Set(book.records.filter((r) => r.year === year && r.kind === kind).map((r) => r.contactId));
  return book.contacts
    .filter((c) => !c.archived && c.sends[kind] && !have.has(c.id))
    .map((c) => ({ id: newId("gr"), year, kind, contactId: c.id, sent: false, received: false, item: "", amount: null, memo: "" }));
}

/** 2026-12-24 に院長と作った表の11件（はじめて開いたときに取り込める） */
export const SEED_CONTACTS: Omit<GiftContact, "id">[] = [
  ["金融機関", "滋賀銀行", "", "御中", "", "", "", "", "支店名・担当者名を確認"],
  ["コンサル・経営", "", "長谷川", "様", "コンサルタント", "", "", "", "下のお名前・会社名を確認"],
  ["取引先", "クレドメディカル", "都筑", "様", "", "532-0011", "大阪府大阪市淀川区西中島5丁目9番5号 NLC新大阪ビル", "", "住所はネットで調べたもの。名刺で確認"],
  ["取引先", "クレドメディカル", "神前", "様", "事務長代行", "532-0011", "大阪府大阪市淀川区西中島5丁目9番5号 NLC新大阪ビル", "", "住所はネットで調べたもの。名刺で確認"],
  ["医療連携", "スズキ調剤薬局 野路店", "", "御中", "", "", "", "", ""],
  ["団体", "MAF事務局", "", "御中", "", "", "", "", ""],
  ["コンサル・経営", "アチーブメント株式会社", "奈良輪", "様", "", "135-0063", "東京都江東区有明3丁目7番18号", "03-6858-0311", "住所はネットで調べたもの（本社）。名刺で確認"],
  ["医療連携", "湖西形成外科", "", "御中", "", "520-0242", "滋賀県大津市本堅田6丁目20-25", "077-574-1233", "院長名で送るか確認。住所・電話はネットで調べたもの"],
  ["士業", "", "会計士", "様", "", "", "", "", "お名前・事務所名を確認"],
  ["士業", "", "社労士", "様", "", "", "", "", "お名前・事務所名を確認"],
  ["取引先", "スズケン", "塩田", "様", "", "", "", "", "支店名を確認"],
].map(([category, org, name, honorific, dept, zip, address, tel, memo]) => ({
  category,
  org,
  name,
  honorific,
  dept,
  zip,
  address,
  tel,
  mobile: "",
  email: "",
  kana: "",
  cardDate: "",
  memo,
  sends: { nenga: true, shochu: true, oseibo: false, ochugen: false },
  archived: false,
  whatFor: "",
  howToContact: "",
  staffInCharge: "",
  past: [],
}));

/** 第49便: 先方の担当が変わった — 今の方を「前の担当」に移し、新しい方を入れる欄を空ける（会社の電話・住所はそのまま） */
export function handOver(c: GiftContact, today: string): GiftContact {
  if (!c.name && !c.dept) return c;
  return {
    ...c,
    past: [{ name: c.name, dept: c.dept, until: today, memo: [c.mobile, c.email].filter(Boolean).join(" ") }, ...c.past].slice(0, 30),
    name: "",
    kana: "",
    dept: "",
    mobile: "",
    email: "",
    cardDate: "",
  };
}

// ─── 第47便: 年賀状などの「送り先リスト」をつくる（印刷・宛名印刷ソフト用のファイル） ───

/** その年・種類で送る方（記録の行がある人＋名簿で印がついている人。おつきあいのない人は外す）。会社・お名前の順 */
export function listFor(book: GiftBook, year: number, kind: GiftKind): GiftContact[] {
  const ids = new Set(book.records.filter((r) => r.year === year && r.kind === kind).map((r) => r.contactId));
  for (const c of book.contacts) if (c.sends[kind]) ids.add(c.id);
  return book.contacts
    .filter((c) => ids.has(c.id) && !c.archived)
    .sort((a, b) => (a.kana || a.org || a.name).localeCompare(b.kana || b.org || b.name, "ja"));
}

const csvCell = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);

/** 宛名印刷ソフト（はがきデザインキット・筆まめ など）に読み込める表（Excelでも開ける） */
export function listCsv(list: GiftContact[]): string {
  const head = ["郵便番号", "住所", "会社名", "部署・役職", "氏名", "敬称", "電話", "メモ"];
  const rows = list.map((c) => [
    c.zip,
    c.address,
    c.org,
    c.dept,
    c.name,
    honorificOf(c),
    c.tel,
    c.memo.replace(/\s+/g, " "),
  ]);
  return "\uFEFF" + [head, ...rows].map((r) => r.map(csvCell).join(",")).join("\r\n") + "\r\n";
}

const esc = (v: string) => v.replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[ch]!);

/** 印刷用の送り先リスト（A4・チェック欄つき） */
export function listPrintHtml(list: GiftContact[], title: string): string {
  const rows = list
    .map(
      (c, i) => `<tr><td class="n">${i + 1}</td><td>${esc(addressee(c))}</td><td class="z">${c.zip ? "〒" + esc(c.zip) : '<span class="miss">未登録</span>'}</td><td>${
        c.address ? esc(c.address) : '<span class="miss">住所 未登録</span>'
      }</td><td class="c">□</td></tr>`,
    )
    .join("");
  return `<!doctype html><html lang="ja"><head><meta charset="utf-8"><title>${esc(title)}</title><style>
@page{size:A4;margin:14mm}body{font-family:"Hiragino Sans","Noto Sans JP",sans-serif;color:#222;font-size:11pt}
h1{font-size:15pt;margin:0 0 4px}p{margin:0 0 10px;font-size:9.5pt;color:#555}
table{width:100%;border-collapse:collapse}th,td{border:1px solid #999;padding:5px 6px;vertical-align:top}
th{background:#eee;font-size:9.5pt}.n{width:2em;text-align:right}.z{white-space:nowrap}.c{width:3em;text-align:center;font-size:13pt}.miss{color:#b00}
tr{page-break-inside:avoid}</style></head><body><h1>${esc(title)}</h1><p>${list.length}件・済んだら□に✓</p>
<table><thead><tr><th>#</th><th>宛名</th><th>郵便番号</th><th>住所</th><th>済</th></tr></thead><tbody>${rows}</tbody></table></body></html>`;
}
