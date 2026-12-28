// 第119便: 学びの記録（講座）の承認API — **管理者のみ**（院長・河村さん。それ以外は404）
//   GET  → { items: 確認待ち・差し戻しの記録（名前・講座名・証跡の署名URL付き）, approvedCount }
//   POST { ids: string[], action: "approve"|"return"|"revoke", note? } → まとめて処理
import { NextResponse } from "next/server";
import { attachEvidenceUrls, authorizeGrowth, fetchCourses, fetchLearning, fetchLearningRow } from "@/lib/staff-growth-server";
import { badRequest, growthErrorResponse, hidden, readJson } from "@/lib/staff-growth-route";
import { APPROVAL_NOTE_MAX } from "@/lib/staff-growth";
import { applyApproval, isApprovalAction } from "@/lib/learning-approval-server";
import { resolveDisplayNames } from "@/lib/display-names-server";
import { formatPersonName } from "@/lib/staff-sheet";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await authorizeGrowth();
  if (!auth.ok || !auth.isAdmin) return hidden();
  try {
    const [{ records }, { courses }] = await Promise.all([fetchLearning(auth.admin), fetchCourses(auth.admin)]);
    const open = records.filter((r) => r.approval.status !== "approved");
    const signed = await attachEvidenceUrls(auth.admin, open);
    const names = await resolveDisplayNames([...new Set(open.map((r) => r.userId))]);
    const courseOf = new Map(courses.map((c) => [c.id, c]));
    const items = signed.records
      .map((r) => ({
        ...r,
        userName: formatPersonName(names.get(r.userId) || ""),
        courseName: courseOf.get(r.courseId)?.name ?? "（講座不明）",
        michiLinked: (courseOf.get(r.courseId)?.michiLearnIds.length ?? 0) > 0,
      }))
      .sort((a, b) => (a.approval.status === b.approval.status ? (a.updatedAt < b.updatedAt ? -1 : 1) : a.approval.status === "pending" ? -1 : 1));
    return NextResponse.json({ items, approvedCount: records.length - open.length });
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
