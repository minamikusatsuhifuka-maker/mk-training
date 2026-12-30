// 第169便: 👥 チーム — 旧院内アプリ「チームボード（team-board）」をポータルへ統合
// チーム（常設・プロジェクト）／メンバー（リーダー・メンバー・サポート）／取り組み（次・進行中・並行・完了）／タスク（手順・サポート）／チームの声（返信・いいね）
// 保存先：content_store の team_plan（サーバー専用。読み書きは /api/teams だけ）
export const TEAMS_KEY = "team_plan";
export const TEAMS_ITEM_KEY = "teams";
export const TEAMS_FEATURE = "teams";

export type TRole = "leader" | "member" | "support";
export type TStatus = "next" | "doing" | "parallel" | "done";
export const ROLE_LABEL: Record<TRole, string> = { leader: "リーダー", member: "メンバー", support: "サポート" };
// 旧アプリと同じ呼び名（task_status_settings：未着手・進行中・確認中・完了）
export const STATUS_LABEL: Record<TStatus, string> = { next: "未着手", doing: "進行中", parallel: "確認中", done: "完了" };
export const STATUSES: TStatus[] = ["doing", "next", "parallel", "done"];

export type TMember = { uid: string; role: TRole; joinedOn: string; leftOn: string };
export type TStep = { id: string; title: string; done: boolean; doneAt: string; doneBy: string };
export type TTask = { id: string; initiativeId: string; title: string; status: TStatus; assignee: string; supporters: string[]; due: string; progress: number; steps: TStep[]; archived: boolean; completedAt: string; likes: string[]; legacyId: string };
export type TInitiative = { id: string; title: string; description: string; status: TStatus; owner: string; assignees: string[]; startsOn: string; endsOn: string; progress: number; archived: boolean; completedAt: string; likes: string[]; legacyId: string };
export type TMessage = { id: string; parentId: string; author: string; body: string; at: string; likes: string[]; archived: boolean; legacyId: string };
export type TLink = { id: string; kind: "link" | "sheet" | "form"; title: string; url: string; description: string; initiativeId: string; taskId: string; pinned: boolean; archived: boolean; by: string; at: string; legacyId: string };
export type TFile = { id: string; title: string; fileName: string; mime: string; size: number; path: string; initiativeId: string; by: string; at: string; archived: boolean; legacyId: string; legacyPath: string; url?: string };
export type TSchedule = { id: string; title: string; stage: string; label: string; initiativeId: string; owner: string; members: string[]; eventOn: string; eventUntil: string; eventDates: string[]; allYear: boolean; monthlyDuty: boolean; planFrom: string; planTo: string; nextAction: string; nextActionDue: string; archived: boolean; legacyId: string };
export const LINK_KIND_LABEL: Record<TLink["kind"], string> = { link: "🔗 リンク", sheet: "📊 シート", form: "📝 フォーム" };
export const STAGE_LABEL: Record<string, string> = { idea: "アイデア", preparing: "準備中", doing: "実施中", done: "完了" };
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
  links: TLink[];
  files: TFile[];
  schedules: TSchedule[];
  likes: string[];
  legacyId: string;
  updatedAt: string;
};
export type TeamPlan = { teams: TTeam[]; guide: { usage: string; cautions: string }; importLog: { at: string; by: string; summary: string }[]; updatedAt: string };

