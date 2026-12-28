// 第119便: 学びの記録（講座）の承認 — 承認・差し戻し・取り消しと、道しるべ・本人への知らせへの反映を1か所で行う
//   承認できるのは管理者（院長・河村さん）だけ（院長の決定 2026-12-28）
//   承認 → 講座につないだ道しるべの学びのステップの「①学ぶ」に印（courseApproved）。必須の学びは承認済みの記録だけで判定
//   取り消し・本人が講座や参加日を変えた → その記録で付いた印だけ外す
import type { GrowthAdminClient } from "./staff-growth-server";
import { fetchCourse, recordGrowthLog, saveLearning } from "./staff-growth-server";
import { loadProgress, saveProgress } from "./michi-progress-server";
import { applyCourseApproval } from "./michi-progress";
import { APPROVAL_LABEL, PENDING_APPROVAL, type LearningApproval, type LearningRecord } from "./staff-growth";

export type ApprovalAction = "approve" | "return" | "revoke";
export const isApprovalAction = (v: unknown): v is ApprovalAction => v === "approve" || v === "return" || v === "revoke";

type Actor = { id: string; name: string; email: string };

/** 道しるべの印を付ける／外す（講座に道しるべの学びがつないであるときだけ） */
export async function syncMichiForRecord(admin: GrowthAdminClient, rec: LearningRecord, approved: boolean, actor: Actor): Promise<number> {
  const course = await fetchCourse(admin, rec.courseId);
  const ids = course?.michiLearnIds ?? [];
  if (ids.length === 0) return 0;
  const now = new Date().toISOString();
  const p = await loadProgress(admin, rec.userId);
  const next = applyCourseApproval(p, ids, rec.id, approved ? { by: actor.id, byName: actor.name, at: now } : null, now);
  if (next === p) return 0;
  await saveProgress(admin, next, actor.email || actor.id);
  return ids.length;
}

/** 本人への知らせ（ホームの通知に出る。連絡の一覧には出ない） */
async function notifyOwner(admin: GrowthAdminClient, rec: LearningRecord, courseName: string, a: LearningApproval, actorId: string) {
  const body =
    a.status === "approved"
      ? `🎓 学びの記録「${courseName}」が承認されました`
      : a.status === "returned"
        ? `🎓 学びの記録「${courseName}」が差し戻されました${a.note ? `（${a.note}）` : ""}。直してもう一度保存してください`
        : "";
  if (!body) return;
  try {
    await admin.from("portal_messages").insert({ thread_key: `notify:${rec.userId}`, author_id: actorId, kind: "text", body });
  } catch {
    /* 知らせが送れなくても承認は済んでいる */
  }
}

export async function applyApproval(
  admin: GrowthAdminClient,
  rec: LearningRecord,
  action: ApprovalAction,
  note: string,
  actor: Actor
): Promise<LearningRecord> {
  const now = new Date().toISOString();
  const approval: LearningApproval =
    action === "revoke"
      ? { ...PENDING_APPROVAL }
      : { status: action === "approve" ? "approved" : "returned", by: actor.email || actor.id, byName: actor.name, at: now, note: action === "return" ? note : "" };
  const wasApproved = rec.approval.status === "approved";
  const next: LearningRecord = { ...rec, approval, updatedAt: now };
  await saveLearning(admin, next, actor.email || actor.id);
  if (approval.status === "approved" && !wasApproved) await syncMichiForRecord(admin, next, true, actor);
  if (approval.status !== "approved" && wasApproved) await syncMichiForRecord(admin, next, false, actor);
  const course = await fetchCourse(admin, rec.courseId);
  const courseName = course?.name ?? "（講座不明）";
  await recordGrowthLog(admin, {
    by: actor.email || actor.id,
    action: action === "approve" ? "承認" : action === "return" ? "差し戻し" : "承認の取り消し",
    kind: "学びの記録",
    target: "管理者",
    changes: [{ field: "承認", before: APPROVAL_LABEL[rec.approval.status], after: APPROVAL_LABEL[approval.status] }],
  });
  if (action !== "revoke") await notifyOwner(admin, next, courseName, approval, actor.id);
  return next;
}
