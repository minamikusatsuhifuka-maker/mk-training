// 第37便: 🎁 ごあいさつ・贈り物名簿（年賀状・暑中見舞い・お歳暮・お中元）
// 第38便（院長の決定）: 見る・「送った」「届いた」を押すのはスタッフ全員（/api/gifts）。
// 名簿を直す・行をつくる・品物と金額は、院長と「委任の設定」で「gifts」を任された人だけ（/api/admin/gifts）。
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

export const GIFT_CATEGORIES = ["金融機関", "コンサル・経営", "取引先", "医療連携", "団体", "士業", "その他"] as const;
export const HONORIFICS = ["様", "御中", "先生"] as const;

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

export type GiftBook = { contacts: GiftContact[]; records: GiftRecord[]; updatedAt: string; updatedBy: string };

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
    org: str(o.org, 120),
    name: str(o.name, 60),
    honorific: str(o.honorific, 10),
    dept: str(o.dept, 120),
    zip: str(o.zip, 10),
    address: str(o.address, 300),
    tel: str(o.tel, 30),
    mobile: str(o.mobile, 30),
    email: str(o.email, 120),
    kana: str(o.kana, 60),
    cardDate: /^\d{4}-\d{2}-\d{2}$/.test(str(o.cardDate, 10)) ? str(o.cardDate, 10) : "",
    memo: str(o.memo, 1000),
    sends,
    archived: o.archived === true,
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
  return { contacts, records, updatedAt: str(o.updatedAt, 40), updatedBy: str(o.updatedBy, 120) };
}

/** 宛名（会社名・お名前・敬称） */
export function addressee(c: GiftContact): string {
  const who = c.name ? `${c.name} ${c.honorific || "様"}` : c.org ? c.honorific || "御中" : "";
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
}));
