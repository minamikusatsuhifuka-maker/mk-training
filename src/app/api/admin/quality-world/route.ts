// 第80便: 上質世界の壁の中身を保存する（院長のみ）
import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { serverPutContentRow } from "@/lib/content-store-server";
import { QUALITY_WORLD_KEY, normalizeWall } from "@/lib/quality-world";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function PUT(req: Request) {
  const g = await requireAdmin();
  if (g.response) return g.response;
  const body = (await req.json().catch(() => null)) as { wall?: unknown } | null;
  if (!body?.wall) return NextResponse.json({ error: "中身が正しくありません" }, { status: 400 });
  const wall = normalizeWall(body.wall);
  wall.updatedAt = new Date().toISOString();
  wall.updatedBy = g.user.email || g.user.id;
  const ok = await serverPutContentRow(QUALITY_WORLD_KEY, "admin", wall, wall.updatedBy);
  if (!ok) return NextResponse.json({ error: "保存できませんでした" }, { status: 500 });
  return NextResponse.json({ wall }, { headers: { "Cache-Control": "no-store" } });
}
