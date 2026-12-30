// 第160便: 📝 日々の取り組み（第1段：今日の記録）
//   GET ?view=me              → { today, entries(自分・新しい順60件), kyushin(今日が休診日の出勤なら), yesterdayTomorrow, me, isTanto }
//   GET ?view=team            → { feed }（ほかの人の記録のうち見られるもの・14日分。数は出さない）
//   GET ?summary=1            → { needToday, tomorrow }（ホームの今日やること用）
//   GET ?learn=<userId|me>    → { items }（ポートフォリオ：学んだ・気づいた）
//   GET ?handovers=1          → { items }（引継ぎ：日報の分）
//   POST { action: "save", entry, toTask }  → 保存（休診日の出勤日は 目的・取り組み・実施結果・振り返り・評価 が必須。休診日の記録にも入る）
//   POST { action: "like", ownerId, date } / { action: "handover", ownerId, date, done }
// スイッチ daily がOFFの間は、院長・検証用アカウントだけ（ほかは無いのと同じ404）
import { NextResponse } from "next/server";
import type { User } from "@supabase/supabase-js";
import { requireLogin } from "@/lib/require-login";
import { isAdminUser } from "@/lib/admin-role";
import { isTestSeedUser } from "@/lib/test-seed";
import { serverFeatureEnabled } from "@/lib/staff-growth-server";
import { serverGetContentRow, serverPutContentRow } from "@/lib/content-store-server";
import { loadProfilesIndexServer } from "@/lib/staff-growth-roster-server";
import { loadAllDailyLogs, loadDailyLog, loadKyushinPlan, saveDailyLog, upsertDailyEntry } from "@/lib/daily-server";
import { DAILY_FEATURE, canSee, isEmptyEntry, normalizeEntry } from "@/lib/daily";
import { KYUSHIN_KEY, finalOf } from "@/lib/kyushin";
import { jstToday } from "@/lib/notices";
import { STAFF_TASKS_KEY } from "@/lib/staff-tasks";
import { loadAwayMap } from "@/lib/away-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const NO_STORE = { "Cache-Control": "no-store" };
const bad = (error: string, status = 400) => NextResponse.json({ error }, { status, headers: NO_STORE });

async function canView(user: User): Promise<boolean> {
  if (isAdminUser(user) || isTestSeedUser(user)) return true;
  return serverFeatureEnabled(DAILY_FEATURE);
}
/** 「担当だけ」を見られる人：院長・河村（管理者）と、休診日の担当 */
async function isTantoUser(user: User): Promise<boolean> {
  if (isAdminUser(user)) return true;
  return (await loadKyushinPlan()).config.coordinatorIds.includes(user.id);
}
const yesterdayOf = (d: string) => new Date(Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)) - 86400_000).toISOString().slice(0, 10);

