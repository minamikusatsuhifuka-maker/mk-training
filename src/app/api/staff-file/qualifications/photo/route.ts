// 第120便: 資格・免許・賞状の写真 — 本人（自分の分）または管理者
//   POST   multipart { id, files[], replace?: "1" } → 非公開の保存場所へ。replace=1 なら今の写真を「書き換え前」にして残す
//          本人が写真を足すと「確認待ち」に戻る（管理者が原本と見比べて承認し直す）
//   DELETE JSON { id, path } → 実体を消してから参照を外す（本人は承認済みでないものだけ）
import { NextResponse } from "next/server";
import {
  authorizeQualifications,
  fetchQualification,
  removeQualPhotoFiles,
  saveQualification,
  signQualPhotos,
} from "@/lib/staff-file-server";
import { HIRING_BUCKET } from "@/lib/hiring-docs-server";
import { QUAL_PHOTO_MAX, QUAL_PHOTO_MAX_BYTES } from "@/lib/staff-file";

export const runtime = "nodejs";
export const maxDuration = 60;

const hidden = () => NextResponse.json({ error: "Not Found" }, { status: 404 });
const bad = (m: string) => NextResponse.json({ error: m }, { status: 400 });
const fail = (e: unknown) => NextResponse.json({ error: e instanceof Error ? e.message : "処理に失敗しました" }, { status: 500 });

export async function POST(req: Request) {
  const auth = await authorizeQualifications();
  if (!auth.ok) return hidden();
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return bad("不正なリクエストです");
  }
  const id = String(form.get("id") ?? "");
  const replace = form.get("replace") === "1";
  const files = form.getAll("files").filter((f): f is File => f instanceof File);
  if (!id || files.length === 0) return bad("写真を選んでください");
  for (const f of files) {
    if (!f.type.startsWith("image/")) return bad("写真（画像）だけ入れられます");
    if (f.size > QUAL_PHOTO_MAX_BYTES) return bad("8MBを超える写真があります");
  }
  try {
    const q = await fetchQualification(auth.admin, id);
    if (!q || (q.userId !== auth.userId && !auth.isAdmin)) return hidden();
    if (q.photos.length + files.length > QUAL_PHOTO_MAX) return bad(`写真は1件につき${QUAL_PHOTO_MAX}枚までです`);
    const now = new Date().toISOString();
    const added = [];
    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      const ext = f.type === "image/png" ? "png" : f.type === "image/webp" ? "webp" : "jpg";
      const path = `qualifications/${q.userId}/${q.id}/${Date.now()}-${i}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
      const { error } = await auth.admin.storage.from(HIRING_BUCKET).upload(path, Buffer.from(await f.arrayBuffer()), { contentType: f.type, upsert: false });
      if (error) throw new Error(`写真を保存できませんでした: ${error.message}`);
      added.push({ path, name: (f.name || "photo").slice(0, 200), uploadedAt: now });
    }
    const photos = [...(replace ? q.photos.map((p) => ({ ...p, old: true })) : q.photos), ...added];
    const approval = auth.isAdmin ? q.approval : { status: "pending" as const, by: "", byName: "", at: "", note: "" };
    const next = { ...q, photos, approval, updatedAt: now };
    await saveQualification(auth.admin, next, auth.email || auth.userId);
    return NextResponse.json({ qualification: (await signQualPhotos(auth.admin, [next]))[0] });
  } catch (e) {
    return fail(e);
  }
}

export async function DELETE(req: Request) {
  const auth = await authorizeQualifications();
  if (!auth.ok) return hidden();
  const body = (await req.json().catch(() => null)) as { id?: unknown; path?: unknown } | null;
  const id = typeof body?.id === "string" ? body.id : "";
  const path = typeof body?.path === "string" ? body.path : "";
  if (!id || !path) return bad("不正なリクエストです");
  try {
    const q = await fetchQualification(auth.admin, id);
    if (!q || (q.userId !== auth.userId && !auth.isAdmin)) return hidden();
    if (!auth.isAdmin && q.approval.status === "approved") return bad("承認済みの写真は消せません");
    if (!q.photos.some((p) => p.path === path)) return bad("写真が見つかりません");
    await removeQualPhotoFiles(auth.admin, [path]);
    const next = { ...q, photos: q.photos.filter((p) => p.path !== path), updatedAt: new Date().toISOString() };
    await saveQualification(auth.admin, next, auth.email || auth.userId);
    return NextResponse.json({ qualification: (await signQualPhotos(auth.admin, [next]))[0] });
  } catch (e) {
    return fail(e);
  }
}
