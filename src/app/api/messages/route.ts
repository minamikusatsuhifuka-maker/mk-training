// 第40便: 📨 連絡
//   GET → 自分が読める会話の一覧（未読の数・最後のひとこと）と名簿
//   POST { thread, body, kind?, progress? } → 送る
import { NextResponse } from "next/server";
import { isAdminUser } from "@/lib/admin-role";
import { accessOf } from "@/lib/messages-server";
import { NO_STORE, isMissingTable, authorizeMessages } from "@/lib/messages-api-server";
import { ALL_KEY, MESSAGE_MAX, dmMembers, kindOfKey, roleKey, groupKey, type ThreadSummary } from "@/lib/messages";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const c = await authorizeMessages();
  if (c.response) return c.response;
  const { user, db, members, groups } = c.ctx;
  const admin = isAdminUser(user);
  const me = user.id;
  const nameOf = new Map(members.map((m) => [m.userId, m.name]));
  const myRole = members.find((m) => m.userId === me)?.role ?? "";

  const since = new Date(Date.now() - 180 * 86400000).toISOString();
  const [msgs, reads] = await Promise.all([
    db
      .from("portal_messages")
      .select("thread_key, author_id, body, created_at")
      .is("deleted_at", null)
      .gte("created_at", since)
      .order("created_at", { ascending: false })
      .limit(3000),
    db.from("portal_message_reads").select("thread_key, last_read_at").eq("user_id", me),
  ]);
  if (isMissingTable(msgs.error) || isMissingTable(reads.error)) {
    return NextResponse.json({ tableMissing: true, threads: [], members, me, isAdmin: admin }, { headers: NO_STORE });
  }
  if (msgs.error) return NextResponse.json({ error: "読み込めませんでした" }, { status: 500, headers: NO_STORE });
  const readAt = new Map((reads.data ?? []).map((r) => [r.thread_key as string, r.last_read_at as string]));

  const keys = new Set<string>([ALL_KEY]);
  const roles = Array.from(new Set(members.map((m) => m.role).filter(Boolean)));
  if (admin) roles.forEach((r) => keys.add(roleKey(r)));
  else if (myRole) keys.add(roleKey(myRole));
  for (const g of groups) if (admin || g.members.includes(me)) keys.add(groupKey(g.id));
  for (const m of msgs.data ?? []) {
    const pair = dmMembers(m.thread_key as string);
    if (pair && (pair.includes(me) || admin)) keys.add(m.thread_key as string);
  }

  const threads: ThreadSummary[] = [];
  for (const key of keys) {
    const acc = accessOf(key, user, members, groups);
    if (!acc.canRead) continue;
    const list = (msgs.data ?? []).filter((m) => m.thread_key === key);
    const last = list[0];
    const r = readAt.get(key) ?? "";
    const unread = list.filter((m) => m.author_id !== me && (!r || (m.created_at as string) > r)).length;
    const kind = kindOfKey(key)!;
    let title = "全体";
    if (kind === "role") title = key.slice(5);
    if (kind === "group") title = groups.find((g) => g.id === key.slice(6))?.name ?? "グループ";
    if (kind === "dm") {
      const pair = dmMembers(key)!;
      title = pair.includes(me)
        ? nameOf.get(pair[0] === me ? pair[1] : pair[0]) ?? "（名前なし）"
        : `${nameOf.get(pair[0]) ?? "？"} と ${nameOf.get(pair[1]) ?? "？"}`;
    }
    threads.push({
      key,
      kind,
      title,
      // 院長が自分の入っていない1対1を読むときは、未読に数えない（見守るだけ）
      unread: kind === "dm" && !dmMembers(key)!.includes(me) ? 0 : unread,
      lastAt: (last?.created_at as string) ?? null,
      lastText: last ? `${nameOf.get(last.author_id as string) ?? ""}：${String(last.body).slice(0, 40)}` : "",
      directorCanRead: kind === "dm" ? true : undefined,
    });
  }
  const order = { all: 0, role: 1, group: 2, dm: 3 } as const;
  threads.sort((a, b) => order[a.kind] - order[b.kind] || (b.lastAt ?? "").localeCompare(a.lastAt ?? ""));
  return NextResponse.json({ threads, members, me, isAdmin: admin, myRole }, { headers: NO_STORE });
}

export async function POST(req: Request) {
  const c = await authorizeMessages();
  if (c.response) return c.response;
  const { user, db, members, groups } = c.ctx;
  const body = (await req.json().catch(() => null)) as {
    thread?: unknown;
    body?: unknown;
    kind?: unknown;
    progress?: unknown;
  } | null;
  const thread = typeof body?.thread === "string" ? body.thread : "";
  const text = typeof body?.body === "string" ? body.body.trim().slice(0, MESSAGE_MAX) : "";
  if (!thread || !text) return NextResponse.json({ error: "書く内容がありません" }, { status: 400, headers: NO_STORE });
  const acc = accessOf(thread, user, members, groups);
  // 1対1：相手が名簿にいるか（自分あての1対1はつくらない）
  const pair = dmMembers(thread);
  if (pair && (pair[0] === pair[1] || !pair.every((id) => members.some((m) => m.userId === id)))) {
    return NextResponse.json({ error: "その相手には送れません" }, { status: 400, headers: NO_STORE });
  }
  if (!acc.canWrite) return NextResponse.json({ error: "Not Found" }, { status: 404, headers: NO_STORE });
  const kind = body?.kind === "progress" ? "progress" : "text";
  let progress: { what: string; percent: number; next: string } | null = null;
  if (kind === "progress" && body?.progress && typeof body.progress === "object") {
    const p = body.progress as Record<string, unknown>;
    const pct = typeof p.percent === "number" ? Math.max(0, Math.min(100, Math.round(p.percent))) : 0;
    progress = {
      what: typeof p.what === "string" ? p.what.slice(0, 200) : "",
      percent: pct,
      next: typeof p.next === "string" ? p.next.slice(0, 300) : "",
    };
  }
  const { data, error } = await db
    .from("portal_messages")
    .insert({ thread_key: thread, author_id: user.id, kind, body: text, progress })
    .select("id, created_at")
    .single();
  if (isMissingTable(error)) return NextResponse.json({ error: "院長が準備（SQLの実行）をすると使えます" }, { status: 503, headers: NO_STORE });
  if (error || !data) return NextResponse.json({ error: "送れませんでした" }, { status: 500, headers: NO_STORE });
  await db.from("portal_message_reads").upsert({ thread_key: thread, user_id: user.id, last_read_at: data.created_at });
  return NextResponse.json({ id: data.id, createdAt: data.created_at }, { headers: NO_STORE });
}