export async function GET(req: Request) {
  const g = await requireLogin();
  if (g.response) return g.response;
  const url = new URL(req.url);
  const me = g.user.id;
  if (!(await canView(g.user))) {
    if (url.searchParams.get("summary") === "1") return NextResponse.json({ needToday: false, tomorrow: "" }, { headers: NO_STORE });
    return bad("Not Found", 404);
  }
  const today = jstToday();

  if (url.searchParams.get("summary") === "1") {
    // 第161便: 産休・育休・休職中の人には「今日の記録」を出さない（書かなくても未記録として扱わない）
    if ((await loadAwayMap().catch(() => new Map())).has(me)) return NextResponse.json({ needToday: false, tomorrow: "", away: true }, { headers: NO_STORE });
    const log = await loadDailyLog(me);
    const t = log.entries.find((e) => e.date === today);
    const prev = log.entries.find((e) => e.date < today && e.tomorrow.trim());
    return NextResponse.json({ needToday: !t || isEmptyEntry(t), tomorrow: prev && prev.date >= yesterdayOf(yesterdayOf(today)) ? prev.tomorrow : "" }, { headers: NO_STORE });
  }

  const learnFor = url.searchParams.get("learn");
  if (learnFor) {
    const owner = learnFor === "me" ? me : learnFor;
    const tanto = await isTantoUser(g.user);
    const log = await loadDailyLog(owner);
    const items = log.entries.filter((e) => e.learned.trim() && canSee(e, owner, me, tanto)).slice(0, 30).map((e) => ({ date: e.date, learned: e.learned, kyushin: !!e.kyushinDayId }));
    return NextResponse.json({ items }, { headers: NO_STORE });
  }

  if (url.searchParams.get("view") === "team" || url.searchParams.get("handovers") === "1") {
    const [logs, names, tanto] = await Promise.all([loadAllDailyLogs(), loadProfilesIndexServer(), isTantoUser(g.user)]);
    const nameOf = (id: string) => names.find((n) => n.userId === id)?.name ?? "スタッフ";
    if (url.searchParams.get("handovers") === "1") {
      const items: { ownerId: string; name: string; date: string; text: string; done: boolean }[] = [];
      for (const [uid, log] of logs) for (const e of log.entries) if (e.handover.trim() && !e.kyushinDayId && canSee(e, uid, me, tanto)) items.push({ ownerId: uid, name: nameOf(uid), date: e.date, text: e.handover, done: e.handoverDone });
      items.sort((a, b) => b.date.localeCompare(a.date));
      return NextResponse.json({ items: items.slice(0, 200) }, { headers: NO_STORE });
    }
    const since = new Date(Date.UTC(+today.slice(0, 4), +today.slice(5, 7) - 1, +today.slice(8, 10)) - 14 * 86400_000).toISOString().slice(0, 10);
    const feed: Record<string, unknown>[] = [];
    for (const [uid, log] of logs) {
      for (const e of log.entries) {
        if (e.date < since || isEmptyEntry(e) || !canSee(e, uid, me, tanto)) continue;
        feed.push({ ownerId: uid, name: nameOf(uid), date: e.date, did: e.did, learned: e.learned, share: e.share, shareImportant: e.shareImportant, visibility: e.visibility, kyushin: !!e.kyushinDayId, purpose: e.purpose, result: e.result, review: e.review, score: e.score, likes: e.likes.length, liked: e.likes.includes(me), mine: uid === me });
      }
    }
    feed.sort((a, b) => String(b.date).localeCompare(String(a.date)));
    return NextResponse.json({ feed: feed.slice(0, 300) }, { headers: NO_STORE });
  }

  // 自分の画面
  const [log, plan, tanto] = await Promise.all([loadDailyLog(me), loadKyushinPlan(), isTantoUser(g.user)]);
  const date = /^\d{4}-\d{2}-\d{2}$/.test(url.searchParams.get("date") ?? "") ? (url.searchParams.get("date") as string) : today;
  const day = plan.days.find((d) => d.date === date);
  const f = day ? finalOf(day, me) : null;
  const kyushin = day && (f?.status === "work" || day.records[me]) ? { dayId: day.id, reason: day.reason, purpose: day.records[me]?.purpose || day.wishes[me]?.purpose || "", part: f?.part ?? "all" } : null;
  const prev = log.entries.find((e) => e.date < date && e.tomorrow.trim());
  return NextResponse.json({ me, isTanto: tanto, date, entry: log.entries.find((e) => e.date === date) ?? null, entries: log.entries.slice(0, 60), kyushin, yesterdayTomorrow: prev?.tomorrow ?? "" }, { headers: NO_STORE });
}

