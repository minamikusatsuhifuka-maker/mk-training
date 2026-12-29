// 第127便: 🤝 プロジェクト（院内の取り組みに、スタッフと外部のサポートメンバーが参加する）— 型と純関数
//
// - プロジェクトごとに参加者と権限を決める：見る（view）／コメント（comment）／編集（edit）
//   編集＝やること（タスク）の追加・完了・削除とコメント。プロジェクトの名前・参加者を決めるのは院長・河村（管理者）だけ
// - 外部メンバーに返すのは、参加しているプロジェクトの中身と、参加者の名前（所属）だけ。
//   スタッフの個人情報・人事情報・ほかの機能のデータは、このAPIからは一切返さない
// 保存先: content_store "partner_projects"（サーバーだけが読み書き）
export const PROJECTS_KEY = "partner_projects";

export type ProjectPerm = "view" | "comment" | "edit";
export const PROJECT_PERMS: { value: ProjectPerm; label: string; desc: string }[] = [
  { value: "view", label: "見る", desc: "中身を見るだけ" },
  { value: "comment", label: "コメント", desc: "見る＋コメントを書く" },
  { value: "edit", label: "編集", desc: "コメント＋やることの追加・完了" },
];
export type ProjectStatus = "active" | "paused" | "done";
export const PROJECT_STATUSES: { value: ProjectStatus; label: string }[] = [
  { value: "active", label: "進行中" },
  { value: "paused", label: "保留" },
  { value: "done", label: "完了" },
];

export type ProjectMember = { userId: string; kind: "staff" | "external" | "supporter"; perm: ProjectPerm };

/**
 * 第128便: 外部のサポートメンバー（ログインなし）。都筑さん・長谷川さん・事務長代行の神前さん・税理士・社労士など。
 * プロジェクトの参加者として名前・所属・役割を載せて管理するだけ（アカウントは作らない・ポータルは開けない）。
 * 参加者の userId は "s:<id>"。メモは院長・河村だけが見る
 */
export type Supporter = { id: string; name: string; org: string; role: string; memo: string; updatedAt: string };
export const SUPPORTER_ROLES = ["コンサルタント", "事務長代行", "税理士", "社会保険労務士", "その他"] as const;
export const supporterMemberId = (id: string) => `s:${id}`;
export function normalizeSupporters(v: unknown, formatName: (s: string) => string): Supporter[] {
  const items = (v as { supporters?: unknown } | null)?.supporters;
  const out: Supporter[] = [];
  for (const it of Array.isArray(items) ? items : []) {
    const o = it && typeof it === "object" ? (it as Record<string, unknown>) : {};
    const id = str(o.id, 40);
    const name = formatName(str(o.name, 60));
    if (!id || !name || out.some((x) => x.id === id)) continue;
    out.push({ id, name, org: str(o.org, 60), role: str(o.role, 30), memo: str(o.memo, 500), updatedAt: str(o.updatedAt, 40) });
  }
  return out;
}
export type ProjectTask = { id: string; title: string; owner: string; due: string; done: boolean; updatedAt: string };
export type ProjectPost = { id: string; userId: string; name: string; text: string; at: string };
export type Project = {
  id: string;
  title: string;
  purpose: string;
  status: ProjectStatus;
  due: string;
  members: ProjectMember[];
  tasks: ProjectTask[];
  posts: ProjectPost[];
  createdAt: string;
  updatedAt: string;
};

const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const ymd = (v: unknown) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : "");
const perm = (v: unknown): ProjectPerm => (v === "comment" || v === "edit" ? v : "view");

export function normalizeProject(v: unknown): Project | null {
  const o = v && typeof v === "object" ? (v as Record<string, unknown>) : null;
  if (!o) return null;
  const id = str(o.id, 40);
  const title = str(o.title, 80);
  if (!id || !title) return null;
  const members: ProjectMember[] = [];
  for (const m of Array.isArray(o.members) ? o.members : []) {
    const r = m && typeof m === "object" ? (m as Record<string, unknown>) : {};
    const userId = str(r.userId, 60);
    if (!userId || members.some((x) => x.userId === userId)) continue;
    const kind = userId.startsWith("s:") ? "supporter" : r.kind === "external" ? "external" : "staff";
    members.push({ userId, kind, perm: perm(r.perm) });
  }
  const tasks: ProjectTask[] = (Array.isArray(o.tasks) ? o.tasks : [])
    .map((t) => (t && typeof t === "object" ? (t as Record<string, unknown>) : {}))
    .map((t) => ({ id: str(t.id, 40), title: str(t.title, 120), owner: str(t.owner, 60), due: ymd(t.due), done: t.done === true, updatedAt: str(t.updatedAt, 40) }))
    .filter((t) => t.id && t.title)
    .slice(0, 200);
  const posts: ProjectPost[] = (Array.isArray(o.posts) ? o.posts : [])
    .map((p) => (p && typeof p === "object" ? (p as Record<string, unknown>) : {}))
    .map((p) => ({ id: str(p.id, 40), userId: str(p.userId, 60), name: str(p.name, 80), text: str(p.text, 2000), at: str(p.at, 40) }))
    .filter((p) => p.id && p.text)
    .slice(-500);
  return {
    id,
    title,
    purpose: str(o.purpose, 1000),
    status: o.status === "paused" || o.status === "done" ? o.status : "active",
    due: ymd(o.due),
    members,
    tasks,
    posts,
    createdAt: str(o.createdAt, 40),
    updatedAt: str(o.updatedAt, 40),
  };
}

export function normalizeProjects(v: unknown): Project[] {
  const items = (v as { projects?: unknown } | null)?.projects;
  return (Array.isArray(items) ? items : []).map(normalizeProject).filter((p): p is Project => !!p);
}

/** その人の権限（管理者は全プロジェクトを編集できる。参加していなければ null＝見られない） */
export function permOf(p: Project, userId: string, isAdmin: boolean): ProjectPerm | null {
  if (isAdmin) return "edit";
  return p.members.find((m) => m.userId === userId)?.perm ?? null;
}
export const canComment = (x: ProjectPerm | null) => x === "comment" || x === "edit";
export const canEdit = (x: ProjectPerm | null) => x === "edit";
export const newId = (prefix: string) => `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
