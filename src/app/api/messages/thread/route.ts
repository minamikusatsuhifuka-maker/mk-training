// 第40便: 📨 連絡 — 1つの会話を開く
//   GET ?key=<会話>&before=<日時> → 新しい順に100件（画面では古い順に並べる）と既読。開いた人は「ここまで読んだ」になる
import { NextResponse } from "next/server";
import { isAdminUser } from "@/lib/admin-role";
import { accessOf } from "@/lib/messages-server";
import { NO_STORE, isMissingTable, authorizeMessages } from "@/lib/messages-api-server";
import { dmMembers, type PortalMessage } from "@/lib/messages";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const c = await authorizeMessages();
  if (c.response) return c.response;
  const { user, db, members, groups } = c.ctx;
  const url = new URL(req.url);
  const key = url.searchParams.get("key") ?? "";
  const before = url.searchParams.get("before");
  const acc = accessOf(key, user, members, groups);
  if (!acc.canRead) return NextResponse.json({ error: "Not Found" }, { status: 404, headers: NO_STORE });
  const me = user.id;
  const admin = isAdminUser(user);
  const nameOf = new Map(members.map((m) => [m.userId, m.name]));

  let q = db
    .from("portal_messages")
    .select("id, thread_key, author_id, kind, body, progress, created_at, edited_at, deleted_at")
    .eq("thread_key", key)
    .order("created_at", { ascending: false })
    .limit(100);
  if (before) q = q.lt("created_at", before);
  const [msgs, reads] = await Promise.all([q, db.from("portal_message_reads").select("user_id, last_read_at").eq("thread_key", key)]);
  if (isMissingTable(msgs.error) || isMissingTable(reads.error)) {
    return NextResponse.json({ tableMissing: true, messages: [] }, { headers: NO_STORE });
  }
  if (msgs.error) return NextResponse.json({ error: "読み込めませんでした" }, { status: 500, headers: NO_STORE });

  const readMap = new Map((reads.data ?? []).map((r) => [r.user_id as string, r.last_read_at as string]));
  const isDm = !!dmMembers(key);
  const messages: PortalMessage[] = (msgs.data ?? [])
    .map((m) => {
      const deleted = !!m.deleted_at;
      const author = m.author_id as string;
      const created = m.created_at as string;
      // 既読：読める人のうち、書いた人以外で「ここまで読んだ」がこの連絡より後の人
      const others = acc.members.filter((id) => id !== author);
      const readers = others.filter((id) => (readMap.get(id) ?? "") >= created);
      const out: PortalMessage = {
        id: m.id as string,
        threadKey: key,
        authorId: author,
        authorName: nameOf.get(author) ?? "（名前なし）",
        kind: m.kind === "progress" ? "progress" : "text",
        body: deleted ? "" : (m.body as string),
        progress: deleted ? null : ((m.progress as PortalMessage["progress"]) ?? null),
        createdAt: created,
        editedAt: (m.edited_at as string) ?? null,
        deleted,
        readCount: readers.length,
        memberCount: others.length,
      };
      if (author === me || admin) out.readers = readers.map((id) => nameOf.get(id) ?? "？");
      if (isDm) delete out.memberCount;
      return out;
    })
    .reverse();

  // 開いた＝ここまで読んだ（院長が自分の入っていない1対1を開いたときは、既読をつけない）
  const pair = dmMembers(key);
  if (!pair || pair.includes(me)) {
    await db.from("portal_message_reads").upsert({ thread_key: key, user_id: me, last_read_at: new Date().toISOString() });
  }
  // 第41便: この会話を読める人（だれと共有しているか）。全体は人数だけ。職種・グループ・1対1は名前＋院長
  const audience =
    key === "all"
      ? { all: true, count: acc.members.length, names: [] as string[] }
      : { all: false, count: acc.members.length, names: acc.members.map((id) => nameOf.get(id) ?? "？") };
  return NextResponse.json(
    { messages, canWrite: acc.canWrite, hasMore: (msgs.data ?? []).length === 100, audience },
    { headers: NO_STORE }
  );
}
