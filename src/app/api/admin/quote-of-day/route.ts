// 第84便: 今日の格言の指定（院長のみ）
//   GET → { overrides, quotes(id・本文・著者), schedule(今日から14日分の予定) }
//   PUT { date, id|null } → その日の格言を指定／指定をやめる
import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { serverPutContentRow } from "@/lib/content-store-server";
import { QUOTES } from "@/lib/quotes-data";
import { QUOTE_OVERRIDES_KEY, jstYmd, loadOverrides, rotationQuote } from "@/lib/quote-of-day-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function view() {
  const overrides = await loadOverrides();
  const today = jstYmd();
  const schedule = Array.from({ length: 14 }, (_, i) => {
    const d = new Date(Date.parse(`${today}T12:00:00+09:00`) + i * 86400000);
    const date = jstYmd(d);
    const id = overrides.byDate[date] ?? rotationQuote(date).id;
    return { date, id, pinned: !!overrides.byDate[date] };
  });
  return { overrides, quotes: QUOTES.map((q) => ({ id: q.id, text: q.text, author: q.author })), schedule };
}

export async function GET() {
  const g = await requireAdmin();
  if (g.response) return g.response;
  return NextResponse.json(await view(), { headers: { "Cache-Control": "no-store" } });
}

export async function PUT(req: Request) {
  const g = await requireAdmin();
  if (g.response) return g.response;
  const body = (await req.json().catch(() => null)) as { date?: unknown; id?: unknown } | null;
  const date = typeof body?.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(body.date) ? body.date : null;
  if (!date) return NextResponse.json({ error: "日付が正しくありません" }, { status: 400 });
  const ov = await loadOverrides();
  if (body?.id === null) delete ov.byDate[date];
  else if (typeof body?.id === "number" && QUOTES.some((q) => q.id === body.id)) ov.byDate[date] = body.id;
  else return NextResponse.json({ error: "格言が見つかりません" }, { status: 400 });
  // 過ぎた日の指定は片づける（60日より前）
  const cutoff = jstYmd(new Date(Date.now() - 60 * 86400000));
  for (const k of Object.keys(ov.byDate)) if (k < cutoff) delete ov.byDate[k];
  ov.updatedAt = new Date().toISOString();
  ov.updatedBy = g.user.email || g.user.id;
  const ok = await serverPutContentRow(QUOTE_OVERRIDES_KEY, "admin", ov, ov.updatedBy);
  if (!ok) return NextResponse.json({ error: "保存できませんでした" }, { status: 500 });
  return NextResponse.json(await view(), { headers: { "Cache-Control": "no-store" } });
}
