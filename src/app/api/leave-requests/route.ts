// 第122便: 休暇の申請 — 本人（自分の分）と管理者
//   GET    → { requests: 自分の申請, isAdmin }（管理者の一覧は /api/growth/learning/approval にまとめて返す）
//   POST   { id?, kind, span, start, end?, reason? } → 出す・直す（本人。直すと確認待ちに戻る。承認済みは直せない）
//   DELETE ?id= → 取り下げ（本人は確認待ち・差し戻しのものだけ。記録は「取り下げ」として残す）
import { NextResponse } from "next/server";
import { authorizeQualifications, fetchLeave, fetchLeaves, newLeaveId, saveLeave } from "@/lib/staff-file-server";
import { normalizeLeave } from "@/lib/leave-requests";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const hidden = () => NextResponse.json({ error: "Not Found" }, { status: 404 });
const bad = (m: string) => NextResponse.json({ error: m }, { status: 400 });
const fail = (e: unknown) => NextResponse.json({ error: e instanceof Error ? e.message : "処理に失敗しました" }, { status: 500 });

export async function GET() {
  const auth = await authorizeQualifications();
  if (!auth.ok) return hidden();
  try {
    return NextResponse.json({ requests: await fetchLeaves(auth.admin, auth.userId), isAdmin: auth.isAdmin });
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
  try {
    const prev = typeof body.id === "string" && body.id.startsWith("leave-") ? await fetchLeave(auth.admin, body.id) : null;
    if (body.id && (!prev || prev.userId !== auth.userId)) return hidden();
    if (prev && (prev.status === "approved" || prev.status === "cancelled")) return bad("承認済み・取り下げた申請は直せません（変えたいときは管理者へ）");
    const r = normalizeLeave(prev?.id ?? newLeaveId(), {
      ...body,
      userId: auth.userId,
      status: "pending",
      decidedBy: "",
      decidedByName: "",
      decidedAt: "",
      note: "",
      createdAt: prev?.createdAt ?? now,
      updatedAt: now,
    });
    if (!r) return bad("休む日を入れてください");
    const days = (new Date(r.end).getTime() - new Date(r.start).getTime()) / 86400000;
    if (days > 60) return bad("一度に出せるのは60日までです（産休・育休は人事手続きで扱います）");
    await saveLeave(auth.admin, r, auth.email || auth.userId);
    return NextResponse.json({ request: r });
  } catch (e) {
    return fail(e);
  }
}

export async function DELETE(req: Request) {
  const auth = await authorizeQualifications();
  if (!auth.ok) return hidden();
  const id = new URL(req.url).searchParams.get("id") ?? "";
  try {
    const r = id ? await fetchLeave(auth.admin, id) : null;
    if (!r || r.userId !== auth.userId) return hidden();
    if (r.status === "approved") return bad("承認済みの申請は、管理者に取り消しを頼んでください");
    await saveLeave(auth.admin, { ...r, status: "cancelled", updatedAt: new Date().toISOString() }, auth.email || auth.userId);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return fail(e);
  }
}
