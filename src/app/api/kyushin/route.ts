// 第155便: 🗓️ 休診日（第1段）
//   GET                    → { plan, roster, me, canManage, isCoordinator, todos }
//   GET ?summary=1         → { todos }（ホームの「今日やること」用・軽い）
//   GET ?records=<userId>  → { records }（ポートフォリオ用：その人の出勤の目的とふりかえり）
//   GET ?gcal=1            → { candidates, error? }（調整役・担当：Googleカレンダーの休診予定）
//   POST（だれでも・本人の分）  wish / unwish / change / leave / record / like / jobJoin / jobDone / handover
//   POST（調整役・担当）        daySave / dayDelete / gcalAdd / gcalDismiss / decide / undecide / finalEdit / changeAnswer / jobSave / jobDelete
//   POST（担当）              config / importPreview / importApply
// 担当＝管理者と「休診日」を任された人。調整役＝担当が決めた人（確定・変更への返事ができる）
import { NextResponse } from "next/server";
import type { User } from "@supabase/supabase-js";
import { requireLogin } from "@/lib/require-login";
import { serverGetContentRow, serverPutContentRow } from "@/lib/content-store-server";
import { isAdminUser } from "@/lib/admin-role";
import { isActiveAccountId, loadDelegatedItems } from "@/lib/admin-delegation-server";
import { createSupabaseAdminClient } from "@/lib/supabase-admin";
import { formatPersonName } from "@/lib/staff-sheet";
import { STAFF_PROFILES_INDEX_KEY } from "@/lib/staff-profiles";
import { loadAwayMap } from "@/lib/away-server";
import { loadTestSeedIds } from "@/lib/test-seed-server";
import { fetchCalendarEvents, loadCalendarConfig } from "@/lib/google-calendar";
import { importLegacy } from "@/lib/kyushin-import";
import { remapPerson } from "@/lib/kyushin";
import { serverFeatureEnabled } from "@/lib/staff-growth-server";
import { isTestSeedUser } from "@/lib/test-seed";
import {
  CHOICES,
  KYUSHIN_ITEM_KEY,
  KYUSHIN_KEY,
  PARTS,
  dayLabel,
  draftFinal,
  jstToday,
  membersOf,
  newKyId,
  normalizeDay,
  normalizePlan,
  partLabel,
  todosOf,
  type Choice,
  type KyushinPlan,
  type Part,
  type RosterPerson,
} from "@/lib/kyushin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const NO_STORE = { "Cache-Control": "no-store" };
const bad = (error: string, status = 400) => NextResponse.json({ error }, { status, headers: NO_STORE });

async function canManage(user: User): Promise<boolean> {
  if (isAdminUser(user)) return true;
  if (!(await isActiveAccountId(user.id))) return false;
  return (await loadDelegatedItems(user.id).catch(() => [] as string[])).includes(KYUSHIN_ITEM_KEY);
}

/** ポータルの名簿（アカウントのある在籍者）。無効なアカウントは外す。検証用アカウントは見る人が検証用か管理者のときだけ入れる */
async function loadRoster(viewer: User): Promise<RosterPerson[]> {
  const admin = createSupabaseAdminClient();
  const [indexRow, users, away, tests] = await Promise.all([
    serverGetContentRow(STAFF_PROFILES_INDEX_KEY).catch(() => null),
    admin.auth.admin
      .listUsers({ page: 1, perPage: 1000 })
      .then((r) => r.data?.users ?? [])
      .catch(() => [] as User[]),
    loadAwayMap(admin).catch(() => new Map<string, { label: string }>()),
    loadTestSeedIds().catch(() => new Set<string>()),
  ]);
  const banned = new Set(users.filter((u) => u.banned_until && new Date(u.banned_until).getTime() > Date.now()).map((u) => u.id));
  const showTests = tests.has(viewer.id) || isAdminUser(viewer);
  const raw = (indexRow?.data as { items?: unknown } | null)?.items;
  const items = (Array.isArray(raw) ? raw : []) as Record<string, unknown>[];
  return items
    .map((it) => ({ id: typeof it.userId === "string" ? it.userId : "", name: formatPersonName(typeof it.name === "string" ? it.name : ""), role: typeof it.role === "string" ? it.role : "", away: away.get(String(it.userId))?.label ?? "" }))
    .filter((p) => p.id && p.name && !banned.has(p.id) && (showTests || !tests.has(p.id)))
    .sort((a, b) => a.name.localeCompare(b.name, "ja"));
}