const s = (v: unknown, max = 500) => (v == null ? "" : String(v).slice(0, max));
const arr = (v: unknown) => (Array.isArray(v) ? v : []);
const st = (v: unknown): TStatus => (["next", "doing", "parallel", "done"].includes(String(v)) ? (String(v) as TStatus) : "next");
const ids = (v: unknown) => arr(v).map((a) => s(a, 120)).filter(Boolean);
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
      return { id: s(x.id, 80) || newTId("in"), title: s(x.title, 200), description: s(x.description, 4000), status: st(x.status), owner: s(x.owner, 120), assignees: ids(x.assignees), startsOn: s(x.startsOn, 10), endsOn: s(x.endsOn, 10), progress: pct(x.progress), archived: x.archived === true, completedAt: s(x.completedAt, 40), likes: ids(x.likes), legacyId: s(x.legacyId, 80) };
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
        likes: ids(x.likes),
        legacyId: s(x.legacyId, 80),
      };
    }).filter((t) => t.title),
    messages: arr(o.messages).map((m) => {
      const x = (m ?? {}) as Record<string, unknown>;
      return { id: s(x.id, 80) || newTId("ms"), parentId: s(x.parentId, 80), author: s(x.author, 120), body: s(x.body, 4000), at: s(x.at, 40), likes: arr(x.likes).map((a) => s(a, 120)).filter(Boolean), archived: x.archived === true, legacyId: s(x.legacyId, 80) };
    }).filter((m) => m.body),
    links: arr(o.links).map((l) => {
      const x = (l ?? {}) as Record<string, unknown>;
      return { id: s(x.id, 80) || newTId("ln"), kind: (["link", "sheet", "form"].includes(String(x.kind)) ? x.kind : "link") as TLink["kind"], title: s(x.title, 200), url: /^https?:\/\//.test(s(x.url, 2000)) ? s(x.url, 2000) : "", description: s(x.description, 2000), initiativeId: s(x.initiativeId, 80), taskId: s(x.taskId, 80), pinned: x.pinned === true, archived: x.archived === true, by: s(x.by, 120), at: s(x.at, 40), legacyId: s(x.legacyId, 80) };
    }).filter((l) => l.url),
    files: arr(o.files).map((f) => {
      const x = (f ?? {}) as Record<string, unknown>;
      return { id: s(x.id, 80) || newTId("fl"), title: s(x.title, 200), fileName: s(x.fileName, 200), mime: s(x.mime, 120), size: Number(x.size) || 0, path: s(x.path, 300), initiativeId: s(x.initiativeId, 80), by: s(x.by, 120), at: s(x.at, 40), archived: x.archived === true, legacyId: s(x.legacyId, 80), legacyPath: s(x.legacyPath, 300) };
    }),
    schedules: arr(o.schedules).map((c) => {
      const x = (c ?? {}) as Record<string, unknown>;
      return { id: s(x.id, 80) || newTId("sc"), title: s(x.title, 200), stage: s(x.stage, 20), label: s(x.label, 60), initiativeId: s(x.initiativeId, 80), owner: s(x.owner, 120), members: ids(x.members), eventOn: s(x.eventOn, 10), eventUntil: s(x.eventUntil, 10), eventDates: arr(x.eventDates).map((d) => s(d, 10)).filter(Boolean), allYear: x.allYear === true, monthlyDuty: x.monthlyDuty === true, planFrom: s(x.planFrom, 10), planTo: s(x.planTo, 10), nextAction: s(x.nextAction, 500), nextActionDue: s(x.nextActionDue, 10), archived: x.archived === true, legacyId: s(x.legacyId, 80) };
    }).filter((c) => c.title),
    likes: ids(o.likes),
    legacyId: s(o.legacyId, 80),
    updatedAt: s(o.updatedAt, 40),
  };
}

