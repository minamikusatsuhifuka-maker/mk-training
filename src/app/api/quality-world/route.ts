// 第80便: 上質世界の壁の中身（ログインしている人が読む）
import { NextResponse } from "next/server";
import { requireLogin } from "@/lib/require-login";
import { serverGetContentRow } from "@/lib/content-store-server";
import { QUALITY_WORLD_KEY, normalizeWall } from "@/lib/quality-world";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const g = await requireLogin();
  if (g.response) return g.response;
  const row = await serverGetContentRow(QUALITY_WORLD_KEY);
  return NextResponse.json({ wall: normalizeWall(row?.data) }, { headers: { "Cache-Control": "no-store" } });
}