/** 見られるか：スイッチ kyushin がONならだれでも。OFFの間は院長・任された人・担当・検証用アカウントだけ（ほかは無いのと同じ404） */
async function canView(user: User, manage: boolean, plan: KyushinPlan): Promise<boolean> {
  if (manage || isTestSeedUser(user) || plan.config.coordinatorIds.includes(user.id)) return true;
  return serverFeatureEnabled("kyushin");
}

async function loadPlan(): Promise<KyushinPlan> {
  const row = await serverGetContentRow(KYUSHIN_KEY).catch(() => null);
  return normalizePlan(row?.data ?? null);
}

async function notify(userIds: string[], body: string, actorId: string) {
  const to = userIds.filter((id) => id && !id.startsWith("n:"));
  if (!to.length) return;
  try {
    await createSupabaseAdminClient()
      .from("portal_messages")
      .insert(to.map((id) => ({ thread_key: `notify:${id}`, author_id: actorId, kind: "text", body })));
  } catch {
    /* 知らせが送れなくても、決めたことは保存されている */
  }
}

export async function GET(req: Request) {
  const g = await requireLogin();
  if (g.response) return g.response;
  const url = new URL(req.url);
  const me = g.user.id;
  const [plan, roster, manage] = await Promise.all([loadPlan(), loadRoster(g.user), canManage(g.user)]);
  const isCoordinator = manage || plan.config.coordinatorIds.includes(me);
  // 第158便: 確定・変更への返事の「やること」は担当（決めた人）にだけ出す。担当が決まっていなければ管理者に。操作の権限は今までどおり
  const isTanto = plan.config.coordinatorIds.length ? plan.config.coordinatorIds.includes(me) : manage;
  if (!(await canView(g.user, manage, plan))) {
    // ホームの知らせは、見られない人には「なし」を返す（あることを伏せる）
    if (url.searchParams.get("summary") === "1") return NextResponse.json({ todos: [] }, { headers: NO_STORE });
    return bad("Not Found", 404);
  }

  // 第156便: 休暇の申請は freee人事労務で行う（ポータルのメニューから外した）。ホームには「有給の申請」の知らせは出さない
  if (url.searchParams.get("summary") === "1") return NextResponse.json({ todos: todosOf(plan, roster, me, isTanto).filter((t) => t.kind !== "leave") }, { headers: NO_STORE });

  const recParam = url.searchParams.get("records");
  const recUser = recParam === "me" ? me : recParam;
  if (recUser) {
    const records = plan.days
      .filter((d) => d.records[recUser])
      .map((d) => ({ dayId: d.id, date: d.date, reason: d.reason, ...d.records[recUser], likes: d.records[recUser].likes.length }))
      .reverse();
    return NextResponse.json({ records }, { headers: NO_STORE });
  }

  if (url.searchParams.get("gcal") === "1") {
    if (!isCoordinator) return bad("担当が見られます", 403);
    const { config, missing } = loadCalendarConfig();
    if (!config) return NextResponse.json({ candidates: [], error: `Googleカレンダーがつながっていません（${missing.join("・")}）` }, { headers: NO_STORE });
    try {
      const events = await fetchCalendarEvents(config, { from: new Date().toISOString(), to: new Date(Date.now() + 200 * 86400_000).toISOString() });
      const known = new Set(plan.days.map((d) => d.date));
      const kw = plan.config.keyword;
      const candidates = events
        .filter((e) => e.title.includes(kw) && !plan.config.dismissed.includes(e.id))
        .map((e) => ({ id: e.id, date: e.start.slice(0, 10), title: e.title, allDay: e.allDay, start: e.allDay ? "" : e.start.slice(11, 16), end: e.allDay ? "" : e.end.slice(11, 16) }))
        .filter((c) => !known.has(c.date));
      return NextResponse.json({ candidates }, { headers: NO_STORE });
    } catch (e) {
      return NextResponse.json({ candidates: [], error: e instanceof Error ? e.message.slice(0, 200) : "読めませんでした" }, { headers: NO_STORE });
    }
  }

  return NextResponse.json({ plan, roster, me, canManage: manage, isCoordinator, isTanto, todos: todosOf(plan, roster, me, isTanto) }, { headers: NO_STORE });
}

