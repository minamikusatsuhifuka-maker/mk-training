// 第169便: 👥 チーム — 旧院内アプリ「チームボード（team-board）」をポータルへ統合
// チーム（常設・プロジェクト）／メンバー（リーダー・メンバー・サポート）／取り組み（次・進行中・並行・完了）／タスク（手順・サポート）／チームの声（返信・いいね）
// 保存先：content_store の team_plan（サーバー専用。読み書きは /api/teams だけ）
export const TEAMS_KEY = "team_plan";
export const TEAMS_ITEM_KEY = "teams";
export const TEAMS_FEATURE = "teams";

export type TRole = "leader" | "member" | "support";
export type TStatus = "next" | "doing" | "parallel" | "done";
export const ROLE_LABEL: Record<TRole, string> = { leader: "リーダー", member: "メンバー", support: "サポート" };
export const STATUS_LABEL: Record<TStatus, string> = { next: "次にやる", doing: "進行中", parallel: "並行", done: "完了" };
export const STATUSES: TStatus[] = ["doing", "next", "parallel", "done"];

export type TMember = { uid: string; role: TRole; joinedOn: string; leftOn: string };
export type TStep = { id: string; title: string; done: boolean; doneAt: string; doneBy: string };
export type TTask = { id: string; initiativeId: string; title: string; status: TStatus; assignee: string; supporters: string[]; due: string; progress: number; steps: TStep[]; archived: boolean; completedAt: string; legacyId: string };
export type TInitiative = { id: string; title: string; description: string; status: TStatus; owner: string; assignees: string[]; startsOn: string; endsOn: string; progress: number; archived: boolean; completedAt: string; legacyId: string };
export type TMessage = { id: string; parentId: string; author: string; body: string; at: string; likes: string[]; archived: boolean; legacyId: string };
export type TTeam = {
  id: string;
  name: string;
  kind: "standing" | "project";
  goal: string;
  vision: string;
  startsOn: string;
  endsOn: string;
  color: string;
  archived: boolean;
  order: number;
  members: TMember[];
  initiatives: TInitiative[];
  tasks: TTask[];
  messages: TMessage[];
  legacyId: string;
  updatedAt: string;
};
export type TeamPlan = { teams: TTeam[]; importLog: { at: string; by: string; summary: string }[]; updatedAt: string };

