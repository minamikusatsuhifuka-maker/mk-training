// 第84便: 今日の格言1件だけ（ホーム・朝礼で使う。ログイン必須・本文はここでだけ配る）
import { NextResponse } from "next/server";
import { requireLogin } from "@/lib/require-login";
import { todayQuote } from "@/lib/quote-of-day-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const g = await requireLogin();
  if (g.response) return g.response;
  const t = await todayQuote();
  return NextResponse.json({ date: t.date, quote: t.quote }, { headers: { "Cache-Control": "no-store" } });
}
