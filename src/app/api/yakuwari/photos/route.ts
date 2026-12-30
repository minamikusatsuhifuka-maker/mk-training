// 第168便: 🎭 役割の企画の写真（ポータルのファイル置き場 event-photos の yakuwari/ 以下）
//   POST { eventId, name, mime, size }                 → 送り先（署名つきの送り先）。担当だけ（旧アプリの写真の取り込み・管理画面から）
//   PUT  { eventId, path, name, caption, by, legacyId } → 中身を確かめて企画に足す（旧アプリの写真は legacyId で重ねない）
//   DELETE { eventId, photoId }                        → 写真を外す（担当だけ）
// 写真は位置情報などのメタデータを消してから置き直す（お知らせ・当院の歩みと同じ）
import { NextResponse } from "next/server";
import type { User } from "@supabase/supabase-js";
import { requireLogin } from "@/lib/require-login";
import { serverGetContentRow, serverPutContentRow } from "@/lib/content-store-server";
import { isAdminUser } from "@/lib/admin-role";
import { isActiveAccountId, loadDelegatedItems } from "@/lib/admin-delegation-server";
import { createSupabaseAdminClient } from "@/lib/supabase-admin";
import { EVENT_PHOTOS_BUCKET, translateStorageError } from "@/lib/events-server";
import { NOTICE_FILE_MAX_BYTES, attachmentKindOf, extFor, safeFileName, sniffFileType, sniffMatches, storedMimeFor } from "@/lib/notices";
import { stripImageMetadata } from "@/lib/notice-image-meta";
import { YAKUWARI_ITEM_KEY, YAKUWARI_KEY, YAKUWARI_PHOTO_PREFIX, newYId, normalizePlan, yPhotoPath } from "@/lib/yakuwari";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const NO_STORE = { "Cache-Control": "no-store" };
const bad = (error: string, status = 400) => NextResponse.json({ error }, { status, headers: NO_STORE });

async function canManage(user: User): Promise<boolean> {
  if (isAdminUser(user)) return true;
  if (!(await isActiveAccountId(user.id))) return false;
  return (await loadDelegatedItems(user.id).catch(() => [] as string[])).includes(YAKUWARI_ITEM_KEY);
}
async function loadPlan() {
  return normalizePlan((await serverGetContentRow(YAKUWARI_KEY).catch(() => null))?.data ?? null);
}
const mimeOfPath = (p: string) => (p.endsWith(".png") ? "image/png" : p.endsWith(".webp") ? "image/webp" : p.endsWith(".jpg") || p.endsWith(".jpeg") ? "image/jpeg" : "");

export async function POST(req: Request) {
  const g = await requireLogin();
  if (g.response) return g.response;
  if (!(await canManage(g.user))) return bad("写真は担当だけが入れられます", 403);
  const b = ((await req.json().catch(() => null)) ?? {}) as Record<string, unknown>;
  const plan = await loadPlan();
  const e = plan.events.find((x) => x.id === b.eventId);
  if (!e) return bad("企画が見つかりません");
  const name = safeFileName(typeof b.name === "string" ? b.name : "");
  const mime = typeof b.mime === "string" ? b.mime : "";
  const size = typeof b.size === "number" ? b.size : -1;
  if (attachmentKindOf(mime, name) !== "image") return bad("入れられるのは画像だけです");
  const stored = storedMimeFor("image", mime);
  if (!stored) return bad("画像はJPEG・PNG・WebPにしてください");
  if (size <= 0 || size > NOTICE_FILE_MAX_BYTES) return bad("1枚10MBまでです");
  if (e.photos.length >= 40) return bad("写真は1つの企画に40枚までです");
  const path = yPhotoPath(e.id, extFor("image", stored));
  const { data, error } = await createSupabaseAdminClient().storage.from(EVENT_PHOTOS_BUCKET).createSignedUploadUrl(path);
  if (error || !data) return bad(translateStorageError(error?.message ?? "送り先を用意できませんでした").message, 500);
  return NextResponse.json({ path: data.path, token: data.token, mime: stored, bucket: EVENT_PHOTOS_BUCKET }, { headers: NO_STORE });
}

