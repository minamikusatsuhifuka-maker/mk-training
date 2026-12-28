// 資格・免許・賞状（第11便 → 第120便）
//   GET    [?user=<userId>]  → { qualifications（写真は10分の署名URL付き）, isAdmin }。省略で自分。他人の分は管理者だけ
//   POST   { id?, userId?, kind, name, acquiredOn?, expiresOn?, note?, nameOnDoc? } → 追加・更新
//          本人＝自分の分（「確認待ち」になる。承認済みを直すと確認待ちに戻る）／管理者＝だれの分でも（入れた時点で承認済み）
//   DELETE ?id=<id>  → 管理者、または本人（承認済みでないものだけ）。写真の実体も消す
// 承認・差し戻しは /api/growth/learning/approval（kind: "qualification"）。見られるのは本人と管理者だけ。
import { NextResponse } from "next/server";
import {
  authorizeQualifications,
  deleteQualification,
  fetchQualification,
  fetchQualifications,
  newQualId,
  removeQualPhotoFiles,
  saveQualification,
  signQualPhotos,
} from "@/lib/staff-file-server";
import { normalizeQualification } from "@/lib/staff-file";
import { formatPersonName } from "@/lib/staff-sheet";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const hidden = () => NextResponse.json({ error: "Not Found" }, { status: 404 });
const bad = (m: string) => NextResponse.json({ error: m }, { status: 400 });
const fail = (e: unknown) => NextResponse.json({ error: e instanceof Error ? e.message : "処理に失敗しました" }, { status: 500 });

export async function GET(req: Request) {
  const auth = await authorizeQualifications();
  if (!auth.ok) return hidden();
  const userId = new URL(req.url).searchParams.get("user") || auth.userId;
  if (userId !== auth.userId && !auth.isAdmin) return hidden();
  try {
    return NextResponse.json({ qualifications: await signQualPhotos(auth.admin, await fetchQualifications(auth.admin, userId)), isAdmin: auth.isAdmin });
  } catch (e) {
    return fail(e);
  }
}

export async function POST(req: Request) {
  const auth = await authorizeQualifications();
  if (!auth.ok) return hidden();
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return bad("不正なリクエストです");
  const now = new Date().toISOString();
  const by = auth.email || auth.userId;
  try {
    const prev = typeof body.id === "string" && body.id.startsWith("qual-") ? await fetchQualification(auth.admin, body.id) : null;
    if (prev && prev.userId !== auth.userId && !auth.isAdmin) return hidden();
    const userId = prev?.userId ?? (auth.isAdmin && typeof body.userId === "string" && body.userId ? body.userId : auth.userId);
    const approval = auth.isAdmin
      ? prev?.approval.status === "approved" || !prev
        ? prev?.approval.status === "approved"
          ? prev.approval
          : { status: "approved" as const, by, byName: formatPersonName(auth.userName), at: now, note: "" }
        : prev.approval
      : { status: "pending" as const, by: "", byName: "", at: "", note: "" };
    const q = normalizeQualification(prev?.id ?? newQualId(), {
      ...body,
      userId,
      photos: prev?.photos ?? [], // 写真は専用の口でだけ増減
      approval,
      createdBy: prev?.createdBy ?? by,
      createdAt: prev?.createdAt ?? now,
      updatedAt: now,
    });
    if (!q) return bad("名前は必須です");
    await saveQualification(auth.admin, q, by);
    return NextResponse.json({ qualification: (await signQualPhotos(auth.admin, [q]))[0] });
  } catch (e) {
    return fail(e);
  }
}

export async function DELETE(req: Request) {
  const auth = await authorizeQualifications();
  if (!auth.ok) return hidden();
  const id = new URL(req.url).searchParams.get("id") ?? "";
  if (!id.startsWith("qual-")) return bad("id が不正です");
  try {
    const q = await fetchQualification(auth.admin, id);
    if (!q || (q.userId !== auth.userId && !auth.isAdmin)) return hidden();
    if (!auth.isAdmin && q.approval.status === "approved") return bad("承認済みのものは消せません（直したいときは管理者へ）");
    await removeQualPhotoFiles(auth.admin, q.photos.map((p) => p.path));
    await deleteQualification(auth.admin, id);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return fail(e);
  }
}
