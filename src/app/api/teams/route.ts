// 第169便: 👥 チーム（旧院内アプリ「チームボード」の統合）
//   GET → { plan, roster, me, canManage }（チームはみんなが見られる。旧アプリと同じ）
//   POST（メンバー・担当）taskSave / taskStatus / stepToggle / stepAdd / message / like
//   POST（リーダー・担当）teamSave / members / initiativeSave
//   POST（担当）teamArchive / importPreview / importApply
// 担当＝管理者と「チーム」を任された人。スイッチ teams がOFFの間は、担当と検証用アカウントだけ（ほかは404）
import { NextResponse } from "next/server";
import type { User } from "@supabase/supabase-js";
import { requireLogin } from "@/lib/require-login";
import { serverGetContentRow, serverPutContentRow } from "@/lib/content-store-server";
import { isAdminUser } from "@/lib/admin-role";
import { isActiveAccountId, loadDelegatedItems } from "@/lib/admin-delegation-server";
import { serverFeatureEnabled } from "@/lib/staff-growth-server";
import { isTestSeedUser } from "@/lib/test-seed";
import { loadPortalRoster } from "@/lib/portal-roster-server";
import { legacyPersonMap, readLegacyAll } from "@/lib/legacy-import";
import { isLeader, isMember, newTId, normalizeTeam, normalizeTeamPlan, teamsFromOld, TEAMS_FEATURE, TEAMS_ITEM_KEY, TEAMS_KEY, type TeamPlan, type TStatus } from "@/lib/teams";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const NO_STORE = { "Cache-Control": "no-store" };
const bad = (error: string, status = 400) => NextResponse.json({ error }, { status, headers: NO_STORE });
const STATUS = new Set(["next", "doing", "parallel", "done"]);

async function canManage(user: User) {
  if (isAdminUser(user)) return true;
  if (!(await isActiveAccountId(user.id))) return false;
  return (await loadDelegatedItems(user.id).catch(() => [] as string[])).includes(TEAMS_ITEM_KEY);
}
async function loadPlan(): Promise<TeamPlan> {
  return normalizeTeamPlan((await serverGetContentRow(TEAMS_KEY).catch(() => null))?.data ?? null);
}

export async function GET() {
  const g = await requireLogin();
  if (g.response) return g.response;
  const manage = await canManage(g.user);
  if (!manage && !isTestSeedUser(g.user) && !serverFeatureEnabled(TEAMS_FEATURE)) return bad("Not Found", 404);
  const [plan, roster] = await Promise.all([loadPlan(), loadPortalRoster(g.user)]);
  return NextResponse.json({ plan: manage ? plan : { ...plan, importLog: [], teams: plan.teams.filter((t) => !t.archived || isMember(t, g.user.id)) }, roster: roster.map((p) => ({ id: p.id, name: p.name, away: p.away ? "お休み中" : "" })), me: g.user.id, canManage: manage }, { headers: NO_STORE });
}