export async function PUT(req: Request) {
  const g = await requireLogin();
  if (g.response) return g.response;
  if (!(await canManage(g.user))) return bad("写真は担当だけが入れられます", 403);
  const b = ((await req.json().catch(() => null)) ?? {}) as Record<string, unknown>;
  const plan = await loadPlan();
  const e = plan.events.find((x) => x.id === b.eventId);
  const path = typeof b.path === "string" ? b.path : "";
  if (!e || !path.startsWith(`${YAKUWARI_PHOTO_PREFIX}${e.id.replace(/[^a-zA-Z0-9-]/g, "")}/`)) return bad("写真の場所が正しくありません");
  const bucket = createSupabaseAdminClient().storage.from(EVENT_PHOTOS_BUCKET);
  const reject = async (msg: string) => {
    await bucket.remove([path]).catch(() => undefined);
    return bad(msg);
  };
  const legacyId = typeof b.legacyId === "string" ? b.legacyId.slice(0, 80) : "";
  if (legacyId && e.photos.some((p) => p.legacyId === legacyId)) return reject("この写真は取り込みずみです");
  const mime = mimeOfPath(path);
  const { data: blob, error } = await bucket.download(path);
  if (error || !blob) return bad(translateStorageError(error?.message ?? "送られた写真が見つかりません").message, 500);
  let bytes = new Uint8Array(await blob.arrayBuffer());
  if (!bytes.length || bytes.length > NOTICE_FILE_MAX_BYTES) return reject("1枚10MBまでです");
  if (!sniffMatches("image", mime, sniffFileType(bytes))) return reject("ファイルの中身が種類と合いません");
  try {
    const st = stripImageMetadata(bytes, mime);
    if (st.removed.length) {
      const { error: upErr } = await bucket.upload(path, st.bytes, { contentType: mime, upsert: true });
      if (upErr) return reject(translateStorageError(upErr.message).message);
      bytes = new Uint8Array(st.bytes);
    }
  } catch {
    return reject("画像を読み取れませんでした");
  }
  const now = new Date().toISOString();
  e.photos.push({ id: newYId("p"), path, name: safeFileName(typeof b.name === "string" ? b.name : ""), caption: typeof b.caption === "string" ? b.caption.slice(0, 500) : "", by: typeof b.by === "string" ? b.by.slice(0, 120) : "", at: typeof b.at === "string" && b.at ? b.at.slice(0, 40) : now, size: bytes.length, legacyId });
  e.updatedAt = now;
  plan.updatedAt = now;
  if (!(await serverPutContentRow(YAKUWARI_KEY, "admin", plan, g.user.email || g.user.id))) return reject("保存できませんでした");
  return NextResponse.json({ ok: true, count: e.photos.length }, { headers: NO_STORE });
}

export async function DELETE(req: Request) {
  const g = await requireLogin();
  if (g.response) return g.response;
  if (!(await canManage(g.user))) return bad("写真は担当だけが外せます", 403);
  const b = ((await req.json().catch(() => null)) ?? {}) as Record<string, unknown>;
  const plan = await loadPlan();
  const e = plan.events.find((x) => x.id === b.eventId);
  const p = e?.photos.find((x) => x.id === b.photoId);
  if (!e || !p) return bad("写真が見つかりません");
  e.photos = e.photos.filter((x) => x.id !== p.id);
  plan.updatedAt = new Date().toISOString();
  if (!(await serverPutContentRow(YAKUWARI_KEY, "admin", plan, g.user.email || g.user.id))) return bad("保存できませんでした", 500);
  await createSupabaseAdminClient().storage.from(EVENT_PHOTOS_BUCKET).remove([p.path]).catch(() => undefined);
  return NextResponse.json({ ok: true }, { headers: NO_STORE });
}
