// 第11便: 事務長代行の「入職時面談メモ」「面談資料」— 管理者＋指名された事務長代行。非許可は404
//   GET    ?user=<userId>   → { records, canWrite, isAdmin }
//   POST   multipart: userId, kind(intake_memo|material), title, body, date, file?  → 追加
//   DELETE ?id=<id>          → 管理者、または書いた本人
// 代行はこの記録だけを扱う（ポートフォリオのほかの中身には触れない）。

import { NextResponse } from "next/server";
import {
  authorizeStaffFile,
  deleteDeputyRecord,
  fetchDeputyRecord,
  fetchDeputyRecords,
  newDeputyId,
  saveDeputyRecord,
} from "@/lib/staff-file-server";
import { HIRING_BUCKET, ensureHiringBucket, translateHiringStorageError } from "@/lib/hiring-docs-server";
import { HIRING_DOC_MAX_BYTES } from "@/lib/hiring-docs";
import { normalizeDeputyRecord } from "@/lib/staff-file";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const hidden = () => NextResponse.json({ error: "Not Found" }, { status: 404 });
const fail = (e: unknown) =>
  NextResponse.json({ error: e instanceof Error ? e.message : "処理に失敗しました" }, { status: 500 });

const ALLOWED = /^(application\/pdf|image\/(jpeg|png|webp|heic|heif)|application\/vnd\.openxmlformats-officedocument\.(wordprocessingml\.document|spreadsheetml\.sheet)|application\/msword|application\/vnd\.ms-excel|text\/plain)$/;

export async function GET(req: Request) {
  const auth = await authorizeStaffFile();
  if (!auth.ok) return hidden();
  // ホームの入口の判定用。中身は返さない
  if (new URL(req.url).searchParams.get("probe") === "1") return NextResponse.json({ ok: true, isAdmin: auth.isAdmin });
  const userId = new URL(req.url).searchParams.get("user") ?? "";
  if (!userId) return NextResponse.json({ error: "user は必須です" }, { status: 400 });
  try {
    const records = await fetchDeputyRecords(auth.admin, userId);
    return NextResponse.json({ records, canWrite: true, isAdmin: auth.isAdmin, me: auth.userId });
  } catch (e) {
    return fail(e);
  }
}

export async function POST(req: Request) {
  const auth = await authorizeStaffFile();
  if (!auth.ok) return hidden();
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json({ error: "不正なリクエストです" }, { status: 400 });
  }
  const get = (k: string) => {
    const v = form.get(k);
    return typeof v === "string" ? v : "";
  };
  const file = form.get("file");
  const id = newDeputyId();
  let filePath = "";
  let fileName = "";
  try {
    if (file instanceof File && file.size > 0) {
      if (file.size > HIRING_DOC_MAX_BYTES) {
        return NextResponse.json({ error: "ファイルは20MBまでです" }, { status: 400 });
      }
      if (!ALLOWED.test(file.type)) {
        return NextResponse.json({ error: "PDF・画像・Word・Excel・テキストのファイルを選んでください" }, { status: 400 });
      }
      await ensureHiringBucket(auth.admin);
      fileName = file.name.slice(0, 200);
      const safe = fileName.replace(/[^\w.\-]+/g, "_").slice(-80) || "file";
      filePath = `deputy/${get("userId").replace(/[^\w-]/g, "")}/${id}-${safe}`;
      const { error } = await auth.admin.storage
        .from(HIRING_BUCKET)
        .upload(filePath, Buffer.from(await file.arrayBuffer()), { contentType: file.type, upsert: false });
      if (error) throw translateHiringStorageError(error.message);
    }
    const rec = normalizeDeputyRecord(id, {
      userId: get("userId"),
      kind: get("kind"),
      title: get("title"),
      body: get("body"),
      date: get("date"),
      filePath,
      fileName,
      createdBy: auth.userId,
      createdByName: auth.userName,
      createdAt: new Date().toISOString(),
    });
    if (!rec) return NextResponse.json({ error: "タイトル・本文・ファイルのどれかを入れてください" }, { status: 400 });
    await saveDeputyRecord(auth.admin, rec, auth.userId);
    return NextResponse.json({ record: rec });
  } catch (e) {
    return fail(e);
  }
}

export async function DELETE(req: Request) {
  const auth = await authorizeStaffFile();
  if (!auth.ok) return hidden();
  const id = new URL(req.url).searchParams.get("id") ?? "";
  try {
    const rec = id ? await fetchDeputyRecord(auth.admin, id) : null;
    if (!rec) return hidden();
    if (!auth.isAdmin && rec.createdBy !== auth.userId) {
      return NextResponse.json({ error: "削除できるのは書いた人と院長だけです" }, { status: 403 });
    }
    await deleteDeputyRecord(auth.admin, rec);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return fail(e);
  }
}
