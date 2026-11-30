// 第11便: 事務長代行の指名（院長＝管理者だけ）。非許可は404
//   GET → { deputyUserIds }   PUT { deputyUserIds } → 保存

import { NextResponse } from "next/server";
import { authorizeStaffFile } from "@/lib/staff-file-server";
import { loadMenuAllowedUserIds, saveMenuAllowedUserIds } from "@/lib/menu-access-server";
import { MENU_STAFF_DEPUTY } from "@/lib/menu-access";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const hidden = () => NextResponse.json({ error: "Not Found" }, { status: 404 });

export async function GET() {
  const auth = await authorizeStaffFile();
  if (!auth.ok || !auth.isAdmin) return hidden();
  return NextResponse.json({ deputyUserIds: (await loadMenuAllowedUserIds(MENU_STAFF_DEPUTY)) ?? [] });
}

export async function PUT(req: Request) {
  const auth = await authorizeStaffFile();
  if (!auth.ok || !auth.isAdmin) return hidden();
  let body: { deputyUserIds?: unknown };
  try {
    body = (await req.json()) as { deputyUserIds?: unknown };
  } catch {
    return NextResponse.json({ error: "不正なリクエストです" }, { status: 400 });
  }
  const ids = Array.isArray(body.deputyUserIds)
    ? [...new Set(body.deputyUserIds.filter((v): v is string => typeof v === "string" && v.length < 80))]
    : [];
  const ok = await saveMenuAllowedUserIds(MENU_STAFF_DEPUTY, ids, auth.userId);
  if (!ok) return NextResponse.json({ error: "保存に失敗しました" }, { status: 500 });
  return NextResponse.json({ deputyUserIds: ids });
}
