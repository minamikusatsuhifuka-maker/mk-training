// 第40便: 📨 連絡 — 1件を直す・消す
//   PATCH { id, body } → 自分が書いたものだけ直せる
//   DELETE ?id= → 自分が書いたもの、または院長が消せる（中身は消し、「消しました」と残る）
import { NextResponse } from "next/server";
import { isAdminUser } from "@/lib/admin-role";
import { NO_STORE, isMissingTable, authorizeMessages } from "@/lib/messages-api-server";
import { MESSAGE_MAX } from "@/lib/messages";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function own(db: Awaited<ReturnType<typeof authorizeMessages>>["ctx"], id: string) {
  const { data, error } = await db!.db.from("portal_messages").select("id, author_id, deleted_at").eq("id", id).maybeSingle();
  if (isMissingTable(error) || !data || data.deleted_at) return null;
  return data as { id: string; author_id: string };
}

export async function PATCH(req: Request) {
  const c = await authorizeMessages();
  if (c.response) return c.response;
  const body = (await req.json().catch(() => null)) as { id?: unknown; body?: unknown } | null;
  const id = typeof body?.id === "string" ? body.id : "";
  const text = typeof body?.body === "string" ? body.body.trim().slice(0, MESSAGE_MAX) : "";
  if (!id || !text) return NextResponse.json({ error: "中身がありません" }, { status: 400, headers: NO_STORE });
  const row = await own(c.ctx, id);
  if (!row || row.author_id !== c.ctx.user.id) return NextResponse.json({ error: "Not Found" }, { status: 404, headers: NO_STORE });
  const { error } = await c.ctx.db.from("portal_messages").update({ body: text, edited_at: new Date().toISOString() }).eq("id", id);
  if (error) return NextResponse.json({ error: "直せませんでした" }, { status: 500, headers: NO_STORE });
  return NextResponse.json({ ok: true }, { headers: NO_STORE });
}

export async function DELETE(req: Request) {
  const c = await authorizeMessages();
  if (c.response) return c.response;
  const id = new URL(req.url).searchParams.get("id") ?? "";
  const row = id ? await own(c.ctx, id) : null;
  if (!row || (row.author_id !== c.ctx.user.id && !isAdminUser(c.ctx.user))) {
    return NextResponse.json({ error: "Not Found" }, { status: 404, headers: NO_STORE });
  }
  const { error } = await c.ctx.db
    .from("portal_messages")
    .update({ body: "（消しました）", progress: null, deleted_at: new Date().toISOString() })
    .eq("id", id);
  if (error) return NextResponse.json({ error: "消せませんでした" }, { status: 500, headers: NO_STORE });
  return NextResponse.json({ ok: true }, { headers: NO_STORE });
}
