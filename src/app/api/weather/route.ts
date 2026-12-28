// 第71便: 草津市の天気・気温・警報・注意報・地震（公開情報だけ。ログイン前の表紙でも使う）
// 中身は気象庁の公開データだけで、スタッフや院内の情報は入っていない（だから認証なしで返してよい）
import { NextResponse } from "next/server";
import { loadWeather } from "@/lib/weather-server";
import { serverGetContentRow } from "@/lib/content-store-server";
import { WEATHER_SETTINGS_KEY, normalizeWeatherSettings } from "@/lib/weather-settings";

export const runtime = "nodejs";
// 第77便: ビルド時に固めない（毎回その時の気象庁のデータ。CDNで5分ためる）
export const dynamic = "force-dynamic";

export async function GET() {
  // 第123便: 管理画面の基本設定（表示のスイッチだけ）も一緒に返す
  const [data, row] = await Promise.all([loadWeather(), serverGetContentRow(WEATHER_SETTINGS_KEY).catch(() => null)]);
  const settings = normalizeWeatherSettings(row?.data);
  if (!settings.showTyphoon) data.typhoon = { ok: true, list: [] };
  if (!settings.showDays) data.days = [];
  data.settings = settings;
  return NextResponse.json(data, { headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600" } });
}
