// 第11便: 資格（ポートフォリオの👤基本情報）— 管理者だけ。非許可は404
//   GET    ?user=<userId>          → { qualifications }
//   POST   { userId, name, acquiredOn?, note?, id? }  → 追加・更新
//   DELETE ?id=<id>

import { NextResponse } from "next/server";
import { authorizeStaffFile, deleteQualification, fetchQualifications, newQualId, saveQualification } from "@/lib/staff-file-server";
import { normalizeQualification } from "@/lib/staff-file";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const hidden = () => NextResponse.json({ error: "Not Found" }, { status: 404 });
const fail = (e: unknown) =>
  NextResponse.json({ error: e instanceof Error ? e.message : "処理に失敗しました" }, { status: 500 });

export async function GET(req: Request) {
  const auth = await authorizeStaffFile();
  if (!auth.ok || !auth.isAdmin) return hidden();
  const userId = new URL(req.url).searchParams.get("user") ?? "";
  if (!userId) return NextResponse.json({ error: "user は必須です" }, { status: 400 });
  try {
    return NextResponse.json({ qualifications: await fetchQualifications(auth.admin, userId) });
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
  const id = typeof body.id === "string" && body.id.startsWith("qual-") ? body.id : newQualId();
  const q = normalizeQualification(id, { ...body, createdAt: typeof body.createdAt === "string" ? body.createdAt : now, updatedAt: now });
  if (!q) return NextResponse.json({ error: "資格名は必須です" }, { status: 400 });
  try {
    await saveQualification(auth.admin, q, auth.userId);
    return NextResponse.json({ qualification: q });
  } catch (e) {
    return fail(e);
  }
}

export async function DELETE(req: Request) {
  const auth = await authorizeStaffFile();
  if (!auth.ok || !auth.isAdmin) return hidden();
  const id = new URL(req.url).searchParams.get("id") ?? "";
  if (!id.startsWith("qual-")) return NextResponse.json({ error: "id が不正です" }, { status: 400 });
  try {
    await deleteQualification(auth.admin, id);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return fail(e);
  }
}
