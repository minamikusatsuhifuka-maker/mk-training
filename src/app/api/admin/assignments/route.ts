// 第104便→第105便: 「任せる」の入口を1つに — 管理者だけ。
//   GET  → { people: 人ごとの任せていること（全員）, catalog: 任せられること一覧 }
//   POST → 任せる／外す（1件ずつ）。保存先は menu_access に1つ（担当業務は みんなの担当・役割、その他の任せごとは assignment_notes）
// 各機能の判定はこれまでどおり（同じ保存場所を読む）。確かめ（🔒の項目は任せない・人材育成研修は院長だけ・
// 育成の担当に自分は入れない・検証用と実在を混ぜない・連絡先は操作した管理者を残す）は、ここでも同じに行う。
import { isExternalUser } from "@/lib/partner-role";
import { formatPersonName } from "@/lib/staff-sheet";
import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { loadMenuAccess, saveMenuAllowedUserIds } from "@/lib/menu-access-server";
import { loadDelegationSnapshot, saveItemDelegation, saveKarteAssignment } from "@/lib/admin-delegation-server";
import { ADMIN_ITEMS, PEOPLE_TRAINING_ITEM_KEY, findAdminItem } from "@/lib/admin-items";
import { createSupabaseAdminClient } from "@/lib/supabase-admin";
import { loadViewerUserIds, saveViewerUserIds } from "@/lib/member-notes-server";
import { serverGetContentRow, serverPutContentRow } from "@/lib/content-store-server";
import { ROLE_BOARD_KEY, normalizeBoard, type RoleBoard } from "@/lib/role-board";
import { loadProfilesIndexServer } from "@/lib/staff-growth-roster-server";
import { isDirectorUser } from "@/lib/people-training-server";
import { mixedSeedAssignment } from "@/lib/test-seed";
import { ACCESS_GRANTS, ASSIGNMENT_NOTES_KEY, type AssignmentNote, type Grant, type PersonGrants } from "@/lib/assignments";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const NO_STORE = { "Cache-Control": "no-store" };
const HISTORY_KEY = "assignments_history";

type RosterRow = { userId: string; name: string; isAdmin: boolean; retired: boolean; testSeed: boolean };

async function loadRoster(): Promise<RosterRow[]> {
  const out = new Map<string, RosterRow>();
  try {
    const admin = createSupabaseAdminClient();
    const { data } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
    for (const u of (data?.users ?? []).filter((x) => !isExternalUser(x))) {
      const meta = u.user_metadata as Record<string, unknown> | null;
      const app = u.app_metadata as Record<string, unknown> | null;
      const until = (u as { banned_until?: string | null }).banned_until;
      out.set(u.id, {
        userId: u.id,
        name: (typeof meta?.display_name === "string" && formatPersonName(meta.display_name)) || "名前未設定",
        isAdmin: app?.role === "admin",
        retired: !!until && new Date(until).getTime() > Date.now(),
        testSeed: app?.test_seed === true,
      });
    }
  } catch {
    /* プロフィールだけ */
  }
  for (const p of await loadProfilesIndexServer().catch(() => [])) {
    const cur = out.get(p.userId);
    if (cur) cur.name = p.name || cur.name;
    else out.set(p.userId, { userId: p.userId, name: p.name || "名前未設定", isAdmin: false, retired: false, testSeed: false });
  }
  return [...out.values()].filter((r) => !r.retired).sort((a, b) => a.name.localeCompare(b.name, "ja"));
}

async function loadNotes(): Promise<AssignmentNote[]> {
  const raw = (await serverGetContentRow(ASSIGNMENT_NOTES_KEY))?.data as { notes?: AssignmentNote[] } | null;
  return Array.isArray(raw?.notes) ? raw!.notes.filter((n) => n && typeof n.id === "string") : [];
}
async function loadBoard(): Promise<RoleBoard> {
  return normalizeBoard((await serverGetContentRow(ROLE_BOARD_KEY))?.data);
}
async function addHistory(by: string, text: string) {
  const cur = ((await serverGetContentRow(HISTORY_KEY))?.data as { items?: { at: string; by: string; text: string }[] } | null)?.items ?? [];
  await serverPutContentRow(HISTORY_KEY, "admin", { items: [{ at: new Date().toISOString(), by, text }, ...cur].slice(0, 500) }, by);
}

