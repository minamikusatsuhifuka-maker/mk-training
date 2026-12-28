// 第119便: 学びの記録（講座）の承認API — **管理者のみ**（院長・河村さん。それ以外は404）
//   第120便: 資格・免許・賞状の承認も同じ口で（承認の入口は1つ）
//   GET  → { items: 講座の確認待ち・差し戻し, approvedCount, quals: 資格の確認待ち・差し戻し, expiring: 有効期限が近い資格 }
//   第122便: 休暇の申請も同じ口で（leaves: 確認待ち／upcomingLeaves: これからの承認済み）
//   POST { ids: string[], action: "approve"|"return"|"revoke", note?, kind?: "learning"|"qualification"|"leave" } → まとめて処理
import { NextResponse } from "next/server";
import { attachEvidenceUrls, authorizeGrowth, fetchCourses, fetchLearning, fetchLearningRow } from "@/lib/staff-growth-server";
import { badRequest, growthErrorResponse, hidden, readJson } from "@/lib/staff-growth-route";
import { APPROVAL_NOTE_MAX } from "@/lib/staff-growth";
import { applyApproval, isApprovalAction } from "@/lib/learning-approval-server";
import { resolveDisplayNames } from "@/lib/display-names-server";
import { formatPersonName } from "@/lib/staff-sheet";
import { fetchAllQualifications, fetchLeave, fetchLeaves, fetchQualification, saveLeave, saveQualification, signQualPhotos } from "@/lib/staff-file-server";
import { leaveKindLabel, leaveWhen } from "@/lib/leave-requests";
import { QUAL_EXPIRY_NOTICE_DAYS, qualKindLabel } from "@/lib/staff-file";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await authorizeGrowth();
  if (!auth.ok || !auth.isAdmin) return hidden();
  try {
    const [{ records }, { courses }, allQuals, allLeaves] = await Promise.all([
      fetchLearning(auth.admin),
      fetchCourses(auth.admin),
      fetchAllQualifications(auth.admin),
      fetchLeaves(auth.admin),
    ]);
    const open = records.filter((r) => r.approval.status !== "approved");
    const signed = await attachEvidenceUrls(auth.admin, open);
    const openQuals = allQuals.filter((q) => q.approval.status !== "approved");
    const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Tokyo" });
    const limit = new Date(Date.now() + QUAL_EXPIRY_NOTICE_DAYS * 86400000).toLocaleDateString("sv-SE", { timeZone: "Asia/Tokyo" });
    const expiringQ = allQuals.filter((q) => q.approval.status === "approved" && q.expiresOn && q.expiresOn <= limit);
    const leavesOpen = allLeaves.filter((l) => l.status === "pending" || l.status === "returned");
    const upcoming = allLeaves.filter((l) => l.status === "approved" && l.end >= today);
    const names = await resolveDisplayNames([...new Set([...open, ...openQuals, ...expiringQ, ...leavesOpen, ...upcoming].map((r) => r.userId))]);
    const nm = (uid: string) => formatPersonName(names.get(uid) || "");
    const quals = (await signQualPhotos(auth.admin, openQuals)).map((q) => ({ ...q, userName: nm(q.userId), kindLabel: qualKindLabel(q.kind) }));
    const expiring = expiringQ
      .map((q) => ({ id: q.id, userId: q.userId, userName: nm(q.userId), name: q.name, expiresOn: q.expiresOn, expired: q.expiresOn < today }))
      .sort((a, b) => (a.expiresOn < b.expiresOn ? -1 : 1));
    const courseOf = new Map(courses.map((c) => [c.id, c]));
    const items = signed.records
      .map((r) => ({
        ...r,
        userName: formatPersonName(names.get(r.userId) || ""),
        courseName: courseOf.get(r.courseId)?.name ?? "（講座不明）",
        michiLinked: (courseOf.get(r.courseId)?.michiLearnIds.length ?? 0) > 0,
      }))
      .sort((a, b) => (a.approval.status === b.approval.status ? (a.updatedAt < b.updatedAt ? -1 : 1) : a.approval.status === "pending" ? -1 : 1));
    const leaveView = (l: (typeof allLeaves)[number]) => ({ ...l, userName: nm(l.userId), kindLabel: leaveKindLabel(l.kind), when: leaveWhen(l) });
    const leaves = leavesOpen.sort((a, b) => (a.start < b.start ? -1 : 1)).map(leaveView);
    const upcomingLeaves = upcoming.sort((a, b) => (a.start < b.start ? -1 : 1)).slice(0, 30).map(leaveView);
    return NextResponse.json({ items, approvedCount: records.length - open.length, quals, expiring, leaves, upcomingLeaves });
  } catch (e) {
    return growthErrorResponse(e);
  }
}