export function normalizeTeamPlan(v: unknown): TeamPlan {
  const o = (v ?? {}) as Record<string, unknown>;
  return {
    teams: arr(o.teams).map(normalizeTeam).filter((t): t is TTeam => !!t).sort((a, b) => a.order - b.order),
    guide: { usage: s(((o.guide ?? {}) as Record<string, unknown>).usage, 8000), cautions: s(((o.guide ?? {}) as Record<string, unknown>).cautions, 8000) },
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

/** 旧アプリの全データから、チームを作る。人は旧名簿 id → ポータルの userId（合わない人は "n:名前"）
 *  チーム・メンバー・取り組み（担当・👍）・タスク（手順・サポート・👍）・チームの声（返信・👍）・リンク・資料（ファイルの中身は別に取り込む）・予定 */
export function teamsFromOld(all: Record<string, unknown>, personOf: (oldStaffId: string) => string): TTeam[] {
  const rows = (k: string) => arr(all[k]) as Record<string, unknown>[];
  const P = (id: unknown) => (id ? personOf(String(id)) : "");
  const by = <T extends Record<string, unknown>>(list: T[], key: string) => {
    const m = new Map<string, T[]>();
    for (const r of list) {
      const k = String(r[key] ?? "");
      if (!m.has(k)) m.set(k, []);
      m.get(k)!.push(r);
    }
    return (k: unknown) => m.get(String(k ?? "")) ?? [];
  };
  const ord = (a: Record<string, unknown>, b: Record<string, unknown>) => Number(a.sort_order ?? 0) - Number(b.sort_order ?? 0) || String(a.created_at ?? "").localeCompare(String(b.created_at ?? ""));
  const initAssignees = by(rows("team_board_initiative_assignees"), "initiative_id");
  const supporters = by(rows("team_board_task_supporters"), "task_id");
  const steps = by(rows("team_board_task_steps"), "task_id");
  const msgLikes = by(rows("team_board_message_likes"), "message_id");
  const likes = by(rows("board_likes"), "target_id");
  const likeIds = (id: unknown) => likes(id).map((l) => P(l.staff_id)).filter(Boolean);
  const labels = new Map(rows("board_labels").map((l) => [String(l.id), String(l.name ?? "")]));
  const inits = by(rows("team_board_initiatives"), "team_id");
  const tasksOf = by(rows("team_board_tasks"), "team_id");
  const msgsOf = by(rows("team_board_messages"), "team_id");
  const membersOf = by(rows("team_board_members"), "team_id");
  const linksOf = by(rows("board_links"), "team_id");
  const filesOf = by(rows("board_attachments"), "team_id");
  // 予定は team_id が空でも、取り組み（initiative_id）からチームが決まる
  const initTeam = new Map(rows("team_board_initiatives").map((i) => [String(i.id), String(i.team_id ?? "")]));
  const schedOf = by(rows("team_board_schedule_entries").map((c): Record<string, unknown> => ({ ...c, _team: c.team_id || initTeam.get(String(c.initiative_id ?? "")) || "" })), "_team");
  const out: TTeam[] = [];
  for (const b of [...rows("team_boards")].sort(ord)) {
    const iMap = new Map<string, string>();
    const tMap = new Map<string, string>();
    const mMap = new Map<string, string>();
    const initiatives = inits(b.id).sort(ord).map((i) => {
      const id = newTId("in");
      iMap.set(String(i.id), id);
      return { id, title: i.title, description: i.description, status: i.status, owner: P(i.owner_id), assignees: initAssignees(i.id).sort(ord).map((a) => P(a.staff_id)), startsOn: i.starts_on, endsOn: i.ends_on, progress: i.progress, archived: i.archived === true, completedAt: i.completed_at, likes: likeIds(i.id), legacyId: String(i.id) };
    });
    const IM = (id: unknown) => (id ? iMap.get(String(id)) ?? "" : "");
    const tasks = tasksOf(b.id).sort(ord).map((t) => {
      const id = newTId("tk");
      tMap.set(String(t.id), id);
      return { id, initiativeId: IM(t.initiative_id), title: t.title, status: t.status, assignee: P(t.assignee_id), supporters: supporters(t.id).map((x) => P(x.staff_id)), due: t.due_date, progress: t.progress, steps: steps(t.id).sort(ord).map((x) => ({ id: newTId("sp"), title: x.title, done: x.done === true, doneAt: x.done_at, doneBy: P(x.done_by) })), archived: t.archived === true, completedAt: t.completed_at, likes: likeIds(t.id), legacyId: String(t.id) };
    });
    const msgs = msgsOf(b.id).sort((a, c) => String(a.created_at).localeCompare(String(c.created_at)));
    for (const m of msgs) mMap.set(String(m.id), newTId("ms"));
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
      members: membersOf(b.id).sort(ord).map((m) => ({ uid: P(m.staff_id), role: m.role, joinedOn: m.joined_on, leftOn: m.left_on })),
      initiatives,
      tasks,
      messages: msgs.map((m) => ({ id: mMap.get(String(m.id)), parentId: m.parent_id ? mMap.get(String(m.parent_id)) ?? "" : "", author: P(m.author_id), body: m.body, at: m.created_at, likes: msgLikes(m.id).map((l) => P(l.staff_id)), archived: m.archived === true, legacyId: String(m.id) })),
      links: linksOf(b.id).sort(ord).map((l) => ({ kind: l.kind, title: l.title, url: l.url, description: l.description, initiativeId: IM(l.initiative_id), taskId: l.task_id ? tMap.get(String(l.task_id)) ?? "" : "", pinned: l.pinned === true, archived: l.archived === true, by: P(l.created_by), at: l.created_at, legacyId: String(l.id) })),
      files: filesOf(b.id).map((f) => ({ title: f.title, fileName: f.file_name, mime: f.content_type, size: f.size_bytes, path: "", initiativeId: IM(f.initiative_id), by: P(f.uploaded_by), at: f.created_at, archived: f.archived === true, legacyId: String(f.id), legacyPath: f.storage_path })),
      // 取り組みに結びついた予定は名前が空のことがある → 取り組みの名前を使う
      schedules: schedOf(b.id).sort(ord).map((c) => ({ title: c.title || inits(b.id).find((i) => i.id === c.initiative_id)?.title || "（名前なし）", stage: c.stage, label: c.label_id ? labels.get(String(c.label_id)) ?? "" : "", initiativeId: IM(c.initiative_id), owner: P(c.owner_id), members: arr(c.member_ids).map((x) => P(x)), eventOn: c.event_on, eventUntil: c.event_until, eventDates: c.event_dates, allYear: c.all_year === true, monthlyDuty: c.monthly_duty === true, planFrom: c.plan_from, planTo: c.plan_to, nextAction: c.next_action, nextActionDue: c.next_action_due, archived: c.archived === true, legacyId: String(c.id) })),
      likes: likeIds(b.id),
      legacyId: String(b.id),
    });
    if (team) out.push(team);
  }
  return out;
}

