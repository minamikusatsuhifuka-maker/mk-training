// 第153便: 🗓️ 休診日の段取り（院内アプリ「休診日の段取り」をポータルにまとめる・院長の決定 2026-12-30）
// - 📅 予定：休診日の来院・工事・点検・納品など（時刻・関係先・立ち会いが要る人数）
// - 🙋 立ち会い・出勤：スタッフが希望を出す → 担当（管理者・任された人）が決める → 本人に通知
// - 📇 関係先：関係先の名簿（gift_book）から、仕事に要るところだけをスタッフ全員に見せる
//   （住所・年賀状・お歳暮・メモ・先方の前の担当は、これまでどおり担当だけ）
// 保存先は content_store の kyushin_plan（サーバー専用キー。読み書きは /api/kyushin だけ）

export const KYUSHIN_KEY = "kyushin_plan";
export const KYUSHIN_ITEM_KEY = "kyushin";

export const KYUSHIN_KINDS = [
  { id: "visit", label: "🚪 来院・打ち合わせ" },
  { id: "work", label: "🛠️ 工事・修理" },
  { id: "check", label: "🔍 点検・保守" },
  { id: "delivery", label: "📦 納品・搬入" },
  { id: "staff", label: "🧹 院内の作業" },
  { id: "other", label: "📝 そのほか" },
] as const;
export type KyushinKind = (typeof KYUSHIN_KINDS)[number]["id"];
export const kindLabel = (k: string) => KYUSHIN_KINDS.find((x) => x.id === k)?.label ?? "📝 そのほか";

export type KyushinWish = { userId: string; name: string; at: string; note: string };
export type KyushinEvent = {
  id: string;
  date: string; // YYYY-MM-DD
  start: string; // HH:MM（空＝時刻なし）
  end: string;
  kind: KyushinKind;
  title: string;
  contactId: string; // 関係先の名簿の id（空＝なし）
  need: number; // 立ち会い・出勤が要る人数（0＝要らない）
  note: string; // 持ち物・注意など
  wishes: KyushinWish[];
  assigned: { userId: string; name: string }[];
  createdBy: string;
  updatedAt: string;
};
export type KyushinPlan = { events: KyushinEvent[]; updatedAt: string };

/** スタッフに見せる関係先（仕事に要るところだけ） */
export type PublicContact = {
  id: string;
  category: string;
  org: string;
  name: string;
  dept: string;
  tel: string;
  mobile: string;
  email: string;
  whatFor: string;
  howToContact: string;
  staffInCharge: string;
};

const str = (v: unknown, max = 300) => (typeof v === "string" ? v.slice(0, max).trim() : "");
const ymd = (v: unknown) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : "");
const hm = (v: unknown) => (typeof v === "string" && /^\d{2}:\d{2}$/.test(v) ? v : "");

export function newKyushinId(): string {
  return `ky_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
}

export function normalizeEvent(v: unknown): KyushinEvent | null {
  if (!v || typeof v !== "object") return null;
  const o = v as Record<string, unknown>;
  const id = str(o.id, 40);
  const date = ymd(o.date);
  if (!id || !date) return null;
  const kind = (KYUSHIN_KINDS.some((k) => k.id === o.kind) ? o.kind : "other") as KyushinKind;
  const people = (a: unknown) =>
    (Array.isArray(a) ? a : [])
      .map((x) => (x && typeof x === "object" ? (x as Record<string, unknown>) : null))
      .filter((x): x is Record<string, unknown> => !!x && typeof x.userId === "string" && !!x.userId);
  return {
    id,
    date,
    start: hm(o.start),
    end: hm(o.end),
    kind,
    title: str(o.title, 80) || kindLabel(kind).replace(/^\S+\s/, ""),
    contactId: str(o.contactId, 40),
    need: Math.max(0, Math.min(20, Math.round(Number(o.need) || 0))),
    note: str(o.note, 1000),
    wishes: people(o.wishes).map((x) => ({ userId: String(x.userId), name: str(x.name, 40), at: str(x.at, 40), note: str(x.note, 120) })),
    assigned: people(o.assigned).map((x) => ({ userId: String(x.userId), name: str(x.name, 40) })),
    createdBy: str(o.createdBy, 120),
    updatedAt: str(o.updatedAt, 40),
  };
}

export function normalizePlan(v: unknown): KyushinPlan {
  const o = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  const events = (Array.isArray(o.events) ? o.events : []).map(normalizeEvent).filter((e): e is KyushinEvent => !!e);
  events.sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start));
  return { events, updatedAt: str(o.updatedAt, 40) };
}

/** 日曜・年末年始（12/30〜1/3）は休診日の目印を出す（祝日・曜日ごとの休診は院内カレンダーで確かめる） */
const weekday = (date: string) => new Date(Date.UTC(Number(date.slice(0, 4)), Number(date.slice(5, 7)) - 1, Number(date.slice(8, 10)))).getUTCDay();

export function looksClosed(date: string): boolean {
  if (!ymd(date)) return false;
  const md = date.slice(5);
  return weekday(date) === 0 || md >= "12-30" || md <= "01-03";
}

export function dateLabel(date: string): string {
  if (!ymd(date)) return date;
  return `${Number(date.slice(5, 7))}/${Number(date.slice(8, 10))}（${"日月火水木金土"[weekday(date)]}）`;
}