const s = (v: unknown, max = 500) => (v == null ? "" : String(v).slice(0, max));
const arr = (v: unknown) => (Array.isArray(v) ? v : []);
const st = (v: unknown): TStatus => (["next", "doing", "parallel", "done"].includes(String(v)) ? (String(v) as TStatus) : "next");
const pct = (v: unknown) => Math.min(100, Math.max(0, Math.round(Number(v) || 0)));
export const newTId = (p = "t") => `${p}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

export function normalizeTeam(v: unknown): TTeam | null {
  const o = (v ?? {}) as Record<string, unknown>;
  const name = s(o.name, 80).trim();
  if (!name) return null;
  return {
    id: s(o.id, 80) || newTId("tm"),
    name,
    kind: o.kind === "project" ? "project" : "standing",
    goal: s(o.goal, 1000),
    vision: s(o.vision, 1000),
    startsOn: s(o.startsOn, 10),
    endsOn: s(o.endsOn, 10),
    color: /^#[0-9a-f]{6}$/i.test(s(o.color)) ? s(o.color) : "#6E8B74",
    archived: o.archived === true,
    order: Number(o.order) || 0,
    members: arr(o.members).map((m) => {
      const x = (m ?? {}) as Record<string, unknown>;
      return { uid: s(x.uid, 120), role: (["leader", "member", "support"].includes(String(x.role)) ? x.role : "member") as TRole, joinedOn: s(x.joinedOn, 10), leftOn: s(x.leftOn, 10) };
    }).filter((m) => m.uid),
    initiatives: arr(o.initiatives).map((i) => {
      const x = (i ?? {}) as Record<string, unknown>;
      return { id: s(x.id, 80) || newTId("in"), title: s(x.title, 200), description: s(x.description, 2000), status: st(x.status), owner: s(x.owner, 120), assignees: arr(x.assignees).map((a) => s(a, 120)).filter(Boolean), startsOn: s(x.startsOn, 10), endsOn: s(x.endsOn, 10), progress: pct(x.progress), archived: x.archived === true, completedAt: s(x.completedAt, 40), legacyId: s(x.legacyId, 80) };
    }).filter((i) => i.title),
    tasks: arr(o.tasks).map((t) => {
      const x = (t ?? {}) as Record<string, unknown>;
      return {
        id: s(x.id, 80) || newTId("tk"),
        initiativeId: s(x.initiativeId, 80),
        title: s(x.title, 200),
        status: st(x.status),
        assignee: s(x.assignee, 120),
        supporters: arr(x.supporters).map((a) => s(a, 120)).filter(Boolean),
        due: s(x.due, 10),
        progress: pct(x.progress),
        steps: arr(x.steps).map((p) => {
          const y = (p ?? {}) as Record<string, unknown>;
          return { id: s(y.id, 80) || newTId("sp"), title: s(y.title, 200), done: y.done === true, doneAt: s(y.doneAt, 40), doneBy: s(y.doneBy, 120) };
        }).filter((p) => p.title),
        archived: x.archived === true,
        completedAt: s(x.completedAt, 40),
        legacyId: s(x.legacyId, 80),
      };
    }).filter((t) => t.title),
    messages: arr(o.messages).map((m) => {
      const x = (m ?? {}) as Record<string, unknown>;
      return { id: s(x.id, 80) || newTId("ms"), parentId: s(x.parentId, 80), author: s(x.author, 120), body: s(x.body, 4000), at: s(x.at, 40), likes: arr(x.likes).map((a) => s(a, 120)).filter(Boolean), archived: x.archived === true, legacyId: s(x.legacyId, 80) };
    }).filter((m) => m.body),
    legacyId: s(o.legacyId, 80),
    updatedAt: s(o.updatedAt, 40),
  };
}

export function normalizeTeamPlan(v: unknown): TeamPlan {
  const o = (v ?? {}) as Record<string, unknown>;
  return {
    teams: arr(o.teams).map(normalizeTeam).filter((t): t is TTeam => !!t).sort((a, b) => a.order - b.order),
    importLog: arr(o.importLog).map((l) => {
      const x = (l ?? {}) as Record<string, unknown>;
      return { at: s(x.at, 40), by: s(x.by, 120), summary: s(x.summary, 500) };
    }).slice(0, 50),
    updatedAt: s(o.updatedAt, 40),
  };
}

/** タスクの進み具合：手順があれば手順の✓の割合、なければ入れた値 */
export const taskProgress = (t: TTask) => (t.status === "done" ? 100 : t.steps.length ? Math.round((t.steps.filter((p) => p.done).length / t.steps.length) * 100) : t.progress);
export const isMember = (t: TTeam, uid: string) => t.members.some((m) => m.uid === uid && !m.leftOn);
export const isLeader = (t: TTeam, uid: string) => t.members.some((m) => m.uid === uid && !m.leftOn && m.role === "leader");

/** 旧アプリの全データから、チームを作る。人は旧名簿 id → ポータルの userId（合わない人は "n:名前"） */
export function teamsFromOld(all: Record<string, unknown>, personOf: (oldStaffId: string) => string): TTeam[] {
  const rows = (k: string) => arr(all[k]) as Record<string, unknown>[];
  const P = (id: unknown) => (id ? personOf(String(id)) : "");
  const initAssignees = rows("team_board_initiative_assignees");
  const supporters = rows("team_board_task_supporters");
  const steps = rows("team_board_task_steps");
  const likes = rows("team_board_message_likes");
  const iMap = new Map<string, string>();
  const mMap = new Map<string, string>();
  const out: TTeam[] = [];
  for (const b of rows("team_boards")) {
    const tid = String(b.id);
    const initiatives = rows("team_board_initiatives").filter((i) => String(i.team_id) === tid).map((i) => {
      const id = newTId("in");
      iMap.set(String(i.id), id);
      return { id, title: i.title, description: i.description, status: i.status, owner: P(i.owner_id), assignees: initAssignees.filter((a) => a.initiative_id === i.id).map((a) => P(a.staff_id)), startsOn: i.starts_on, endsOn: i.ends_on, progress: i.progress, archived: i.archived === true, completedAt: i.completed_at, legacyId: String(i.id) };
    });
    const tasks = rows("team_board_tasks").filter((t) => String(t.team_id) === tid).map((t) => ({
      id: newTId("tk"),
      initiativeId: t.initiative_id ? iMap.get(String(t.initiative_id)) ?? "" : "",
      title: t.title,
      status: t.status,
      assignee: P(t.assignee_id),
      supporters: supporters.filter((x) => x.task_id === t.id).map((x) => P(x.staff_id)),
      due: t.due_date,
      progress: t.progress,
      steps: steps.filter((x) => x.task_id === t.id).sort((a, b) => Number(a.sort_order ?? 0) - Number(b.sort_order ?? 0)).map((x) => ({ id: newTId("sp"), title: x.title, done: x.done === true, doneAt: x.done_at, doneBy: P(x.done_by) })),
      archived: t.archived === true,
      completedAt: t.completed_at,
      legacyId: String(t.id),
    }));
    const msgs = rows("team_board_messages").filter((m) => String(m.team_id) === tid).sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)));
    for (const m of msgs) mMap.set(String(m.id), newTId("ms"));
    const messages = msgs.map((m) => ({ id: mMap.get(String(m.id)), parentId: m.parent_id ? mMap.get(String(m.parent_id)) ?? "" : "", author: P(m.author_id), body: m.body, at: m.created_at, likes: likes.filter((l) => l.message_id === m.id).map((l) => P(l.staff_id)), archived: m.archived === true, legacyId: String(m.id) }));
    const team = normalizeTeam({
      id: newTId("tm"),
      name: b.name,
      kind: b.kind,
      goal: b.goal,
      vision: b.vision,
      startsOn: b.starts_on,
      endsOn: b.ends_on,
      color: b.theme_color,
      archived: b.archived === true,
      order: b.sort_order,
      members: rows("team_board_members").filter((m) => String(m.team_id) === tid).map((m) => ({ uid: P(m.staff_id), role: m.role, joinedOn: m.joined_on, leftOn: m.left_on })),
      initiatives,
      tasks,
      messages,
      legacyId: tid,
    });
    if (team) out.push(team);
  }
  return out;
}