export function guideFromOld(all: Record<string, unknown>) {
  const g = (arr(all.team_board_settings)[0] ?? {}) as Record<string, unknown>;
  return { usage: s(g.usage_guide, 8000), cautions: s(g.cautions, 8000) };
}

// ── これまでの変更の記録（旧アプリの team_board_events）— 別の置き場 team_history に、短くして残す
export const TEAM_HISTORY_KEY = "team_history";
/** [日時, 旧チームid, 人, 対象の種類, 動き, 項目, 前, 後] */
export type THistoryRow = [string, string, string, string, string, string, string, string];
export function historyFromOld(all: Record<string, unknown>, personOf: (oldStaffId: string) => string): THistoryRow[] {
  const cut = (v: unknown) => (v == null ? "" : String(v).slice(0, 300));
  return (arr(all.team_board_events) as Record<string, unknown>[])
    .map((e) => [cut(e.created_at), cut(e.team_id), e.actor_id ? personOf(String(e.actor_id)) : "", cut(e.target_type), cut(e.action), cut(e.field), cut(e.before_value), cut(e.after_value)] as THistoryRow)
    .sort((a, b) => b[0].localeCompare(a[0]));
}

/** 取り込んだあとの照合：旧アプリの件数（しまったものも含む）と、ポータルの件数を項目ごとにくらべる */
export function verifyTeams(all: Record<string, unknown>, plan: TeamPlan) {
  const rows = (k: string) => arr(all[k]) as Record<string, unknown>[];
  const lc = (k: string, f: string, id: string) => rows(k).filter((r) => String(r[f]) === id).length;
  const initTeam = new Map(rows("team_board_initiatives").map((i) => [String(i.id), String(i.team_id ?? "")]));
  const schedCount = (id: string) => rows("team_board_schedule_entries").filter((c) => String(c.team_id || initTeam.get(String(c.initiative_id ?? "")) || "") === id).length;
  return rows("team_boards").map((b) => {
    const id = String(b.id);
    const t = plan.teams.find((x) => x.legacyId === id);
    const items: [string, number, number][] = [
      ["メンバー", lc("team_board_members", "team_id", id), t?.members.length ?? 0],
      ["取り組み", lc("team_board_initiatives", "team_id", id), t?.initiatives.length ?? 0],
      ["タスク", lc("team_board_tasks", "team_id", id), t?.tasks.length ?? 0],
      ["チームの声", lc("team_board_messages", "team_id", id), t?.messages.length ?? 0],
      ["リンク", lc("board_links", "team_id", id), t?.links.length ?? 0],
      ["予定", schedCount(id), t?.schedules.length ?? 0],
      ["資料（記録）", lc("board_attachments", "team_id", id), t?.files.length ?? 0],
      ["資料（ファイルの中身）", lc("board_attachments", "team_id", id), t?.files.filter((f) => f.path).length ?? 0],
    ];
    return { name: String(b.name ?? ""), found: !!t, items: items.map(([label, old, now]) => ({ label, old, now, ok: old === now })) };
  });
}