export async function GET() {
  const g = await requireAdmin();
  if (g.response) return g.response;
  const [roster, menu, snap, board, notes] = await Promise.all([
    loadRoster(),
    loadMenuAccess(),
    loadDelegationSnapshot().catch(() => ({ items: {} as Record<string, string[]>, karte: {} as Record<string, string[]> })),
    loadBoard(),
    loadNotes(),
  ]);
  let notesViewers: string[] = [];
  try {
    notesViewers = (await loadViewerUserIds(createSupabaseAdminClient())).ids;
  } catch {
    /* 出さない */
  }
  const nameOf = new Map(roster.map((r) => [r.userId, r.name]));
  const grants = new Map<string, Grant[]>();
  const add = (uid: string, gr: Grant) => {
    if (!grants.has(uid)) grants.set(uid, []);
    grants.get(uid)!.push(gr);
  };
  for (const d of board.duties)
    for (const m of d.members) add(m.userId, { kind: "duty", ref: `${d.id}`, icon: m.kind === "main" ? "🧑‍💼" : "🤝", label: d.name, detail: m.kind === "main" ? "主担当" : "副担当", href: "/admin/role-board" });
  for (const n of notes.filter((x) => !x.done)) add(n.userId, { kind: "note", ref: n.id, icon: "📝", label: n.text, detail: n.due ? `期限 ${n.due.replaceAll("-", "/")}` : undefined, href: "/admin/assignments" });
  for (const it of ADMIN_ITEMS)
    for (const uid of snap.items[it.key] ?? []) add(uid, { kind: "item", ref: it.key, icon: it.label.split(" ")[0] || "🔑", label: it.label.replace(/^\S+\s/, ""), detail: it.reason, href: it.href });
  for (const [mid, ids] of Object.entries(snap.karte))
    if (ids.length) add(mid, { kind: "karte", ref: mid, icon: "🌱", label: "育成の担当", detail: `${ids.map((i) => nameOf.get(i) ?? "スタッフ").join("・")}さんを見る`, href: "/admin/assignments" });
  for (const a of ACCESS_GRANTS) {
    const ids = a.id === "member-notes" ? notesViewers : (menu.menus[a.menuKey]?.allowed_user_ids ?? []);
    for (const uid of ids) add(uid, { kind: "access", ref: a.id, icon: a.icon, label: a.label, detail: a.can, href: "/admin/assignments" });
  }
  const people: PersonGrants[] = roster.map((r) => ({ userId: r.userId, name: r.name, isAdmin: r.isAdmin, grants: grants.get(r.userId) ?? [] }));
  return NextResponse.json(
    {
      people,
      catalog: {
        items: ADMIN_ITEMS.filter((i) => i.delegable).map((i) => ({ key: i.key, label: i.label, can: i.reason })),
        access: ACCESS_GRANTS.map(({ id, icon, label, can }) => ({ id, icon, label, can })),
        duties: board.duties.map((d) => ({ id: d.id, name: d.name })),
      },
      karte: snap.karte,
    },
    { headers: NO_STORE }
  );
}

type Body = { op?: string; kind?: string; ref?: string; userId?: string; staffIds?: unknown; role?: string; text?: string; due?: string };

