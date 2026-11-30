// 第12便: 職種を管理者が直す（院長の意向・本人のプロフィールの「職種」と同じ値を書き換える）。非許可は404
//   GET  ?user=<userId> → { roles: [{id,label}], current }
//   POST { userId, role } → 保存（role は設定済みの役職idだけ。空＝未設定に戻す）

import { NextResponse } from "next/server";
import { authorizeStaffFile } from "@/lib/staff-file-server";
import { loadProfileServer, saveProfileServer } from "@/lib/staff-profiles-server";
import { loadProfileRoleConfig } from "@/lib/profile-roles";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const hidden = () => NextResponse.json({ error: "Not Found" }, { status: 404 });

export async function GET(req: Request) {
  const auth = await authorizeStaffFile();
  if (!auth.ok || !auth.isAdmin) return hidden();
  const userId = new URL(req.url).searchParams.get("user") ?? "";
  const roles = (await loadProfileRoleConfig()).filter((r) => !r.hidden).map((r) => ({ id: r.id, label: r.label }));
  const current = userId ? (await loadProfileServer(auth.admin, userId)).role : "";
  return NextResponse.json({ roles, current });
}

export async function POST(req: Request) {
  const auth = await authorizeStaffFile();
  if (!auth.ok || !auth.isAdmin) return hidden();
  let body: { userId?: unknown; role?: unknown };
  try {
    body = (await req.json()) as { userId?: unknown; role?: unknown };
  } catch {
    return NextResponse.json({ error: "不正なリクエストです" }, { status: 400 });
  }
  const userId = typeof body.userId === "string" ? body.userId : "";
  const role = typeof body.role === "string" ? body.role : "";
  if (!userId) return NextResponse.json({ error: "userId は必須です" }, { status: 400 });
  const roles = await loadProfileRoleConfig();
  if (role && !roles.some((r) => r.id === role)) {
    return NextResponse.json({ error: "その職種は設定にありません（管理画面のプロフィール項目管理で追加できます）" }, { status: 400 });
  }
  try {
    const profile = await loadProfileServer(auth.admin, userId);
    if (!profile.name) {
      return NextResponse.json(
        { error: "本人のプロフィール（氏名）がまだ登録されていません。本人の登録後に設定できます" },
        { status: 409 }
      );
    }
    await saveProfileServer(auth.admin, { ...profile, role });
    return NextResponse.json({ ok: true, role });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "保存に失敗しました" }, { status: 500 });
  }
}