export async function POST(req: Request) {
  const g = await requireLogin();
  if (g.response) return g.response;
  const user = g.user;
  const me = user.id;
  if (!(await canView(user))) return bad("Not Found", 404);
  const b = ((await req.json().catch(() => null)) ?? {}) as Record<string, unknown>;
  const action = typeof b.action === "string" ? b.action : "";
  const now = new Date().toISOString();
  const today = jstToday();
  const names = await loadProfilesIndexServer();
  const myName = names.find((n) => n.userId === me)?.name ?? "スタッフ";

  if (action === "save") {
    const raw = (b.entry ?? {}) as Record<string, unknown>;
    const entry = normalizeEntry({ ...raw, date: typeof raw.date === "string" ? raw.date : today, at: now, updatedAt: now });
    if (!entry) return bad("日付が正しくありません");
    if (entry.date > today) return bad("あしたの記録は、あした書けます");
    if (isEmptyEntry(entry)) return bad("ひとことでいいので、書いてから保存してください");

    // 休診日に出勤した日：目的・取り組み・実施結果・振り返り・評価が必須 → 休診日の記録にも入れる（入れ直さない）
    const plan = await loadKyushinPlan();
    const day = plan.days.find((d) => d.date === entry.date);
    const f = day ? finalOf(day, me) : null;
    if (day && (f?.status === "work" || entry.kyushinDayId === day.id)) {
      const missing = [!entry.purpose.trim() && "目的", !entry.did.trim() && "取り組み（今日やったこと）", !entry.result.trim() && "実施結果", !entry.review.trim() && "振り返り", !entry.score && "評価（◎○△）"].filter(Boolean);
      if (missing.length) return bad(`休診日の出勤日は、${missing.join("・")}も書いてください`);
      entry.kyushinDayId = day.id;
      const old = day.records[me];
      day.records[me] = {
        from: entry.from,
        to: entry.to,
        score: entry.score,
        purpose: entry.purpose,
        review: [`取り組み：${entry.did}`, `実施結果：${entry.result}`, `振り返り：${entry.review}`].join("\n"),
        handover: entry.handover,
        at: now,
        likes: old?.likes ?? [],
      };
      if (day.decided && day.final[me]?.status !== "work") day.final[me] = { status: "work", part: "all", note: "予定外に出勤" };
      // 引継ぎは休診日の「🔁 引継ぎ」へ（休診日の画面で書いたときと同じ置き場所・二重に出さない）
      const hk = `rec|${day.id}|${me}`;
      const hi = plan.handovers.findIndex((h) => h.legacyKey === hk);
      if (entry.handover.trim()) {
        const prev = hi >= 0 ? plan.handovers[hi] : null;
        const item = { id: prev?.id ?? `ho-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, fromId: me, text: entry.handover, date: day.date, status: prev?.status ?? ("open" as const), dayId: prev?.dayId ?? "", at: now, legacyKey: hk };
        if (prev) plan.handovers[hi] = item;
        else plan.handovers.push(item);
      } else if (hi >= 0) plan.handovers.splice(hi, 1);
      plan.updatedAt = now;
      if (!(await serverPutContentRow(KYUSHIN_KEY, "admin", plan, user.email || me))) return bad("休診日の記録を保存できませんでした。もう一度押してください", 500);
    } else entry.kyushinDayId = "";

    // ④をタスクに（選んだときだけ・1回だけ）
    if (b.toTask === true && entry.tomorrow.trim() && !entry.taskId) {
      const row = await serverGetContentRow(STAFF_TASKS_KEY).catch(() => null);
      const tasks = Array.isArray(row?.data) ? (row!.data as Record<string, unknown>[]) : [];
      const id = `t-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
      tasks.push({ id, title: entry.tomorrow.split("\n")[0].slice(0, 80), assignee: myName, assignees: [myName], status: "todo", note: `📝 日々の取り組み（${entry.date}）から\n${entry.tomorrow}`, createdBy: myName, origin: "portal", createdAt: now, updatedAt: now });
      if (await serverPutContentRow(STAFF_TASKS_KEY, "staff", tasks, user.email || me)) entry.taskId = id;
    }

    const log = await upsertDailyEntry(me, entry, user.email || me);
    if (!log) return bad("保存できませんでした", 500);
    return NextResponse.json({ ok: true, entry: log.entries.find((e) => e.date === entry.date), entries: log.entries.slice(0, 60), kyushinSaved: !!entry.kyushinDayId, taskId: entry.taskId }, { headers: NO_STORE });
  }

  if (action === "like" || action === "handover") {
    const owner = typeof b.ownerId === "string" ? b.ownerId : "";
    const date = typeof b.date === "string" ? b.date : "";
    if (!owner || !date) return bad("中身が正しくありません");
    const tanto = await isTantoUser(user);
    const log = await loadDailyLog(owner);
    const e = log.entries.find((x) => x.date === date);
    if (!e || !canSee(e, owner, me, tanto)) return bad("記録が見つかりません", 404);
    if (action === "like") {
      if (owner === me) return bad("自分の記録には押せません");
      e.likes = e.likes.includes(me) ? e.likes.filter((x) => x !== me) : [...e.likes, me];
    } else e.handoverDone = b.done === true;
    if (!(await saveDailyLog(owner, log, user.email || me))) return bad("保存できませんでした", 500);
    return NextResponse.json({ ok: true }, { headers: NO_STORE });
  }
  return bad("中身が正しくありません");
}
