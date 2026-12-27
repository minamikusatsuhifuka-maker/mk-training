// 第84便: 今日の格言（院長が登録した格言200件から、毎日1件）— サーバー専用
// - 日本時間の0時に切り替わる。同じ日は全員に同じ格言
// - 順番に1件ずつ進むので、200日のあいだ同じ格言は出ない
// - 管理画面で日付ごとに格言を指定できる（指定があればそれを優先）
// - 格言の本文・著者は変えない（quotes-data.ts のまま）
import { QUOTES, type Quote } from "@/lib/quotes-data";
import { serverGetContentRow } from "@/lib/content-store-server";

export const QUOTE_OVERRIDES_KEY = "quote_of_day_overrides";
export type QuoteOverrides = { byDate: Record<string, number>; updatedAt?: string; updatedBy?: string };

/** 日本時間の日付（YYYY-MM-DD） */
export function jstYmd(d = new Date()): string {
  return d.toLocaleDateString("sv-SE", { timeZone: "Asia/Tokyo" });
}

/** その日の順番どおりの1件（日本時間の日付で決まる） */
export function rotationQuote(ymd: string): Quote {
  const days = Math.floor(Date.parse(`${ymd}T00:00:00Z`) / 86400000);
  return QUOTES[((days % QUOTES.length) + QUOTES.length) % QUOTES.length];
}

export function normalizeOverrides(raw: unknown): QuoteOverrides {
  const r = (raw && typeof raw === "object" ? raw : {}) as Partial<QuoteOverrides>;
  const byDate: Record<string, number> = {};
  for (const [k, v] of Object.entries(r.byDate ?? {})) {
    if (/^\d{4}-\d{2}-\d{2}$/.test(k) && typeof v === "number" && QUOTES.some((q) => q.id === v)) byDate[k] = v;
  }
  return { byDate, updatedAt: r.updatedAt, updatedBy: r.updatedBy };
}

export async function loadOverrides(): Promise<QuoteOverrides> {
  const row = await serverGetContentRow(QUOTE_OVERRIDES_KEY);
  return normalizeOverrides(row?.data);
}

/** 今日の格言（指定があればそれ、無ければ順番どおり） */
export async function todayQuote(now = new Date()): Promise<{ date: string; quote: Quote; pinned: boolean }> {
  const date = jstYmd(now);
  const ov = await loadOverrides().catch(() => ({ byDate: {} }) as QuoteOverrides);
  const id = ov.byDate[date];
  const pinned = id ? QUOTES.find((q) => q.id === id) : undefined;
  return { date, quote: pinned ?? rotationQuote(date), pinned: !!pinned };
}