export async function POST(req: Request) {
  const g = await requireAdmin();
  if (g.response) return g.response;
  const b = ((await req.json().catch(() => null)) ?? {}) as Body;
  const by = g.user.email || g.user.id;
  const userId = typeof b.userId === "string" ? b.userId : "";
  const roster = await loadRoster();
  const person = roster.find((r) => r.userId === userId);
  const grant = b.op === "grant";
  if (b.kind !== "note" || grant) if (!person) return NextResponse.json({ error: "スタッフが見つかりません" }, { status: 404 });
  const who = person?.name ?? "";

  if (b.kind === "access") {
    const a = ACCESS_GRANTS.find((x) => x.id === b.ref);
    if (!a) return NextResponse.json({ error: "任せる内容が見つかりません" }, { status: 400 });
    const menu = await loadMenuAccess();
    let cur = a.id === "member-notes" ? (await loadViewerUserIds(createSupabaseAdminClient())).ids : (menu.menus[a.menuKey]?.allowed_user_ids ?? []);
    cur = grant ? [...new Set([...cur, userId])] : cur.filter((x) => x !== userId);
    if (a.keepActor && !cur.includes(g.user.id)) cur.push(g.user.id); // 設定した管理者が締め出されないように
    const ok = a.id === "member-notes" ? await saveViewerUserIds(createSupabaseAdminClient(), cur, by).then(() => true).catch(() => false) : await saveMenuAllowedUserIds(a.menuKey, cur, by);
    if (!ok) return NextResponse.json({ error: "保存できませんでした" }, { status: 500 });
    await addHistory(by, `${who}さん：${a.label}を${grant ? "任せた" : "外した"}`);
  } else if (b.kind === "item") {
    const it = findAdminItem(b.ref ?? "");
    if (!it || !it.delegable) return NextResponse.json({ error: "この画面は院長だけのため任せられません" }, { status: 400 });
    if (it.key === PEOPLE_TRAINING_ITEM_KEY && !isDirectorUser(g.user)) return NextResponse.json({ error: "人材育成研修の受講者は院長だけが決められます" }, { status: 403 });
    const snap = await loadDelegationSnapshot();
    const cur = snap.items[it.key] ?? [];
    const next = grant ? [...new Set([...cur, userId])] : cur.filter((x) => x !== userId);
    if (!(await saveItemDelegation(it.key, next, by))) return NextResponse.json({ error: "保存できませんでした" }, { status: 500 });
    await addHistory(by, `${who}さん：管理画面「${it.label}」を${grant ? "任せた" : "外した"}`);
  } else if (b.kind === "karte") {
    const ids = (Array.isArray(b.staffIds) ? b.staffIds : []).filter((x): x is string => typeof x === "string" && x !== userId);
    const testOf = new Map(roster.map((r) => [r.userId, r.testSeed]));
    if (mixedSeedAssignment(userId, ids, testOf).length > 0) return NextResponse.json({ error: "検証用のアカウントと実在のスタッフは組み合わせられません" }, { status: 400 });
    if (!(await saveKarteAssignment(userId, ids, by))) return NextResponse.json({ error: "保存できませんでした" }, { status: 500 });
    await addHistory(by, `${who}さん：育成の担当を${ids.length}人に`);
  } else if (b.kind === "duty") {
    const board = await loadBoard();
    const d = board.duties.find((x) => x.id === b.ref);
    if (!d) return NextResponse.json({ error: "担当業務が見つかりません" }, { status: 404 });
    d.members = d.members.filter((m) => m.userId !== userId);
    if (grant) d.members.push({ userId, name: who, kind: b.role === "sub" ? "sub" : "main" });
    const now = new Date().toISOString();
    board.history = [{ at: now, by, text: `${d.name}：${who}さんを${grant ? (b.role === "sub" ? "副担当に" : "主担当に") : "外した"}` }, ...board.history].slice(0, 300);
    board.updatedAt = now;
    if (!(await serverPutContentRow(ROLE_BOARD_KEY, "admin", board, by))) return NextResponse.json({ error: "保存できませんでした" }, { status: 500 });
  } else if (b.kind === "note") {
    const notes = await loadNotes();
    let next = notes;
    if (grant) {
      const text = (b.text ?? "").trim().slice(0, 120);
      if (!text) return NextResponse.json({ error: "任せることを書いてください" }, { status: 400 });
      const due = /^\d{4}-\d{2}-\d{2}$/.test(b.due ?? "") ? b.due! : "";
      next = [{ id: `n-${Date.now().toString(36)}`, userId, text, due, at: new Date().toISOString(), by }, ...notes].slice(0, 500);
      await addHistory(by, `${who}さん：「${text}」を任せた`);
    } else {
      next = notes.map((n) => (n.id === b.ref ? { ...n, done: true } : n));
      await addHistory(by, `任せごとを済みにした`);
    }
    if (!(await serverPutContentRow(ASSIGNMENT_NOTES_KEY, "admin", { notes: next }, by))) return NextResponse.json({ error: "保存できませんでした" }, { status: 500 });
  } else {
    return NextResponse.json({ error: "不正なリクエストです" }, { status: 400 });
  }
  return NextResponse.json({ ok: true }, { headers: NO_STORE });
}
