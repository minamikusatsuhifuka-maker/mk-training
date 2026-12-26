// 第71便: 草津市の天気・気温・警報・注意報・地震（公開情報だけ。ログイン前の表紙でも使う）
// 中身は気象庁の公開データだけで、スタッフや院内の情報は入っていない（だから認証なしで返してよい）
import { NextResponse } from "next/server";
import { loadWeather } from "@/lib/weather-server";

export const runtime = "nodejs";
// 第77便: ビルド時に固めない（毎回その時の気象庁のデータ。CDNで5分ためる）
export const dynamic = "force-dynamic";

export async function GET() {
  const data = await loadWeather();
  return NextResponse.json(data, { headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600" } });
}
