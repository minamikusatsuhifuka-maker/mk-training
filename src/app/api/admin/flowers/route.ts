// 第90便: お花の演出の設定（管理者のみ）：誕生月の花束を出すか・当日のお祝いのひとこと
import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { serverGetContentRow, serverPutContentRow } from "@/lib/content-store-server";
import { FLOWER_SETTINGS_KEY, normalizeFlowerSettings } from "@/lib/flowers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const g = await requireAdmin();
  if (g.response) return g.response;
  return NextResponse.json({ settings: normalizeFlowerSettings((await serverGetContentRow(FLOWER_SETTINGS_KEY))?.data) });
}
export async function PUT(req: Request) {
  const g = await requireAdmin();
  if (g.response) return g.response;
  const body = (await req.json().catch(() => null)) as { settings?: unknown } | null;
  const s = normalizeFlowerSettings(body?.settings);
  const by = g.user.email || g.user.id;
  if (!(await serverPutContentRow(FLOWER_SETTINGS_KEY, "admin", { ...s, updatedAt: new Date().toISOString(), updatedBy: by }, by))) return NextResponse.json({ error: "保存できませんでした" }, { status: 500 });
  return NextResponse.json({ settings: s });
}
