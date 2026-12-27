// 第84便: みんなの担当・役割（誰が何を担当しているか）の中身。管理画面（院長・事務長＝管理者）で決める
// - 担当業務ごとに：名前・役割の概要・担当者（主担当／副担当・複数可）・相談先・担当期間・関係する機能・公開範囲
// - 変更のたびに履歴を残す（引き継ぎも履歴に残る）
// - 見られる権限（任された機能・連絡先・振り返り・ポートフォリオなど）はここでは変えない。今までどおり「任せる」の設定で決める
//   ここは「役割を共有する」場所で、個人情報や機密は載せない
export const ROLE_BOARD_KEY = "role_board";

export type DutyMember = { userId: string; name: string; kind: "main" | "sub" };
export type DutyLink = { label: string; href: string };
export type Duty = {
  id: string;
  name: string;
  summary: string;
  members: DutyMember[];
  consult: string; // 相談先（人の名前など）
  from: string; // 担当期間（YYYY-MM-DD・空＝決めない）
  to: string;
  links: DutyLink[];
  visibility: "all" | "admin"; // all＝スタッフ全員／admin＝管理者だけ（準備中の下書き）
  updatedAt?: string;
};
export type RoleHistory = { at: string; by: string; text: string };
export type RoleBoard = { duties: Duty[]; history: RoleHistory[]; updatedAt?: string };

const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const ymd = (v: unknown) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : "");

export function normalizeDuty(raw: unknown): Duty | null {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const name = str(r.name, 40);
  if (!name) return null;
  const members = (Array.isArray(r.members) ? r.members : [])
    .map((m) => (m && typeof m === "object" ? (m as Record<string, unknown>) : {}))
    .filter((m) => typeof m.userId === "string" && m.userId)
    .map((m) => ({ userId: String(m.userId).slice(0, 64), name: str(m.name, 40), kind: m.kind === "sub" ? "sub" : "main" }) as DutyMember)
    .slice(0, 12);
  const links = (Array.isArray(r.links) ? r.links : [])
    .map((l) => (l && typeof l === "object" ? (l as Record<string, unknown>) : {}))
    .filter((l) => typeof l.href === "string" && /^\/[a-z0-9\-/]*$/i.test(String(l.href)))
    .map((l) => ({ label: str(l.label, 40), href: String(l.href) }))
    .slice(0, 6);
  return {
    id: str(r.id, 40) || `d${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
    name,
    summary: str(r.summary, 300),
    members,
    consult: str(r.consult, 60),
    from: ymd(r.from),
    to: ymd(r.to),
    links,
    visibility: r.visibility === "admin" ? "admin" : "all",
    updatedAt: typeof r.updatedAt === "string" ? r.updatedAt : undefined,
  };
}

export function normalizeBoard(raw: unknown): RoleBoard {
  const r = (raw && typeof raw === "object" ? raw : {}) as Partial<RoleBoard>;
  const duties = (Array.isArray(r.duties) ? r.duties : []).map(normalizeDuty).filter((d): d is Duty => !!d).slice(0, 200);
  const history = (Array.isArray(r.history) ? r.history : [])
    .filter((h) => h && typeof h.at === "string" && typeof h.text === "string")
    .map((h) => ({ at: h.at, by: String(h.by ?? ""), text: String(h.text).slice(0, 200) }))
    .slice(0, 300);
  return { duties, history, updatedAt: r.updatedAt };
}

/** 前と後をくらべて、履歴に残す文を作る */
export function diffText(before: Duty | undefined, after: Duty | undefined): string | null {
  const who = (d?: Duty) => (d?.members ?? []).map((m) => `${m.name}${m.kind === "sub" ? "（副）" : ""}`).join("・") || "なし";
  if (!before && after) return `「${after.name}」を追加（担当：${who(after)}）`;
  if (before && !after) return `「${before.name}」を削除`;
  if (!before || !after) return null;
  const parts: string[] = [];
  if (before.name !== after.name) parts.push(`名前「${before.name}」→「${after.name}」`);
  if (who(before) !== who(after)) parts.push(`担当 ${who(before)} → ${who(after)}`);
  if (before.consult !== after.consult) parts.push(`相談先 ${before.consult || "なし"} → ${after.consult || "なし"}`);
  if (before.from !== after.from || before.to !== after.to) parts.push(`期間 ${after.from || "—"}〜${after.to || "—"}`);
  if (before.visibility !== after.visibility) parts.push(after.visibility === "all" ? "スタッフ全員に公開" : "管理者だけに戻す");
  if (before.summary !== after.summary || JSON.stringify(before.links) !== JSON.stringify(after.links)) parts.push("概要・関係する機能を更新");
  return parts.length ? `「${after.name}」：${parts.join("／")}` : null;
}