export async function POST(req: Request) {
  const auth = await authorizeGrowth();
  if (!auth.ok || !auth.isAdmin) return hidden();
  const body = await readJson(req);
  if (!body) return badRequest("不正なリクエストです");
  const ids = Array.isArray(body.ids) ? [...new Set(body.ids.filter((x): x is string => typeof x === "string" && !!x))].slice(0, 100) : [];
  const action = body.action;
  const note = typeof body.note === "string" ? body.note.trim().slice(0, APPROVAL_NOTE_MAX) : "";
  if (ids.length === 0 || !isApprovalAction(action)) return badRequest("対象と操作を選んでください");
  if (action === "return" && !note) return badRequest("差し戻すときは、理由をひとこと書いてください");
  const actor = { id: auth.userId, name: formatPersonName(auth.userName || ""), email: auth.userEmail };
  if (body.kind === "leave") {
    try {
      const done: string[] = [];
      const now = new Date().toISOString();
      for (const id of ids) {
        const l = await fetchLeave(auth.admin, id);
        if (!l || l.status === "cancelled") continue;
        const status = action === "approve" ? ("approved" as const) : action === "return" ? ("returned" as const) : ("pending" as const);
        const keep = action === "revoke";
        await saveLeave(
          auth.admin,
          { ...l, status, decidedBy: keep ? "" : actor.email || actor.id, decidedByName: keep ? "" : actor.name, decidedAt: keep ? "" : now, note: action === "return" ? note : "", updatedAt: now },
          actor.email || actor.id
        );
        if (action !== "revoke") {
          const msg =
            action === "approve"
              ? `📝 休暇の申請（${leaveWhen(l)}）が承認されました`
              : `📝 休暇の申請（${leaveWhen(l)}）が差し戻されました（${note}）`;
          await auth.admin.from("portal_messages").insert({ thread_key: `notify:${l.userId}`, author_id: actor.id, kind: "text", body: msg }).then(() => {}, () => {});
        }
        done.push(id);
      }
      return NextResponse.json({ ok: true, done });
    } catch (e) {
      return growthErrorResponse(e);
    }
  }
  if (body.kind === "qualification") {
    try {
      const done: string[] = [];
      const now = new Date().toISOString();
      for (const id of ids) {
        const q = await fetchQualification(auth.admin, id);
        if (!q) continue;
        const approval =
          action === "revoke"
            ? { status: "pending" as const, by: "", byName: "", at: "", note: "" }
            : { status: action === "approve" ? ("approved" as const) : ("returned" as const), by: actor.email || actor.id, byName: actor.name, at: now, note: action === "return" ? note : "" };
        await saveQualification(auth.admin, { ...q, approval, updatedAt: now }, actor.email || actor.id);
        if (action !== "revoke") {
          const msg =
            action === "approve"
              ? `🪪 「${q.name}」が承認されました`
              : `🪪 「${q.name}」が差し戻されました（${note}）。直してもう一度保存してください`;
          await auth.admin.from("portal_messages").insert({ thread_key: `notify:${q.userId}`, author_id: actor.id, kind: "text", body: msg }).then(() => {}, () => {});
        }
        done.push(id);
      }
      return NextResponse.json({ ok: true, done });
    } catch (e) {
      return growthErrorResponse(e);
    }
  }
  try {
    const done: string[] = [];
    for (const id of ids) {
      const rec = await fetchLearningRow(auth.admin, id);
      if (!rec) continue;
      await applyApproval(auth.admin, rec, action, note, actor);
      done.push(id);
    }
    return NextResponse.json({ ok: true, done });
  } catch (e) {
    return growthErrorResponse(e);
  }
}
