// 第167便: 🎭 役割（旧院内アプリ「役割の希望と担当表」の統合）
//   GET                 → { plan(見られる分), roster, me, canManage, todos }
//   GET ?summary=1      → { todos }（ホームの今日やること用：希望の締切・担当のやること）
//   GET ?mine=<uid|me>  → { items }（ポートフォリオ：担当した役割）
//   POST（だれでも）   wish / unwish / todo / memo
//   POST（担当）       eventSave / publish / unpublish / close / fix / reopen / cancel / restore / proxyWish / importPreview / importApply
// 担当＝管理者と「役割」を任された人。スイッチ yakuwari がOFFの間は、担当と検証用アカウントだけ（ほかは無いのと同じ404）
// どの操作でも、企画の中身・役割・指名・メンバー・希望・やること・メモは消さない（削除の操作はない。とりやめは戻せる）
import { NextResponse } from "next/server";
import type { User } from "@supabase/supabase-js";
import { requireLogin } from "@/lib/require-login";
import { serverGetContentRow, serverPutContentRow } from "@/lib/content-store-server";
import { isAdminUser } from "@/lib/admin-role";
import { isActiveAccountId, loadDelegatedItems } from "@/lib/admin-delegation-server";
import { createSupabaseAdminClient } from "@/lib/supabase-admin";
import { formatPersonName } from "@/lib/staff-sheet";
import { serverFeatureEnabled } from "@/lib/staff-growth-server";
import { isTestSeedUser } from "@/lib/test-seed";
import { loadPortalRoster, type PortalPerson } from "@/lib/portal-roster-server";
import { signBucketPaths } from "@/lib/storage-signed";
import { EVENT_PHOTOS_BUCKET } from "@/lib/events-server";
import {
  YAKUWARI_FEATURE,
  YAKUWARI_ITEM_KEY,
  YAKUWARI_KEY,
  appointedIds,
  buildPersonMap,
  convertOldEvent,
  mergeYEvent,
  drawLottery,
  isAppointOnly,
  lotteryRoles,
  myRoles,
  newYId,
  normalizeEvent,
  normalizePlan,
  readOldBackup,
  stageOf,
  todosFromDesc,
  verifyAgainst,
  wishTargets,
  type YEvent,
  type YImportPreview,
  type YakuwariPlan,
} from "@/lib/yakuwari";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const NO_STORE = { "Cache-Control": "no-store" };
const bad = (error: string, status = 400) => NextResponse.json({ error }, { status, headers: NO_STORE });

async function canManage(user: User): Promise<boolean> {
  if (isAdminUser(user)) return true;
  if (!(await isActiveAccountId(user.id))) return false;
  return (await loadDelegatedItems(user.id).catch(() => [] as string[])).includes(YAKUWARI_ITEM_KEY);
}
async function canView(user: User, manage: boolean): Promise<boolean> {
  if (manage || isTestSeedUser(user)) return true;
  return serverFeatureEnabled(YAKUWARI_FEATURE);
}
async function loadPlan(): Promise<YakuwariPlan> {
  const row = await serverGetContentRow(YAKUWARI_KEY).catch(() => null);
  return normalizePlan(row?.data ?? null);
}
async function notify(userIds: string[], body: string, actorId: string) {
  const to = [...new Set(userIds)].filter((id) => id && !id.startsWith("n:") && id !== actorId);
  if (!to.length) return;
  try {
    await createSupabaseAdminClient()
      .from("portal_messages")
      .insert(to.map((id) => ({ thread_key: `notify:${id}`, author_id: actorId, kind: "text", body })));
  } catch {
    /* 知らせが送れなくても、決めたことは保存されている */
  }
}
const ymdLabel = (d: string) => (d ? `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}` : "");

/** しめきりを過ぎた受付中の企画を、自動で抽選する（旧アプリと同じ） */
function autoDraw(plan: YakuwariPlan, roster: PortalPerson[], now: string): boolean {
  let changed = false;
  for (const e of plan.events) {
    if (e.status !== "open" || !e.deadline || Date.parse(e.deadline) > Date.now()) continue;
    if (!lotteryRoles(e).length) continue; // 指名だけの企画は、しめきりで閉じない
    const seed = Math.random().toString(36).slice(2, 14).toUpperCase();
    e.result = { seed, at: now, assign: drawLottery(e, wishTargets(e, roster), seed), fixed: false, fixedAt: "" };
    e.status = "closed";
    e.log = [{ at: now, by: "自動", what: "しめきりで抽選" }, ...e.log].slice(0, 100);
    changed = true;
  }
  return changed;
}

