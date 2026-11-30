// 第12便: 人事手続き（引っ越し・結婚・産休など）と書類の提出状況 — 管理者だけ。非許可は404
//   GET  ?user=<userId> → { events }   GET ?pending=1 → { pendingByUser: { [userId]: 未提出の数 } }
//   POST { id?, userId, kind, date, note, docs } → 追加・更新
//   DELETE ?id=<id>

import { NextResponse } from "next/server";
import { authorizeStaffFile, deleteHrEvent, fetchHrEvents, newHrEventId, saveHrEvent } from "@/lib/staff-file-server";
import { normalizeHrEvent, pendingDocCount } from "@/lib/staff-file";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const hidden = () => NextResponse.json({ error: "Not Found" }, { status: 404 });
const fail = (e: unknown) =>
  NextResponse.json({ error: e instanceof Error ? e.message : "処理に失敗しました" }, { status: 500 });

export async function GET(req: Request) {
  const auth = await authorizeStaffFile();
  if (!auth.ok || !auth.isAdmin) return hidden();
  const sp = new URL(req.url).searchParams;
  try {
    if (sp.get("pending") === "1") {
      const pendingByUser: Record<string, number> = {};
      for (const e of await fetchHrEvents(auth.admin)) {
        const n = pendingDocCount(e);
        if (n > 0) pendingByUser[e.userId] = (pendingByUser[e.userId] ?? 0) + n;
      }
      return NextResponse.json({ pendingByUser });
    }
    const userId = sp.get("user") ?? "";
    if (!userId) return NextResponse.json({ error: "user は必須です" }, { status: 400 });
    return NextResponse.json({ events: await fetchHrEvents(auth.admin, userId) });
  } catch (e) {
    return fail(e);
  }
}

export async function POST(req: Request) {
  const auth = await authorizeStaffFile();
  if (!auth.ok || !auth.isAdmin) return hidden();
  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "不正なリクエストです" }, { status: 400 });
  }
  const now = new Date().toISOString();
  const id = typeof body.id === "string" && body.id.startsWith("hr-") ? body.id : newHrEventId();
  const ev = normalizeHrEvent(id, {
    ...body,
    createdAt: typeof body.createdAt === "string" && body.createdAt ? body.createdAt : now,
    updatedAt: now,
  });
  if (!ev) return NextResponse.json({ error: "スタッフの指定が不正です" }, { status: 400 });
  try {
    await saveHrEvent(auth.admin, ev, auth.userId);
    return NextResponse.json({ event: ev });
  } catch (e) {
    return fail(e);
  }
}

export async function DELETE(req: Request) {
  const auth = await authorizeStaffFile();
  if (!auth.ok || !auth.isAdmin) return hidden();
  const id = new URL(req.url).searchParams.get("id") ?? "";
  if (!id.startsWith("hr-")) return NextResponse.json({ error: "id が不正です" }, { status: 400 });
  try {
    await deleteHrEvent(auth.admin, id);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return fail(e);
  }
}
