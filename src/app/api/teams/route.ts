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
import { loadPortalRoster, loadPortalTesters } from "@/lib/portal-roster-server";
import { createSupabaseAdminClient } from "@/lib/supabase-admin";
import { EVENT_PHOTOS_BUCKET } from "@/lib/events-server";
import { signBucketPaths } from "@/lib/storage-signed";
import { legacyPersonMap, readLegacyAll } from "@/lib/legacy-import";
import { guideFromOld, historyFromOld, isLeader, mergeTeams, isMember, newTId, normalizeTeam, normalizeTeamPlan, TEAM_HISTORY_KEY, teamsFromOld, verifyTeams, TEAMS_FEATURE, TEAMS_ITEM_KEY, TEAMS_KEY, type TeamPlan, type TStatus } from "@/lib/teams";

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
  const [plan, roster, testers] = await Promise.all([loadPlan(), loadPortalRoster(g.user), manage ? loadPortalTesters(g.user) : Promise.resolve([])]);
  // 資料のファイルは、見るときだけの署名つきURL（1時間）
  const paths = plan.teams.flatMap((t) => t.files.filter((f) => f.path && !f.archived).map((f) => f.path));
  if (paths.length) {
    const { urls } = await signBucketPaths(createSupabaseAdminClient(), EVENT_PHOTOS_BUCKET, paths).catch(() => ({ urls: new Map<string, string>() }));
    for (const t of plan.teams) for (const f of t.files) if (f.path) f.url = urls.get(f.path) ?? "";
  }
  return NextResponse.json({ plan: manage ? plan : { ...plan, importLog: [], teams: plan.teams.filter((t) => !t.archived || isMember(t, g.user.id)) }, roster: roster.map((p) => ({ id: p.id, name: p.name, away: p.away ? "お休み中" : "" })), testers: testers.map((p) => ({ id: p.id, name: p.name, away: "" })), me: g.user.id, canManage: manage }, { headers: NO_STORE });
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
  const [plan, roster, testers] = await Promise.all([loadPlan(), loadPortalRoster(g.user), manage ? loadPortalTesters(g.user) : Promise.resolve([])]);
  const myName = roster.find((p) => p.id === me)?.name ?? (g.user.email || "担当");
  // 第172便: 管理者は検証用アカウントも選べる（ふつうの候補には出さない）
  const known = (uid: unknown) => typeof uid === "string" && (uid === "" || uid.startsWith("n:") || roster.some((p) => p.id === uid) || testers.some((p) => p.id === uid));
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
      teams: conv.map((t) => ({ legacyId: t.legacyId, name: t.name, kind: t.kind, members: t.members.length, initiatives: t.initiatives.length, tasks: t.tasks.length, steps: t.tasks.reduce((n, x) => n + x.steps.length, 0), messages: t.messages.length, links: t.links.length, files: t.files.length, schedules: t.schedules.length, archived: t.archived, exists: plan.teams.some((x) => x.legacyId === t.legacyId) })),
      history: Array.isArray(all.team_board_events) ? all.team_board_events.length : 0,
      // 第174便: 差分（増える・変わる件数）。取り込み済みなら、これが切り替え直前の確認になる
      diff: mergeTeams(plan.teams, conv).report,
      unknown: [...pm.unknown].map(([oldId, name]) => ({ oldId, name })),
    };
    if (action === "importPreview") return NextResponse.json({ ok: true, preview }, { headers: NO_STORE });
    // 第174便: 差分の取り込み — 増えたものは足し、変わったものは旧アプリの内容で直す（ポータルでだけ足したもの・資料の置き場所は残す）
    const merged = mergeTeams(plan.teams, conv.map((t) => ({ ...t, updatedAt: now })));
    plan.teams = merged.teams;
    const added = merged.report.filter((r) => r.isNew).length;
    const changed = merged.report.filter((r) => !r.isNew).length;
    if (!plan.guide.usage && !plan.guide.cautions) plan.guide = guideFromOld(all);
    plan.importLog = [{ at: now, by: myName, summary: `旧アプリから：新しいチーム ${added}件・増えた/変わった内容のあるチーム ${changed}件（全 ${conv.length}件）` }, ...plan.importLog].slice(0, 50);
    preview.teams = preview.teams.map((x) => ({ ...x, exists: true }));
    preview.diff = [];
    return save({ preview });
  }

  if (action === "verify" || action === "importHistory") {
    if (!manage) return bad("この操作は担当だけができます", 403);
    let all;
    try {
      all = readLegacyAll(b.data, action === "verify" ? ["team_boards"] : ["team_board_events"]);
    } catch (e) {
      return bad(e instanceof Error ? e.message : "読めませんでした");
    }
    if (action === "verify") return NextResponse.json({ ok: true, verify: verifyTeams(all, plan) }, { headers: NO_STORE });
    const pm = legacyPersonMap(all, roster);
    const rowsH = historyFromOld(all, (id) => pm.personOf(id, (b.mapping ?? {}) as Record<string, string>));
    const cur = (await serverGetContentRow(TEAM_HISTORY_KEY).catch(() => null))?.data as { rows?: unknown[] } | null;
    // 2回目以降：旧アプリの記録は増える一方なので、新しい書き出しのほうが多いときだけ入れ替える（重ならない）
    if (cur?.rows?.length && cur.rows.length >= rowsH.length) return NextResponse.json({ ok: true, history: cur.rows.length, already: true }, { headers: NO_STORE });
    if (!(await serverPutContentRow(TEAM_HISTORY_KEY, "admin", { rows: rowsH, importedAt: now, by: myName }, g.user.email || me))) return bad("保存できませんでした", 500);
    plan.importLog = [{ at: now, by: myName, summary: `旧アプリの変更の記録 ${rowsH.length}件を残しました` }, ...plan.importLog].slice(0, 50);
    return save({ history: rowsH.length });
  }
  if (action === "history") {
    const team = plan.teams.find((t) => t.id === b.teamId);
    if (!team || !(manage || isMember(team, me))) return bad("見つかりません", 404);
    const cur = (await serverGetContentRow(TEAM_HISTORY_KEY).catch(() => null))?.data as { rows?: string[][] } | null;
    const rowsH = (cur?.rows ?? []).filter((r) => r[1] === team.legacyId).slice(0, 300);
    return NextResponse.json({ ok: true, rows: rowsH }, { headers: NO_STORE });
  }
  if (action === "linkSave") {
    const team = plan.teams.find((t) => t.id === b.teamId);
    if (!team || !(manage || isMember(team, me))) return bad("このチームのメンバーだけができます", 403);
    const raw = (b.link ?? {}) as Record<string, unknown>;
    const url = String(raw.url ?? "").trim();
    if (!/^https?:\/\//.test(url)) return bad("https:// から始まるURLを入れてください");
    const cur = team.links.find((l) => l.id === raw.id);
    const kind = (["link", "sheet", "form"].includes(String(raw.kind)) ? raw.kind : "link") as "link";
    const l = { id: cur?.id ?? newTId("ln"), kind, title: String(raw.title ?? "").slice(0, 200) || url, url: url.slice(0, 2000), description: String(raw.description ?? "").slice(0, 2000), initiativeId: cur?.initiativeId ?? "", taskId: cur?.taskId ?? "", pinned: raw.pinned === true, archived: raw.archived === true, by: cur?.by ?? me, at: cur?.at ?? now, legacyId: cur?.legacyId ?? "" };
    team.links = cur ? team.links.map((x) => (x.id === cur.id ? l : x)) : [...team.links, l];
    team.updatedAt = now;
    return save();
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
    const it = { id: cur?.id ?? newTId("in"), title, description: String(raw.description ?? "").slice(0, 2000), status, owner, assignees: cur?.assignees ?? [], startsOn: String(raw.startsOn ?? "").slice(0, 10), endsOn: String(raw.endsOn ?? "").slice(0, 10), progress: cur?.progress ?? 0, archived: raw.archived === true, completedAt: status === "done" ? cur?.completedAt || now : "", likes: cur?.likes ?? [], legacyId: cur?.legacyId ?? "" };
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
    const t = { id: cur?.id ?? newTId("tk"), initiativeId: team.initiatives.some((i) => i.id === raw.initiativeId) ? String(raw.initiativeId) : "", title, status, assignee: String(raw.assignee ?? ""), supporters: (Array.isArray(raw.supporters) ? raw.supporters : cur?.supporters ?? []).map(String).filter((x) => known(x)), due: String(raw.due ?? "").slice(0, 10), progress: cur?.progress ?? 0, steps, archived: raw.archived === true, completedAt: status === "done" ? cur?.completedAt || now : "", likes: cur?.likes ?? [], legacyId: cur?.legacyId ?? "" };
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