const str = (v: unknown, max = 300) => (typeof v === "string" ? v.slice(0, max).trim() : "");
const isChoice = (v: unknown): v is Choice => CHOICES.some((c) => c.id === v);
const isPart = (v: unknown): v is Part => PARTS.some((p) => p.id === v);

export async function POST(req: Request) {
  const g = await requireLogin();
  if (g.response) return g.response;
  const user = g.user;
  const me = user.id;
  const b = ((await req.json().catch(() => null)) ?? {}) as Record<string, unknown>;
  const action = str(b.action, 40);
  const [plan, roster, manage] = await Promise.all([loadPlan(), loadRoster(user), canManage(user)]);
  const isCoordinator = manage || plan.config.coordinatorIds.includes(me);
  // 第158便: 確定・変更への返事の「やること」は担当（決めた人）にだけ出す。担当が決まっていなければ管理者に。操作の権限は今までどおり
  const isTanto = plan.config.coordinatorIds.length ? plan.config.coordinatorIds.includes(me) : manage;
  if (!(await canView(user, manage, plan))) return bad("Not Found", 404);
  const now = new Date().toISOString();
  const today = jstToday();
  const day = typeof b.dayId === "string" ? plan.days.find((d) => d.id === b.dayId) : undefined;
  const myName = roster.find((p) => p.id === me)?.name ?? "スタッフ";

  const save = async (extra: Record<string, unknown> = {}) => {
    plan.updatedAt = now;
    const ok = await serverPutContentRow(KYUSHIN_KEY, "admin", plan, user.email || me);
    if (!ok) return bad("保存できませんでした", 500);
    return NextResponse.json({ plan, todos: todosOf(plan, roster, me, isTanto), ...extra }, { headers: NO_STORE });
  };
  const noDay = () => bad("その休診日が見つかりません。読み込み直してください", 409);

  // ─── 本人の分（だれでも） ───
  if (action === "wish") {
    if (!day) return noDay();
    if (day.decided) return bad("確定したあとは「変更をお願いする」から出してください", 409);
    if (!isChoice(b.choice)) return bad("出勤するかを選んでください");
    const part: Part = isPart(b.part) ? b.part : "all";
    const old = day.wishes[me];
    day.wishes[me] = { choice: b.choice, part: b.choice === "yes" ? part : "all", purpose: str(b.purpose), consult: str(b.consult), note: str(b.note), at: now, leaveApplied: old?.leaveApplied ?? false, change: null };
    return save();
  }
  if (action === "unwish") {
    if (!day) return noDay();
    if (day.decided) return bad("確定したあとは取り下げられません", 409);
    delete day.wishes[me];
    return save();
  }
  if (action === "change") {
    if (!day) return noDay();
    const w = day.wishes[me] ?? { choice: "no" as Choice, part: "all" as Part, purpose: "", consult: "", note: "", at: now, leaveApplied: false, change: null };
    if (b.cancel === true) w.change = null;
    else {
      if (!isChoice(b.choice)) return bad("どうしたいかを選んでください");
      w.change = { choice: b.choice, part: isPart(b.part) ? b.part : "all", note: str(b.note), at: now, status: "open", reply: "" };
    }
    day.wishes[me] = w;
    const res = await save();
    if (w.change) await notify(plan.config.coordinatorIds.filter((id) => id !== me), `🗓️ ${myName}さんから、${dayLabel(day.date)}の出勤の変更のお願いがあります`, me);
    return res;
  }
  if (action === "leave") {
    if (!day) return noDay();
    const w = day.wishes[me];
    if (!w) return bad("希望が見つかりません", 409);
    w.leaveApplied = b.value === true;
    return save();
  }
  if (action === "record") {
    if (!day) return noDay();
    if (day.date > today) return bad("記録は、その日から書けます");
    const score = [1, 2, 3].includes(Number(b.score)) ? Number(b.score) : 0;
    const old = day.records[me];
    const handover = str(b.handover, 1000);
    day.records[me] = { from: str(b.from, 5), to: str(b.to, 5), score, purpose: str(b.purpose) || day.wishes[me]?.purpose || "", review: str(b.review, 2000), handover, at: now, likes: old?.likes ?? [] };
    if (day.decided && day.final[me]?.status !== "work") day.final[me] = { status: "work", part: "all", note: "予定外に出勤" };
    // 引継ぎは「🔁 引継ぎ」へ（同じ日の同じ人の分は上書き）
    const key = `rec|${day.id}|${me}`;
    const i = plan.handovers.findIndex((h) => h.legacyKey === key);
    if (handover) {
      const prev = i >= 0 ? plan.handovers[i] : null;
      const item = { id: prev?.id ?? newKyId("ho"), fromId: me, text: handover, date: day.date, status: prev?.status ?? ("open" as const), dayId: prev?.dayId ?? "", at: now, legacyKey: key };
      if (prev) plan.handovers[i] = item;
      else plan.handovers.push(item);
    } else if (i >= 0) plan.handovers.splice(i, 1);
    return save();
  }
  if (action === "like") {
    if (!day) return noDay();
    const who = str(b.userId, 80);
    const r = day.records[who];
    if (!r) return bad("記録が見つかりません", 409);
    if (who === me) return bad("自分の記録には押せません");
    r.likes = r.likes.includes(me) ? r.likes.filter((x) => x !== me) : [...r.likes, me];
    return save();
  }
  if (action === "jobJoin") {
    if (!day) return noDay();
    const j = day.jobs.find((x) => x.id === b.jobId);
    if (!j) return bad("立ち会いが見つかりません", 409);
    if (b.role === "lead") j.leadId = j.leadId === me ? "" : j.leadId || me;
    else j.withIds = j.withIds.includes(me) ? j.withIds.filter((x) => x !== me) : [...j.withIds, me];
    return save();
  }
  if (action === "jobDone") {
    if (!day) return noDay();
    const j = day.jobs.find((x) => x.id === b.jobId);
    if (!j) return bad("立ち会いが見つかりません", 409);
    if (!(isCoordinator || j.leadId === me || j.withIds.includes(me))) return bad("立ち会った人か担当が押せます", 403);
    j.done = b.done !== false;
    j.afterMemo = str(b.afterMemo, 2000) || j.afterMemo;
    return save();
  }
  if (action === "handover") {
    const h = plan.handovers.find((x) => x.id === b.id);
    if (!h) return bad("引継ぎが見つかりません", 409);
    h.status = b.status === "done" || b.status === "scheduled" ? b.status : "open";
    h.dayId = h.status === "scheduled" ? str(b.toDayId, 60) : "";
    return save();
  }

  // ─── 調整役・担当 ───
  if (!isCoordinator) return bad("担当ができます", 403);

  if (action === "daySave") {
    const raw = (b.day ?? {}) as Record<string, unknown>;
    const old = typeof raw.id === "string" ? plan.days.find((d) => d.id === raw.id) : undefined;
    const next = normalizeDay({ ...(old ?? {}), ...raw, id: old?.id ?? newKyId("day"), wishes: old?.wishes ?? {}, final: old?.final ?? {}, records: old?.records ?? {}, jobs: old?.jobs ?? [], decided: old?.decided ?? false, decidedAt: old?.decidedAt ?? "", decidedBy: old?.decidedBy ?? "", legacyId: old?.legacyId ?? "", gcalId: old?.gcalId ?? "" });
    if (!next) return bad("日付を入れてください");
    if (plan.days.some((d) => d.date === next.date && d.id !== next.id)) return bad("その日はもう入っています");
    plan.days = old ? plan.days.map((d) => (d.id === next.id ? next : d)) : [...plan.days, next];
    plan.days.sort((x, y) => x.date.localeCompare(y.date));
    return save();
  }
  if (action === "dayDelete") {
    if (!day) return noDay();
    if (Object.keys(day.wishes).length || Object.keys(day.records).length) return bad("希望や記録がある日は消せません（休診日でなくなったときは、メモに書いてください）", 409);
    plan.days = plan.days.filter((d) => d.id !== day.id);
    return save();
  }
  if (action === "gcalAdd") {
    const date = str(b.date, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return bad("日付が正しくありません");
    if (plan.days.some((d) => d.date === date)) return bad("その日はもう入っています", 409);
    const nd = normalizeDay({ id: newKyId("day"), date, allDay: b.allDay !== false, start: str(b.start, 5), end: str(b.end, 5), reason: str(b.reason, 80) || "研修のため", gcalId: str(b.gcalId, 200), kind: "closed" });
    if (!nd) return bad("入れられませんでした");
    plan.days.push(nd);
    plan.days.sort((x, y) => x.date.localeCompare(y.date));
    return save();
  }
  if (action === "gcalDismiss") {
    const id = str(b.gcalId, 200);
    if (id && !plan.config.dismissed.includes(id)) plan.config.dismissed.push(id);
    return save();
  }
  if (action === "decide") {
    if (!day) return noDay();
    const draft = draftFinal(day, membersOf(day, roster, plan.config));
    const given = (b.final ?? {}) as Record<string, { status?: string; part?: string; note?: string }>;
    for (const [id, f] of Object.entries(given)) if (f?.status === "work" || f?.status === "off") draft[id] = { status: f.status, part: isPart(f.part) ? f.part : "all", note: str(f.note) };
    day.final = draft;
    day.decided = true;
    day.decidedAt = now;
    day.decidedBy = me;
    const res = await save();
    const work = Object.entries(draft).filter(([, f]) => f.status === "work").map(([id]) => id);
    const off = Object.entries(draft).filter(([, f]) => f.status === "off").map(([id]) => id);
    await notify(work, `🗓️ ${dayLabel(day.date)}の休診日は「✓ 出勤」に決まりました。くわしくは「🗓️ 休診日」で見られます`, me);
    await notify(off, `🗓️ ${dayLabel(day.date)}の休診日は「🌿 お休み」に決まりました。有給などの申請は freee人事労務でお願いします`, me);
    return res;
  }
  if (action === "undecide") {
    if (!day) return noDay();
    day.decided = false;
    return save();
  }
  if (action === "finalEdit") {
    if (!day) return noDay();
    const id = str(b.userId, 80);
    if (!id) return bad("人を選んでください");
    const status = b.status === "work" ? "work" : "off";
    const before = day.final[id]?.status;
    day.final[id] = { status, part: isPart(b.part) ? b.part : "all", note: str(b.note) };
    const res = await save();
    if (day.decided && before !== status) await notify([id], `🗓️ ${dayLabel(day.date)}の休診日は「${status === "work" ? `✓ 出勤（${partLabel(day.final[id].part)}）` : "🌿 お休み"}」に変わりました`, me);
    return res;
  }
  if (action === "changeAnswer") {
    if (!day) return noDay();
    const id = str(b.userId, 80);
    const w = day.wishes[id];
    if (!w?.change) return bad("変更のお願いが見つかりません", 409);
    const ok = b.ok === true;
    w.change.status = ok ? "ok" : "ng";
    w.change.reply = str(b.reply);
    if (ok) day.final[id] = w.change.choice === "yes" ? { status: "work", part: w.change.part, note: w.change.note } : { status: "off", part: "all", note: w.change.note };
    const res = await save();
    await notify([id], `🗓️ ${dayLabel(day.date)}の変更のお願いは「${ok ? "OK" : "今回は見送り"}」になりました${w.change.reply ? `（${w.change.reply}）` : ""}`, me);
    return res;
  }
  if (action === "jobSave") {
    if (!day) return noDay();
    const id = str(b.jobId, 60) || newKyId("job");
    const title = str(b.title, 80);
    if (!title) return bad("立ち会いの名前を入れてください");
    const old = day.jobs.find((j) => j.id === id);
    const j = { id, title, start: str(b.start, 5), end: str(b.end, 5), leadId: old?.leadId ?? "", withIds: old?.withIds ?? [], done: old?.done ?? false, afterMemo: old?.afterMemo ?? "" };
    day.jobs = old ? day.jobs.map((x) => (x.id === id ? j : x)) : [...day.jobs, j];
    return save();
  }
  if (action === "jobDelete") {
    if (!day) return noDay();
    day.jobs = day.jobs.filter((j) => j.id !== b.jobId);
    return save();
  }

  // ─── 担当だけ ───
  if (!manage) return bad("担当だけができます", 403);

  if (action === "config") {
    const c = (b.config ?? {}) as Record<string, unknown>;
    if (Array.isArray(c.coordinatorIds)) plan.config.coordinatorIds = c.coordinatorIds.filter((x): x is string => typeof x === "string").slice(0, 10);
    if (typeof c.keyword === "string") plan.config.keyword = c.keyword.trim().slice(0, 20) || "休診";
    if (c.workdays && typeof c.workdays === "object") for (const [k, v] of Object.entries(c.workdays as Record<string, unknown>)) plan.config.workdays[k] = (Array.isArray(v) ? v : []).map(Number).filter((n) => n >= 0 && n <= 6);
    if (Array.isArray(c.excluded)) plan.config.excluded = c.excluded.filter((x): x is string => typeof x === "string");
    return save();
  }
  // 第165便: 名簿外の人（取り込みで名前が合わなかった人）を名簿の本人に付け替える。本人の記録・ポートフォリオに入る
  if (action === "remapPerson") {
    const from = str(b.from, 120);
    const to = str(b.to, 120);
    if (!from.startsWith("n:") || !roster.some((p) => p.id === to)) return bad("付け替える人を選んでください");
    const r = remapPerson(plan, from, to);
    if (r.moved === 0) return bad("付け替えるものが見つかりませんでした", 409);
    // 第166便: 付け替える前の控え（間違えたときに戻せるように。読み書きはサーバーだけ）
    if (!(await serverPutContentRow(`${KYUSHIN_KEY}_before_remap`, "admin", { at: now, by: myName, from, to, plan }, user.email || me))) return bad("控えを保存できなかったので、付け替えをやめました", 500);
    Object.assign(plan, r.plan);
    const toName = roster.find((p) => p.id === to)?.name ?? "";
    plan.importLog = [{ at: now, by: myName, summary: `${from.slice(2)} を ${toName} さんに付け替え（${r.moved}か所）` }, ...plan.importLog].slice(0, 50);
    return save({ moved: r.moved });
  }
  if (action === "importPreview" || action === "importApply") {
    const mapping = (b.mapping && typeof b.mapping === "object" ? b.mapping : {}) as Record<string, string>;
    const { plan: next, preview } = importLegacy(b.file, plan, roster, formatPersonName, mapping);
    if (!preview.ok) return bad(preview.error ?? "読めませんでした");
    if (action === "importPreview") return NextResponse.json({ preview }, { headers: NO_STORE });
    next.importLog.push({ at: now, by: myName, summary: `今のアプリから取り込み（書き出し ${preview.exportedAt || "日時不明"}）：${Object.entries(preview.after).map(([k, v]) => `${k} ${v}/${preview.before[k] ?? 0}`).join("・")}` });
    next.importLog = next.importLog.slice(-20);
    Object.assign(plan, next);
    return save({ preview });
  }
  return bad("中身が正しくありません");
}
