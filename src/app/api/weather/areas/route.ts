// 第85便: 天気の地域選び — 全国の市区町村を名前で探す（気象庁の公開データ。ログイン必須）
import { NextResponse } from "next/server";
import { requireLogin } from "@/lib/require-login";
import { searchRegions } from "@/lib/weather-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const g = await requireLogin();
  if (g.response) return g.response;
  const q = (new URL(req.url).searchParams.get("q") ?? "").slice(0, 20);
  try {
    return NextResponse.json({ items: await searchRegions(q) });
  } catch {
    return NextResponse.json({ items: [], error: "気象庁の地域の一覧を読み込めませんでした" }, { status: 502 });
  }
}
