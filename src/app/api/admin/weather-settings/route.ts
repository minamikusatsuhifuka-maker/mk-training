// 第123便: 天気の基本設定（管理者のみ）：表紙に出す・3日分・台風・個人の地域
import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { serverGetContentRow, serverPutContentRow } from "@/lib/content-store-server";
import { WEATHER_SETTINGS_KEY, normalizeWeatherSettings } from "@/lib/weather-settings";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const g = await requireAdmin();
  if (g.response) return g.response;
  const row = await serverGetContentRow(WEATHER_SETTINGS_KEY).catch(() => null);
  const d = (row?.data ?? {}) as { updatedAt?: string; updatedBy?: string };
  return NextResponse.json({ settings: normalizeWeatherSettings(row?.data), updatedAt: d.updatedAt ?? "" });
}
export async function PUT(req: Request) {
  const g = await requireAdmin();
  if (g.response) return g.response;
  const body = (await req.json().catch(() => null)) as { settings?: unknown } | null;
  const s = normalizeWeatherSettings(body?.settings);
  const by = g.user.email || g.user.id;
  if (!(await serverPutContentRow(WEATHER_SETTINGS_KEY, "admin", { ...s, updatedAt: new Date().toISOString(), updatedBy: by }, by))) {
    return NextResponse.json({ error: "保存できませんでした" }, { status: 500 });
  }
  return NextResponse.json({ settings: s });
}
