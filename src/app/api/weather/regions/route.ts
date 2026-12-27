// 第85便: 本人が登録した地域（最大3つ）の天気・警報。地域コードだけを受け取る（住所・GPSは使わない・保存もしない）
import { NextResponse } from "next/server";
import { requireLogin } from "@/lib/require-login";
import { loadRegionWeather } from "@/lib/weather-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const g = await requireLogin();
  if (g.response) return g.response;
  const codes = (new URL(req.url).searchParams.get("codes") ?? "").split(",").filter((c) => /^\d{7}$/.test(c)).slice(0, 3);
  if (codes.length === 0) return NextResponse.json({ items: [] });
  try {
    return NextResponse.json({ items: await loadRegionWeather(codes), fetchedAt: new Date().toISOString() }, { headers: { "Cache-Control": "private, max-age=300" } });
  } catch {
    return NextResponse.json({ items: [], error: "気象庁のデータを読み込めませんでした" }, { status: 502 });
  }
}
