// 第170便: 👥 チームの資料のファイル（ポータルのファイル置き場 event-photos の teams/ 以下）
//   POST { teamId, fileId, size }           → 送り先（署名つき）。担当だけ（旧アプリの資料の取り込み）
//   PUT  { teamId, fileId, path, sha256 }   → 置いた中身を読み直し、大きさとSHA-256が控えと同じなら資料に結びつける
// 中身が控えと違うときは結びつけず、置いたファイルを外す（記録だけ残る）
import { NextResponse } from "next/server";
import { createHash } from "node:crypto";
import type { User } from "@supabase/supabase-js";
import { requireLogin } from "@/lib/require-login";
import { serverGetContentRow, serverPutContentRow } from "@/lib/content-store-server";
import { isAdminUser } from "@/lib/admin-role";
import { isActiveAccountId, loadDelegatedItems } from "@/lib/admin-delegation-server";
import { createSupabaseAdminClient } from "@/lib/supabase-admin";
import { EVENT_PHOTOS_BUCKET, translateStorageError } from "@/lib/events-server";
import { normalizeTeamPlan, TEAMS_ITEM_KEY, TEAMS_KEY } from "@/lib/teams";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const NO_STORE = { "Cache-Control": "no-store" };
const bad = (error: string, status = 400) => NextResponse.json({ error }, { status, headers: NO_STORE });
const MAX = 8 * 1024 * 1024; // ファイル置き場の上限（8MB）
const extOf = (name: string) => (/\.([a-z0-9]{1,5})$/i.exec(name)?.[1] ?? "bin").toLowerCase();

async function canManage(user: User) {
  if (isAdminUser(user)) return true;
  if (!(await isActiveAccountId(user.id))) return false;
  return (await loadDelegatedItems(user.id).catch(() => [] as string[])).includes(TEAMS_ITEM_KEY);
}
async function load() {
  return normalizeTeamPlan((await serverGetContentRow(TEAMS_KEY).catch(() => null))?.data ?? null);
}

export async function POST(req: Request) {
  const g = await requireLogin();
  if (g.response) return g.response;
  if (!(await canManage(g.user))) return bad("資料の取り込みは担当だけができます", 403);
  const b = ((await req.json().catch(() => null)) ?? {}) as Record<string, unknown>;
  const plan = await load();
  const t = plan.teams.find((x) => x.id === b.teamId);
  const f = t?.files.find((x) => x.id === b.fileId);
  if (!t || !f) return bad("資料の記録が見つかりません（先にチームを取り込んでください）");
  if (f.path) return NextResponse.json({ ok: true, already: true }, { headers: NO_STORE });
  const size = Number(b.size);
  if (!(size > 0) || size > MAX) return bad("1ファイル8MBまでです");
  if (size !== f.size) return bad("大きさが旧アプリの記録と違います");
  const path = `teams/${t.id}/${f.id}-${Math.random().toString(36).slice(2, 8)}.${extOf(f.fileName)}`;
  const { data, error } = await createSupabaseAdminClient().storage.from(EVENT_PHOTOS_BUCKET).createSignedUploadUrl(path);
  if (error || !data) return bad(translateStorageError(error?.message ?? "送り先を用意できませんでした").message, 500);
  return NextResponse.json({ path: data.path, token: data.token, bucket: EVENT_PHOTOS_BUCKET, mime: f.mime || "application/octet-stream" }, { headers: NO_STORE });
}

export async function PUT(req: Request) {
  const g = await requireLogin();
  if (g.response) return g.response;
  if (!(await canManage(g.user))) return bad("資料の取り込みは担当だけができます", 403);
  const b = ((await req.json().catch(() => null)) ?? {}) as Record<string, unknown>;
  const path = typeof b.path === "string" ? b.path : "";
  const sha = typeof b.sha256 === "string" ? b.sha256.toLowerCase() : "";
  const plan = await load();
  const t = plan.teams.find((x) => x.id === b.teamId);
  const f = t?.files.find((x) => x.id === b.fileId);
  if (!t || !f) return bad("資料の記録が見つかりません");
  if (!path.startsWith(`teams/${t.id}/${f.id}-`)) return bad("置き場所が正しくありません");
  const bucket = createSupabaseAdminClient().storage.from(EVENT_PHOTOS_BUCKET);
  const { data: blob, error } = await bucket.download(path);
  if (error || !blob) return bad("置いたファイルを読めませんでした", 500);
  const bytes = Buffer.from(await blob.arrayBuffer());
  const got = createHash("sha256").update(bytes).digest("hex");
  if (bytes.length !== f.size || (sha && got !== sha)) {
    await bucket.remove([path]).catch(() => null);
    return bad(`中身が控えと一致しませんでした（${f.fileName}）。結びつけていません`);
  }
  if (f.path) {
    await bucket.remove([path]).catch(() => null); // 先に入っていたら重ねない
    return NextResponse.json({ ok: true, already: true }, { headers: NO_STORE });
  }
  f.path = path;
  plan.updatedAt = new Date().toISOString();
  if (!(await serverPutContentRow(TEAMS_KEY, "admin", plan, g.user.email || g.user.id))) return bad("保存できませんでした", 500);
  return NextResponse.json({ ok: true, sha256: got, size: bytes.length }, { headers: NO_STORE });
}
