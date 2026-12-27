// 第91便: 管理業務の定期化（管理者のみ）。GET＝項目とチェック、PUT＝項目の編集、POST＝済み・未済の切り替え
import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { serverGetContentRow, serverPutContentRow } from "@/lib/content-store-server";
import { ADMIN_ROUTINES_KEY, normalizeRoutines, periodOf } from "@/lib/admin-routines";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function load() {
  return normalizeRoutines((await serverGetContentRow(ADMIN_ROUTINES_KEY))?.data);
}

export async function GET() {
  const g = await requireAdmin();
  if (g.response) return g.response;
  return NextResponse.json(await load());
}

export async function PUT(req: Request) {
  const g = await requireAdmin();
  if (g.response) return g.response;
  const body = (await req.json().catch(() => null)) as { items?: unknown } | null;
  const cur = await load();
  const next = normalizeRoutines({ items: body?.items, done: cur.done });
  const by = g.user.email || g.user.id;
  if (!(await serverPutContentRow(ADMIN_ROUTINES_KEY, "admin", { ...next, updatedAt: new Date().toISOString(), updatedBy: by }, by)))
    return NextResponse.json({ error: "保存できませんでした" }, { status: 500 });
  return NextResponse.json(next);
}

export async function POST(req: Request) {
  const g = await requireAdmin();
  if (g.response) return g.response;
  const body = (await req.json().catch(() => null)) as { id?: string; done?: boolean } | null;
  const cur = await load();
  const item = cur.items.find((i) => i.id === body?.id);
  if (!item) return NextResponse.json({ error: "項目が見つかりません" }, { status: 404 });
  const p = periodOf(item.freq, new Date());
  if (body?.done && p) cur.done[item.id] = p;
  else delete cur.done[item.id];
  const by = g.user.email || g.user.id;
  if (!(await serverPutContentRow(ADMIN_ROUTINES_KEY, "admin", { ...cur, updatedAt: new Date().toISOString(), updatedBy: by }, by)))
    return NextResponse.json({ error: "保存できませんでした" }, { status: 500 });
  return NextResponse.json(cur);
}
