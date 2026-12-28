// 第122便: 📝 休暇の申請 — 本人が出す → 管理者が「✅ 承認」で承認すると確定（講座・資格と同じ入口）
//   保存は clinic_hiring_docs（service-role だけ・RLS全拒否）の record_type "leave_request"。新しい表・SQLは要らない
//   見られるのは本人と管理者だけ（理由に体調などが書かれることがあるため）
//   物品の発注は「🔍物品検索」アプリ、立替・経費はLINEの申請（別のアプリ）。ここには作らない（入口を二重にしない）
export const LEAVE_TYPE = "leave_request";

export const LEAVE_KINDS = [
  { value: "paid", label: "有給休暇", icon: "🌴" },
  { value: "special", label: "特別休暇（慶弔など）", icon: "🎗️" },
  { value: "other", label: "その他の休み", icon: "📝" },
] as const;
export type LeaveKind = (typeof LEAVE_KINDS)[number]["value"];
export const LEAVE_SPANS = [
  { value: "full", label: "1日" },
  { value: "am", label: "午前だけ" },
  { value: "pm", label: "午後だけ" },
] as const;
export type LeaveSpan = (typeof LEAVE_SPANS)[number]["value"];
export type LeaveStatus = "pending" | "approved" | "returned" | "cancelled";
export const LEAVE_STATUS_LABEL: Record<LeaveStatus, string> = { pending: "確認待ち", approved: "承認済み", returned: "差し戻し", cancelled: "取り下げ" };
export const LEAVE_REASON_MAX = 200;

export type LeaveRequest = {
  id: string;
  userId: string;
  kind: LeaveKind;
  span: LeaveSpan;
  /** 休む日（1日だけなら start=end）YYYY-MM-DD */
  start: string;
  end: string;
  reason: string;
  status: LeaveStatus;
  decidedBy: string;
  decidedByName: string;
  decidedAt: string;
  note: string;
  createdAt: string;
  updatedAt: string;
};

const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const ymd = (v: unknown) => {
  const x = str(v, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(x) ? x : "";
};

export function normalizeLeave(id: string, raw: unknown): LeaveRequest | null {
  if (!raw || typeof raw !== "object") return null;
  const g = raw as Record<string, unknown>;
  const userId = str(g.userId, 80);
  const start = ymd(g.start);
  if (!userId || !start) return null;
  let end = ymd(g.end) || start;
  if (end < start) end = start;
  const kind = (LEAVE_KINDS.map((k) => k.value) as string[]).includes(g.kind as string) ? (g.kind as LeaveKind) : "paid";
  // 半日は1日だけ
  const span = g.span === "am" || g.span === "pm" ? g.span : "full";
  const status: LeaveStatus = g.status === "approved" || g.status === "returned" || g.status === "cancelled" ? g.status : "pending";
  return {
    id,
    userId,
    kind,
    span,
    start,
    end: span === "full" ? end : start,
    reason: str(g.reason, LEAVE_REASON_MAX),
    status,
    decidedBy: str(g.decidedBy, 200),
    decidedByName: str(g.decidedByName, 100),
    decidedAt: str(g.decidedAt, 40),
    note: str(g.note, 200),
    createdAt: str(g.createdAt, 40),
    updatedAt: str(g.updatedAt, 40),
  };
}

const WD = ["日", "月", "火", "水", "木", "金", "土"];
const md = (d: string) => {
  const x = new Date(`${d}T00:00:00+09:00`);
  return `${x.getMonth() + 1}/${x.getDate()}(${WD[x.getDay()]})`;
};
export function leaveWhen(r: Pick<LeaveRequest, "start" | "end" | "span">): string {
  const span = r.span === "am" ? " 午前" : r.span === "pm" ? " 午後" : "";
  return r.start === r.end ? `${md(r.start)}${span}` : `${md(r.start)}〜${md(r.end)}`;
}
export const leaveKindLabel = (k: LeaveKind) => LEAVE_KINDS.find((x) => x.value === k)?.label ?? "";
export const sortLeaves = (list: LeaveRequest[]) => list.slice().sort((a, b) => (a.start === b.start ? (a.createdAt < b.createdAt ? 1 : -1) : a.start < b.start ? 1 : -1));
