// 第84便: みんなの担当・役割（ログインしている人が読む）。公開範囲が「管理者だけ」のものは管理者にだけ返す
import { NextResponse } from "next/server";
import { requireLogin } from "@/lib/require-login";
import { isAdminUser } from "@/lib/admin-role";
import { serverGetContentRow } from "@/lib/content-store-server";
import { ROLE_BOARD_KEY, normalizeBoard } from "@/lib/role-board";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const g = await requireLogin();
  if (g.response) return g.response;
  const board = normalizeBoard((await serverGetContentRow(ROLE_BOARD_KEY))?.data);
  const admin = isAdminUser(g.user);
  const duties = board.duties.filter((d) => admin || d.visibility === "all");
  return NextResponse.json({ duties, me: g.user.id, isAdmin: admin }, { headers: { "Cache-Control": "no-store" } });
}