/** スタッフに見せる形（したく中は出さない。受付中は、ほかの人の希望の中身を出さない） */
function viewFor(plan: YakuwariPlan, me: string, manage: boolean): YakuwariPlan {
  if (manage) return plan;
  return {
    ...plan,
    importLog: [],
    events: plan.events
      .filter((e) => e.status !== "draft")
      .map((e) => ({
        ...e,
        log: [],
        wishes: Object.fromEntries(Object.entries(e.wishes).map(([uid, w]) => [uid, uid === me || e.status !== "open" ? w : { mode: w.mode === "none" ? ("none" as const) : ("listed" as const), roleIds: [], at: w.at }])),
      })),
  };
}

type Todo = { kind: string; text: string; href: string };
function todosOf(plan: YakuwariPlan, roster: PortalPerson[], me: string): Todo[] {
  const out: Todo[] = [];
  for (const e of plan.events) {
    const st = stageOf(e);
    if (st === "open" && wishTargets(e, roster).includes(me) && !e.wishes[me]) out.push({ kind: "wish", text: `🎭 ${e.title} の希望を出す（しめきり ${e.deadline ? ymdLabel(e.deadline.slice(0, 10)) : "未定"}）`, href: `/yakuwari#ev-${e.id}` });
    if ((st === "open" || st === "closed" || st === "fixed") && e.heldOn >= new Date(Date.now() + 9 * 3600_000).toISOString().slice(0, 10)) {
      for (const r of myRoles(e, me)) {
        const left = (e.todos[r.id] ?? []).filter((t) => !t.done).length;
        if (left) out.push({ kind: "todo", text: `🎭 ${e.title}「${r.name}」のやること あと${left}`, href: `/yakuwari#ev-${e.id}` });
      }
    }
  }
  return out.slice(0, 8);
}

export async function GET(req: Request) {
  const g = await requireLogin();
  if (g.response) return g.response;
  const url = new URL(req.url);
  const me = g.user.id;
  const manage = await canManage(g.user);
  if (!(await canView(g.user, manage))) {
    if (url.searchParams.get("summary") === "1") return NextResponse.json({ todos: [] }, { headers: NO_STORE });
    return bad("Not Found", 404);
  }
  const [plan, roster] = await Promise.all([loadPlan(), loadPortalRoster(g.user)]);
  const now = new Date().toISOString();
  if (autoDraw(plan, roster, now)) {
    plan.updatedAt = now;
    await serverPutContentRow(YAKUWARI_KEY, "admin", plan, "auto").catch(() => false);
  }
  if (url.searchParams.get("summary") === "1") return NextResponse.json({ todos: todosOf(plan, roster, me) }, { headers: NO_STORE });
  const mine = url.searchParams.get("mine");
  if (mine) {
    const uid = mine === "me" ? me : mine;
    if (uid !== me && !manage && !isAdminUser(g.user)) return bad("見られません", 403);
    const items = plan.events
      .filter((e) => e.status === "fixed" || e.status === "closed")
      .flatMap((e) => myRoles(e, uid).map((r) => ({ eventId: e.id, title: e.title, heldOn: e.heldOn, role: r.name, done: (e.todos[r.id] ?? []).filter((t) => t.done).length, total: (e.todos[r.id] ?? []).length })))
      .sort((a, b) => b.heldOn.localeCompare(a.heldOn));
    return NextResponse.json({ items }, { headers: NO_STORE });
  }
  const view = viewFor(plan, me, manage);
  const paths = view.events.flatMap((e) => e.photos.map((p) => p.path));
  if (paths.length) {
    const { urls } = await signBucketPaths(createSupabaseAdminClient(), EVENT_PHOTOS_BUCKET, paths, 3600).catch(() => ({ urls: new Map<string, string>() }));
    view.events = view.events.map((e) => ({ ...e, photos: e.photos.map((p) => ({ ...p, url: urls.get(p.path) ?? "" })) }));
  }
  return NextResponse.json({ plan: view, roster, me, canManage: manage, todos: todosOf(plan, roster, me) }, { headers: NO_STORE });
}