/** 第174便: 差分の取り込み（切り替え直前）— 旧アプリの id（legacyId）で見分けて、増えたものは足し、変わったものは旧アプリの内容で直す。
 *  ポータルでだけ足したもの・ファイルの置き場所（path）は残す。二重には入らない */
export type MergeReport = { name: string; isNew: boolean; added: Record<string, number>; updated: Record<string, number> };
export function mergeTeams(cur: TTeam[], conv: TTeam[]): { teams: TTeam[]; report: MergeReport[] } {
  const teams = cur.map((t) => ({ ...t }));
  const report: MergeReport[] = [];
  const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
  for (const c of conv) {
    const t = teams.find((x) => x.legacyId && x.legacyId === c.legacyId);
    if (!t) {
      teams.push(c);
      report.push({ name: c.name, isNew: true, added: { チーム: 1 }, updated: {} });
      continue;
    }
    const added: Record<string, number> = {};
    const updated: Record<string, number> = {};
    const bump = (m: Record<string, number>, k: string) => (m[k] = (m[k] ?? 0) + 1);
    // チームの項目
    const head = ["name", "kind", "goal", "vision", "startsOn", "endsOn", "color", "archived"] as const;
    if (head.some((k) => !same(t[k], c[k]))) {
      for (const k of head) (t as Record<string, unknown>)[k] = c[k];
      bump(updated, "チーム");
    }
    // 旧アプリの id → ポータルの id（取り組み・タスク・声）
    const idMap = new Map<string, string>();
    const mapList = <T extends { id: string; legacyId: string }>(label: string, mine: T[], theirs: T[], fix: (x: T) => T, keep: (old: T, next: T) => T = (_o, n) => n) => {
      const out = [...mine];
      for (const x of theirs) {
        const i = out.findIndex((y) => y.legacyId && y.legacyId === x.legacyId);
        if (i < 0) {
          idMap.set(x.id, x.id);
          out.push(fix(x));
          bump(added, label);
        } else {
          idMap.set(x.id, out[i].id);
          const next = keep(out[i], { ...fix(x), id: out[i].id });
          if (!same({ ...out[i] }, next)) {
            out[i] = next;
            bump(updated, label);
          }
        }
      }
      return out;
    };
    const M = (id: string) => (id ? idMap.get(id) ?? id : "");
    t.initiatives = mapList("取り組み", t.initiatives, c.initiatives, (x) => x);
    t.tasks = mapList("タスク", t.tasks, c.tasks, (x) => ({ ...x, initiativeId: M(x.initiativeId) }));
    // 声は親より先に id を決める（返信の parentId を付け替えるため）
    for (const m of c.messages) {
      const hit = t.messages.find((y) => y.legacyId && y.legacyId === m.legacyId);
      idMap.set(m.id, hit?.id ?? m.id);
    }
    t.messages = mapList("チームの声", t.messages, c.messages, (x) => ({ ...x, parentId: M(x.parentId) }));
    t.links = mapList("リンク", t.links, c.links, (x) => ({ ...x, initiativeId: M(x.initiativeId), taskId: M(x.taskId) }));
    t.files = mapList("資料", t.files, c.files, (x) => ({ ...x, initiativeId: M(x.initiativeId) }), (o, n) => ({ ...n, path: o.path }));
    t.schedules = mapList("予定", t.schedules, c.schedules, (x) => ({ ...x, initiativeId: M(x.initiativeId) }));
    // メンバー（id がないので人で見分ける）
    for (const m of c.members) {
      const i = t.members.findIndex((y) => y.uid === m.uid && (y.leftOn === "" || y.joinedOn === m.joinedOn));
      if (i < 0) {
        t.members = [...t.members, m];
        bump(added, "メンバー");
      } else if (!same(t.members[i], m)) {
        t.members = t.members.map((y, j) => (j === i ? m : y));
        bump(updated, "メンバー");
      }
    }
    if (!same(t.likes, c.likes)) {
      t.likes = c.likes;
      bump(updated, "👍");
    }
    if (Object.keys(added).length || Object.keys(updated).length) report.push({ name: t.name, isNew: false, added, updated });
  }
  return { teams, report };
}
