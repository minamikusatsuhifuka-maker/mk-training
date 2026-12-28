// 第119便: 学びの記録（講座）の承認 — 画面側の呼び出し
import type { LearningRecord } from "./staff-growth";
import type { Qualification } from "./staff-file";
import type { LeaveRequest } from "./leave-requests";

export type ApprovalItem = LearningRecord & { userName: string; courseName: string; michiLinked: boolean };

export type QualApprovalItem = Qualification & { userName: string; kindLabel: string };
export type ExpiringQual = { id: string; userId: string; userName: string; name: string; expiresOn: string; expired: boolean };

export type LeaveApprovalItem = LeaveRequest & { userName: string; kindLabel: string; when: string };

export async function fetchApprovalQueue(): Promise<{
  items: ApprovalItem[];
  approvedCount: number;
  quals: QualApprovalItem[];
  expiring: ExpiringQual[];
  leaves: LeaveApprovalItem[];
  upcomingLeaves: LeaveApprovalItem[];
}> {
  const res = await fetch("/api/growth/learning/approval", { cache: "no-store" });
  if (!res.ok) throw new Error("読み込めませんでした");
  return res.json();
}

export async function postApproval(
  ids: string[],
  action: "approve" | "return" | "revoke",
  note = "",
  kind: "learning" | "qualification" | "leave" = "learning"
): Promise<void> {
  const res = await fetch("/api/growth/learning/approval", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ids, action, note, kind }),
  });
  const j = (await res.json().catch(() => ({}))) as { error?: string };
  if (!res.ok) throw new Error(j.error || "保存できませんでした");
}