export async function POST(req: Request) {
  const g = await requireLogin();
  if (g.response) return g.response;
  const user = g.user;
  const me = user.id;
  const manage = await canManage(user);
  if (!(await canView(user, manage))) return bad("Not Found", 404);
  const b = ((await req.json().catch(() => null)) ?? {}) as Record<string, unknown>;
  const action = typeof b.action === "string" ? b.action : "";
  const str = (v: unknown, max = 200) => (typeof v === "string" ? v.slice(0, max) : "");
  const now = new Date().toISOString();
  const [plan, roster] = await Promise.all([loadPlan(), loadPortalRoster(user)]);
  const myName = roster.find((p) => p.id === me)?.name ?? (user.email || "スタッフ");
  const ev = () => plan.events.find((e) => e.id === str(b.eventId, 80));
  const save = async (extra: Record<string, unknown> = {}) => {
    plan.updatedAt = now;
    if (!(await serverPutContentRow(YAKUWARI_KEY, "admin", plan, user.email || me))) return bad("保存できませんでした。もう一度押してください", 500);
    return NextResponse.json({ ok: true, plan: viewFor(plan, me, manage), ...extra }, { headers: NO_STORE });
  };
  const logIt = (e: YEvent, what: string) => {
    e.updatedAt = now;
    e.log = [{ at: now, by: myName, what }, ...e.log].slice(0, 100);
  };

  // ── だれでも ──
  if (action === "wish" || action === "unwish") {
    const e = ev();
    if (!e || e.status !== "open") return bad("いまは希望を受け付けていません");
    if (stageOf(e) === "scheduled") return bad("受付はまだはじまっていません");
    if (!wishTargets(e, roster).includes(me)) return bad("この企画は、希望を出す対象ではありません（担当が決まっているか、メンバー外です）");
    if (action === "unwish") delete e.wishes[me];
    else {
      const mode = b.mode === "any" || b.mode === "none" ? b.mode : "listed";
      const lot = lotteryRoles(e).map((r) => r.id);
      const roleIds = (Array.isArray(b.roleIds) ? b.roleIds : []).filter((x): x is string => typeof x === "string" && lot.includes(x)).slice(0, 3);
      if (mode === "listed" && !roleIds.length) return bad("役割を1つ以上えらんでください");
      e.wishes[me] = { mode, roleIds: mode === "listed" ? roleIds : [], at: now };
    }
    e.updatedAt = now;
    return save();
  }
  if (action === "todo") {
    const e = ev();
    const roleId = str(b.roleId, 80);
    const t = e?.todos[roleId]?.find((x) => x.id === str(b.todoId, 40));
    if (!e || !t) return bad("やることが見つかりません");
    const mineRole = myRoles(e, me).some((r) => r.id === roleId);
    if (!mineRole && !manage) return bad("担当の人だけが付けられます");
    t.done = b.done === true;
    t.by = t.done ? myName : "";
    t.at = t.done ? now : "";
    e.updatedAt = now;
    return save();
  }
  if (action === "memo") {
    const e = ev();
    const roleId = str(b.roleId, 80);
    if (!e || !e.roles.some((r) => r.id === roleId)) return bad("役割が見つかりません");
    if (!myRoles(e, me).some((r) => r.id === roleId) && !manage) return bad("担当の人だけが書けます");
    e.roleMemo[roleId] = str(b.text, 2000);
    logIt(e, "役割のメモを更新");
    return save();
  }

  if (!manage) return bad("この操作は担当だけができます", 403);

  // ── 担当 ──
  if (action === "eventSave") {
    const raw = (b.event ?? {}) as Record<string, unknown>;
    const old = plan.events.find((e) => e.id === str(raw.id, 80));
    const next = normalizeEvent({ ...(old ?? {}), ...raw, id: old?.id ?? newYId("e"), status: old?.status ?? "draft", wishes: old?.wishes ?? {}, result: old?.result ?? null, legacyId: old?.legacyId ?? "", createdAt: old?.createdAt ?? now, log: old?.log ?? [] });
    if (!next) return bad("企画の名前を入れてください");
    if (!next.roles.length) return bad("役割を1つ以上入れてください");
    // やることは、無い役割だけ説明文から作る（あるものは消さない）
    for (const r of next.roles) if (!(next.todos[r.id] ?? []).length && r.desc) next.todos[r.id] = todosFromDesc(r.desc);
    logIt(next, old ? "企画を保存" : "企画をつくった（したく中）");
    plan.events = old ? plan.events.map((e) => (e.id === old.id ? next : e)) : [next, ...plan.events];
    return save({ eventId: next.id });
  }
  if (action === "publish") {
    const e = ev();
    if (!e) return bad("企画が見つかりません");
    if (e.status !== "draft" && e.status !== "open") return bad("抽選・確定のすんだ企画は、ここからは公開しなおせません（「受付をやりなおす」を使ってください）");
    const deadline = str(b.deadline, 40);
    if (lotteryRoles(e).length) {
      if (!deadline || Number.isNaN(Date.parse(deadline))) return bad("抽選の役割があるので、しめきりを入れてください");
      if (Date.parse(deadline) <= Date.now()) return bad("しめきりは、これからの日時にしてください");
    }
    e.deadline = deadline;
    e.opensAt = str(b.opensAt, 40);
    const was = e.status;
    e.status = "open";
    logIt(e, was === "draft" ? "公開した（受付中）" : "公開の日時を変えた");
    await notify(e.members.length ? e.members : roster.filter((p) => !p.away).map((p) => p.id), `🎭 「${e.title}」${e.heldOn ? `（${ymdLabel(e.heldOn)}）` : ""}が公開されました。${isAppointOnly(e) ? "担当表をご確認ください。" : "希望を出してください。"}`, me);
    return save();
  }
  if (action === "unpublish") {
    const e = ev();
    if (!e) return bad("企画が見つかりません");
    if (e.status !== "open") return bad("受付中の企画だけ、したく中に戻せます（担当決定のあとは「担当決定をやめる」から）");
    e.status = "draft";
    logIt(e, `したく中に戻した（希望${Object.keys(e.wishes).length}件・指名はそのまま）`);
    return save();
  }
  if (action === "close") {
    // 受付終了：抽選の役割があれば抽選、なければそのまま担当決定まち
    const e = ev();
    if (!e || e.status !== "open") return bad("受付中の企画だけ締め切れます");
    const seed = Math.random().toString(36).slice(2, 14).toUpperCase();
    e.result = { seed, at: now, assign: lotteryRoles(e).length ? drawLottery(e, wishTargets(e, roster), seed) : [], fixed: false, fixedAt: "" };
    e.status = "closed";
    logIt(e, lotteryRoles(e).length ? "受付を締め切って抽選" : "受付を締め切った");
    return save();
  }
  if (action === "fix") {
    const e = ev();
    if (!e || (e.status !== "closed" && e.status !== "open")) return bad("この企画は担当決定にできません");
    e.result = { ...(e.result ?? { seed: "", at: now, assign: [] }), fixed: true, fixedAt: now };
    e.status = "fixed";
    logIt(e, "担当決定");
    const people = [...appointedIds(e), ...(e.result.assign.map((a) => a.uid))];
    await notify(people, `🎭 「${e.title}」の担当が決まりました。ポータルの「🎭 役割」でご確認ください。`, me);
    return save();
  }
  if (action === "reopen") {
    // 抽選・担当決定をやめて受付中に戻す（抽選の結果は記録に残し、希望・指名はそのまま）
    const e = ev();
    if (!e || (e.status !== "closed" && e.status !== "fixed")) return bad("抽選ずみ・担当決定の企画だけ戻せます");
    const n = e.result?.assign.length ?? 0;
    e.result = null;
    e.status = "draft";
    logIt(e, `抽選・担当決定をやめて、したく中に戻した（抽選で決まっていた${n}人は外れ、希望・指名は残る）`);
    return save();
  }
  if (action === "cancel" || action === "restore") {
    const e = ev();
    if (!e) return bad("企画が見つかりません");
    if (action === "cancel") {
      if (e.status === "cancelled") return bad("もう、とりやめています");
      e.status = "cancelled";
      logIt(e, "とりやめ（中身は残る・戻せる）");
    } else {
      if (e.status !== "cancelled") return bad("とりやめた企画だけ戻せます");
      e.status = "draft";
      logIt(e, "とりやめを戻した（したく中）");
    }
    return save();
  }
  if (action === "proxyWish") {
    const e = ev();
    const uid = str(b.uid, 120);
    if (!e || e.status !== "open") return bad("受付中の企画だけ代理で入れられます");
    if (!wishTargets(e, roster).includes(uid)) return bad("この人は希望を出す対象ではありません");
    const mode = b.mode === "any" || b.mode === "none" ? b.mode : "listed";
    const lot = lotteryRoles(e).map((r) => r.id);
    const roleIds = (Array.isArray(b.roleIds) ? b.roleIds : []).filter((x): x is string => typeof x === "string" && lot.includes(x)).slice(0, 3);
    e.wishes[uid] = { mode, roleIds: mode === "listed" ? roleIds : [], at: now, proxyBy: myName };
    logIt(e, `代理で希望を入れた（${roster.find((p) => p.id === uid)?.name ?? ""}）`);
    return save();
  }
  if (action === "verify") {
    let old;
    try {
      old = readOldBackup(b.data);
    } catch (err) {
      return bad(err instanceof Error ? err.message : "読めませんでした");
    }
    const pm = buildPersonMap(old.staff, roster, formatPersonName);
    for (const [oldId, to] of Object.entries((b.mapping as Record<string, unknown>) ?? {})) if (typeof to === "string" && roster.some((p) => p.id === to)) pm.set(oldId, to);
    const converted = old.events.map((x) => convertOldEvent(x.o, x.status, pm, now)).filter((e): e is YEvent => !!e);
    const photoCount: Record<string, number> = {};
    for (const p of ((b.data as Record<string, unknown>)?.["写真"] as { 回id?: string }[]) ?? []) if (p["回id"]) photoCount[p["回id"]] = (photoCount[p["回id"]] ?? 0) + 1;
    const nameOfId = (id: string) => (id.startsWith("n:") ? id.slice(2) : roster.find((p) => p.id === id)?.name ?? id);
    return NextResponse.json({ ok: true, rows: verifyAgainst(plan, converted, photoCount, nameOfId) }, { headers: NO_STORE });
  }
  if (action === "importPreview" || action === "importApply") {
    let old;
    try {
      old = readOldBackup(b.data);
    } catch (err) {
      return bad(err instanceof Error ? err.message : "読めませんでした");
    }
    const pm = buildPersonMap(old.staff, roster, formatPersonName);
    // 院長が選んだ付け替え（名前が合わない人）
    for (const [oldId, to] of Object.entries((b.mapping as Record<string, unknown>) ?? {})) if (typeof to === "string" && roster.some((p) => p.id === to)) pm.set(oldId, to);
    const unknownStaff = Object.entries(old.staff).filter(([oldId]) => (pm.get(oldId) ?? "").startsWith("n:")).map(([oldId, name]) => ({ oldId, name }));
    const converted = old.events.map((x) => ({ x, e: convertOldEvent(x.o, x.status, pm, now) })).filter((y): y is { x: (typeof old.events)[number]; e: YEvent } => !!y.e);
    const preview: YImportPreview = {
      events: converted.map(({ e }) => ({ legacyId: e.legacyId, title: e.title, heldOn: e.heldOn, status: e.status, exists: plan.events.some((p) => p.legacyId && p.legacyId === e.legacyId), roles: e.roles.length, appointed: Object.values(e.appoint).flat().length, wishes: Object.keys(e.wishes).length, todos: Object.values(e.todos).flat().length })),
      unknownStaff,
      templates: old.templates.length,
      // 第174便: 取り込み済みの企画との差分（切り替え直前の確認）
      diff: converted
        .map(({ e }) => {
          const cur = plan.events.find((p) => p.legacyId && p.legacyId === e.legacyId);
          return cur ? { title: e.title, changes: mergeYEvent(cur, e).changes } : null;
        })
        .filter((x): x is { title: string; changes: string[] } => !!x && x.changes.length > 0),
    };
    if (action === "importPreview") return NextResponse.json({ ok: true, preview }, { headers: NO_STORE });
    // 取り込み：まだ無い企画だけ足す（ポータルで直した企画は上書きしない）。ひな形は名前で重ならないものだけ
    let added = 0;
    let merged = 0;
    for (const { e } of converted) {
      const i = e.legacyId ? plan.events.findIndex((p) => p.legacyId === e.legacyId) : -1;
      if (i >= 0) {
        // 取り込み済み：差分だけ重ねる（公開の状態・しめきりはポータルのまま）
        const m = mergeYEvent(plan.events[i], e);
        if (m.changes.length) {
          plan.events[i] = { ...m.e, updatedAt: now, log: [{ at: now, by: myName, what: `旧アプリから差分：${m.changes.join("・")}` }, ...m.e.log].slice(0, 100) };
          merged++;
        }
        continue;
      }
      plan.events.push(e);
      added++;
    }
    const names = new Set(plan.templates.map((t) => t.name));
    for (const t of old.templates) {
      if (!t["名前"] || names.has(t["名前"])) continue;
      names.add(t["名前"]);
      plan.templates.push({ id: t.id, name: t["名前"], desc: t["内容"] ?? "", mode: t["決め方"] === "抽選" ? "lottery" : "appoint", capacity: Math.max(1, Number(t["定員"]) || 1) });
    }
    plan.events.sort((a, b2) => (b2.heldOn || "9999").localeCompare(a.heldOn || "9999"));
    plan.importLog = [{ at: now, by: myName, summary: `旧アプリから ${added}件の企画を取り込み・${merged}件に差分を重ねた（名簿にいない人 ${unknownStaff.length}人）` }, ...plan.importLog].slice(0, 50);
    preview.events = preview.events.map((x) => ({ ...x, exists: plan.events.some((p) => p.legacyId && p.legacyId === x.legacyId) }));
    preview.diff = [];
    return save({ added, merged, preview });
  }
  return bad("中身が正しくありません");
}