export async function POST(req: Request) {
  const g = await requireLogin();
  if (g.response) return g.response;
  const manage = await canManage(g.user);
  if (!manage && !isTestSeedUser(g.user) && !serverFeatureEnabled(TEAMS_FEATURE)) return bad("Not Found", 404);
  const b = ((await req.json().catch(() => null)) ?? {}) as Record<string, unknown>;
  const action = typeof b.action === "string" ? b.action : "";
  const me = g.user.id;
  const now = new Date().toISOString();
  const [plan, roster] = await Promise.all([loadPlan(), loadPortalRoster(g.user)]);
  const myName = roster.find((p) => p.id === me)?.name ?? (g.user.email || "担当");
  const known = (uid: unknown) => typeof uid === "string" && (uid === "" || uid.startsWith("n:") || roster.some((p) => p.id === uid));
  const save = async (extra: Record<string, unknown> = {}) => {
    plan.updatedAt = now;
    if (!(await serverPutContentRow(TEAMS_KEY, "admin", plan, g.user.email || me))) return bad("保存できませんでした", 500);
    return NextResponse.json({ ok: true, plan, ...extra }, { headers: NO_STORE });
  };

  // ── 担当だけ：取り込み・新しいチーム・しまう
  if (action === "importPreview" || action === "importApply") {
    if (!manage) return bad("この操作は担当だけができます", 403);
    let all;
    try {
      all = readLegacyAll(b.data, ["team_boards"]);
    } catch (e) {
      return bad(e instanceof Error ? e.message : "読めませんでした");
    }
    const pm = legacyPersonMap(all, roster);
    const mapping = (b.mapping ?? {}) as Record<string, string>;
    const conv = teamsFromOld(all, (id) => pm.personOf(id, mapping));
    const preview = {
      teams: conv.map((t) => ({ legacyId: t.legacyId, name: t.name, kind: t.kind, members: t.members.length, initiatives: t.initiatives.length, tasks: t.tasks.length, steps: t.tasks.reduce((n, x) => n + x.steps.length, 0), messages: t.messages.length, archived: t.archived, exists: plan.teams.some((x) => x.legacyId === t.legacyId) })),
      unknown: [...pm.unknown].map(([oldId, name]) => ({ oldId, name })),
    };
    if (action === "importPreview") return NextResponse.json({ ok: true, preview }, { headers: NO_STORE });
    let added = 0;
    for (const t of conv) {
      if (plan.teams.some((x) => x.legacyId === t.legacyId)) continue; // すでにあるチームは上書きしない
      plan.teams.push({ ...t, updatedAt: now });
      added++;
    }
    plan.importLog = [{ at: now, by: myName, summary: `旧アプリからチーム ${added}件を取り込み（全 ${conv.length}件）` }, ...plan.importLog].slice(0, 50);
    preview.teams = preview.teams.map((x) => ({ ...x, exists: true }));
    return save({ preview });
  }

  const team = plan.teams.find((t) => t.id === b.teamId);
  if (action === "teamSave") {
    if (team && !(manage || isLeader(team, me))) return bad("チームの設定はリーダーと担当だけが直せます", 403);
    if (!team && !manage) return bad("新しいチームは担当だけが作れます", 403);
    const raw = (b.team ?? {}) as Record<string, unknown>;
    const next = normalizeTeam({ ...(team ?? { id: newTId("tm"), order: plan.teams.length, members: [{ uid: me, role: "leader" }] }), name: raw.name, kind: raw.kind, goal: raw.goal, vision: raw.vision, startsOn: raw.startsOn, endsOn: raw.endsOn, color: raw.color, updatedAt: now });
    if (!next) return bad("チームの名前を入れてください");
    plan.teams = team ? plan.teams.map((t) => (t.id === team.id ? next : t)) : [...plan.teams, next];
    return save({ teamId: next.id });
  }
  if (!team) return bad("チームが見つかりません");
  const lead = manage || isLeader(team, me);
  const member = lead || isMember(team, me);
  team.updatedAt = now;

  if (action === "teamArchive") {
    if (!manage) return bad("この操作は担当だけができます", 403);
    team.archived = b.archived === true; // 消さずにしまう（記録は残る）
    return save();
  }
  if (action === "members") {
    if (!lead) return bad("メンバーはリーダーと担当だけが直せます", 403);
    const list = Array.isArray(b.members) ? (b.members as Record<string, unknown>[]) : [];
    if (!list.every((m) => known(m.uid))) return bad("名簿にいない人がいます");
    const today = now.slice(0, 10);
    const nextIds = new Set(list.map((m) => String(m.uid)));
    // 外れた人は消さずに「抜けた日」を入れる（記録とポートフォリオを残す）
    for (const m of team.members) if (!m.leftOn && !nextIds.has(m.uid)) m.leftOn = today;
    for (const m of list) {
      const role = ["leader", "member", "support"].includes(String(m.role)) ? (m.role as "leader") : "member";
      const cur = team.members.find((x) => x.uid === m.uid && !x.leftOn);
      if (cur) cur.role = role;
      else team.members.push({ uid: String(m.uid), role, joinedOn: today, leftOn: "" });
    }
    return save();
  }
  if (action === "initiativeSave") {
    if (!lead) return bad("取り組みはリーダーと担当だけが直せます", 403);
    const raw = (b.initiative ?? {}) as Record<string, unknown>;
    const cur = team.initiatives.find((i) => i.id === raw.id);
    const title = String(raw.title ?? "").trim().slice(0, 200);
    if (!title) return bad("取り組みの名前を入れてください");
    const status = (STATUS.has(String(raw.status)) ? raw.status : cur?.status ?? "next") as TStatus;
    const owner = typeof raw.owner === "string" && known(raw.owner) ? raw.owner : cur?.owner ?? "";
    const it = { id: cur?.id ?? newTId("in"), title, description: String(raw.description ?? "").slice(0, 2000), status, owner, assignees: cur?.assignees ?? [], startsOn: String(raw.startsOn ?? "").slice(0, 10), endsOn: String(raw.endsOn ?? "").slice(0, 10), progress: cur?.progress ?? 0, archived: raw.archived === true, completedAt: status === "done" ? cur?.completedAt || now : "", legacyId: cur?.legacyId ?? "" };
    team.initiatives = cur ? team.initiatives.map((i) => (i.id === cur.id ? it : i)) : [...team.initiatives, it];
    return save();
  }
  if (!member) return bad("このチームのメンバーだけができます", 403);

  if (action === "taskSave") {
    const raw = (b.task ?? {}) as Record<string, unknown>;
    const cur = team.tasks.find((t) => t.id === raw.id);
    const title = String(raw.title ?? "").trim().slice(0, 200);
    if (!title) return bad("タスクの名前を入れてください");
    if (!known(raw.assignee ?? "")) return bad("名簿にいない人です");
    const status = (STATUS.has(String(raw.status)) ? raw.status : cur?.status ?? "next") as TStatus;
    const steps = Array.isArray(raw.steps) ? (raw.steps as Record<string, unknown>[]).map((p) => ({ id: String(p.id || newTId("sp")), title: String(p.title ?? "").slice(0, 200), done: p.done === true, doneAt: String(p.doneAt ?? ""), doneBy: String(p.doneBy ?? "") })).filter((p) => p.title) : cur?.steps ?? [];
    const t = { id: cur?.id ?? newTId("tk"), initiativeId: team.initiatives.some((i) => i.id === raw.initiativeId) ? String(raw.initiativeId) : "", title, status, assignee: String(raw.assignee ?? ""), supporters: (Array.isArray(raw.supporters) ? raw.supporters : cur?.supporters ?? []).map(String).filter((x) => known(x)), due: String(raw.due ?? "").slice(0, 10), progress: cur?.progress ?? 0, steps, archived: raw.archived === true, completedAt: status === "done" ? cur?.completedAt || now : "", legacyId: cur?.legacyId ?? "" };
    team.tasks = cur ? team.tasks.map((x) => (x.id === cur.id ? t : x)) : [...team.tasks, t];
    return save();
  }
  if (action === "taskStatus") {
    const t = team.tasks.find((x) => x.id === b.taskId);
    if (!t || !STATUS.has(String(b.status))) return bad("タスクが見つかりません");
    t.status = b.status as TStatus;
    t.completedAt = t.status === "done" ? t.completedAt || now : "";
    return save();
  }
  if (action === "stepToggle") {
    const t = team.tasks.find((x) => x.id === b.taskId);
    const p = t?.steps.find((x) => x.id === b.stepId);
    if (!t || !p) return bad("手順が見つかりません");
    p.done = !p.done;
    p.doneAt = p.done ? now : "";
    p.doneBy = p.done ? me : "";
    return save();
  }
  if (action === "message") {
    const body = String(b.body ?? "").trim().slice(0, 4000);
    if (!body) return bad("内容を入れてください");
    const parentId = team.messages.some((m) => m.id === b.parentId) ? String(b.parentId) : "";
    team.messages.push({ id: newTId("ms"), parentId, author: me, body, at: now, likes: [], archived: false, legacyId: "" });
    return save();
  }
  if (action === "messageArchive") {
    const m = team.messages.find((x) => x.id === b.messageId);
    if (!m || !(m.author === me || lead)) return bad("書いた人とリーダーだけがしまえます", 403);
    m.archived = true; // 消さずにしまう
    return save();
  }
  if (action === "like") {
    const m = team.messages.find((x) => x.id === b.messageId);
    if (!m) return bad("見つかりません");
    m.likes = m.likes.includes(me) ? m.likes.filter((x) => x !== me) : [...m.likes, me];
    return save();
  }
  return bad("中身が正しくありません");
}
