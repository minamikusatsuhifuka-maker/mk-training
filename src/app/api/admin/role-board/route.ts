// 第84便: みんなの担当・役割の編集（管理者のみ）
//   GET → { board }（履歴つき）
//   PUT { duty } → 追加・更新／ DELETE ?id= → 削除。どちらも履歴に残す
import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { serverGetContentRow, serverPutContentRow } from "@/lib/content-store-server";
import { ROLE_BOARD_KEY, diffText, normalizeBoard, normalizeDuty, type RoleBoard } from "@/lib/role-board";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const NO_STORE = { "Cache-Control": "no-store" };

async function load(): Promise<RoleBoard> {
  return normalizeBoard((await serverGetContentRow(ROLE_BOARD_KEY))?.data);
}
async function save(board: RoleBoard, by: string, text: string | null) {
  const now = new Date().toISOString();
  if (text) board.history = [{ at: now, by, text }, ...board.history].slice(0, 300);
  board.updatedAt = now;
  return serverPutContentRow(ROLE_BOARD_KEY, "admin", board, by);
}

export async function GET() {
  const g = await requireAdmin();
  if (g.response) return g.response;
  return NextResponse.json({ board: await load() }, { headers: NO_STORE });
}

export async function PUT(req: Request) {
  const g = await requireAdmin();
  if (g.response) return g.response;
  const body = (await req.json().catch(() => null)) as { duty?: unknown } | null;
  const duty = normalizeDuty(body?.duty);
  if (!duty) return NextResponse.json({ error: "担当業務の名前を入れてください" }, { status: 400 });
  const board = await load();
  const i = board.duties.findIndex((d) => d.id === duty.id);
  const before = i >= 0 ? board.duties[i] : undefined;
  duty.updatedAt = new Date().toISOString();
  if (i >= 0) board.duties[i] = duty;
  else board.duties.push(duty);
  const by = g.user.email || g.user.id;
  if (!(await save(board, by, diffText(before, duty)))) return NextResponse.json({ error: "保存できませんでした" }, { status: 500 });
  return NextResponse.json({ board }, { headers: NO_STORE });
}

export async function DELETE(req: Request) {
  const g = await requireAdmin();
  if (g.response) return g.response;
  const id = new URL(req.url).searchParams.get("id") ?? "";
  const board = await load();
  const before = board.duties.find((d) => d.id === id);
  if (!before) return NextResponse.json({ error: "見つかりません" }, { status: 404 });
  board.duties = board.duties.filter((d) => d.id !== id);
  const by = g.user.email || g.user.id;
  if (!(await save(board, by, diffText(before, undefined)))) return NextResponse.json({ error: "保存できませんでした" }, { status: 500 });
  return NextResponse.json({ board }, { headers: NO_STORE });
}
