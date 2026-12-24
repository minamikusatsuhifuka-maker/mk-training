// 第41便: 画面に出る知らせ（タスクの変更など）
//   GET → まだ見ていない知らせ（全体と自分あて・自分がしたことは除く・新しい順に20件）
//   POST { seen: true } → ここまで見た
import { NextResponse } from "next/server";
import { NO_STORE, authorizeMessages, isMissingTable } from "@/lib/messages-api-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const SEEN_KEY = "notify";

export async function GET() {
  const c = await authorizeMessages();
  if (c.response) return c.response;
  const { user, db } = c.ctx;
  const seen = await db.from("portal_message_reads").select("last_read_at").eq("thread_key", SEEN_KEY).eq("user_id", user.id).maybeSingle();
  if (isMissingTable(seen.error)) return NextResponse.json({ items: [], tableMissing: true }, { headers: NO_STORE });
  // はじめての人は、今から後の知らせだけ（過去の分が一度に出ないように）
  const since = (seen.data?.last_read_at as string) ?? new Date(Date.now() - 3600000).toISOString();
  const { data, error } = await db
    .from("portal_messages")
    .select("id, thread_key, author_id, body, created_at")
    .in("thread_key", ["notify:all", `notify:${user.id}`])
    .is("deleted_at", null)
    .gt("created_at", since)
    .neq("author_id", user.id)
    .order("created_at", { ascending: false })
    .limit(20);
  if (error) return NextResponse.json({ items: [] }, { headers: NO_STORE });
  const items = (data ?? []).map((m) => ({
    id: m.id as string,
    personal: m.thread_key !== "notify:all",
    text: m.body as string,
    at: m.created_at as string,
  }));
  return NextResponse.json({ items }, { headers: NO_STORE });
}

export async function POST() {
  const c = await authorizeMessages();
  if (c.response) return c.response;
  const { user, db } = c.ctx;
  await db.from("portal_message_reads").upsert({ thread_key: SEEN_KEY, user_id: user.id, last_read_at: new Date().toISOString() });
  return NextResponse.json({ ok: true }, { headers: NO_STORE });
}
