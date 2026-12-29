// 第133便: 💡 改善提案のAPI（判定はすべてここ）
// GET: 見られる提案だけ（本人の分・共有された分・管理者は全部）。ほかの人の非共有の提案は返さない
// POST action:
//   add（ログインしたスタッフ）／edit（本人・受付のうち）／withdraw（本人・受付のうち）
//   like（共有された提案に「いいね」）
//   manage（管理者だけ：対応状況・担当・優先度・期限・返事・共有）→ 本人にホームの通知
import { NextResponse } from "next/server";
import { getSessionUser, displayNameOf } from "@/lib/staff-profiles-server";
import { isAdminUser } from "@/lib/admin-role";
import { createSupabaseAdminClient } from "@/lib/supabase-admin";
import { serverGetContentRow, serverPutContentRow } from "@/lib/content-store-server";
import { formatPersonName } from "@/lib/staff-sheet";
import { IDEAS_KEY, normalizeIdeas, statusLabel, type Idea } from "@/lib/ideas";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const NO_STORE = { "Cache-Control": "no-store" };

async function load(): Promise<Idea[]> {
  const row = await serverGetContentRow(IDEAS_KEY).catch(() => null);
  return normalizeIdeas(row?.data);
}

/** 本人以外に出すときは、いいねした人の一覧を数だけにする */
function view(i: Idea, me: string, admin: boolean) {
  return { ...i, likes: [], likeCount: i.likes.length, liked: i.likes.includes(me), mine: i.authorId === me, ...(admin || i.authorId === me ? {} : { authorId: "" }) };
}

export async function GET() {
  const { user } = await getSessionUser();
  if (!user) return NextResponse.json({ error: "ログインが必要です" }, { status: 401, headers: NO_STORE });
  const admin = isAdminUser(user);
  const items = (await load()).filter((i) => admin || i.authorId === user.id || i.shared);
  return NextResponse.json({ items: items.reverse().map((i) => view(i, user.id, admin)), isAdmin: admin }, { headers: NO_STORE });
}

type Body = { action?: string; id?: string; title?: string; body?: string; screen?: string; screenLabel?: string; status?: string; assignee?: string; priority?: string; due?: string; reply?: string; shared?: boolean };

export async function POST(req: Request) {
  const { user } = await getSessionUser();
  if (!user) return NextResponse.json({ error: "ログインが必要です" }, { status: 401 });
  const admin = isAdminUser(user);
  const b = (await req.json().catch(() => null)) as Body | null;
  const items = await load();
  const now = new Date().toISOString();
  const name = formatPersonName(displayNameOf(user));
  let notify: { to: string; text: string } | null = null;

  if (b?.action === "add") {
    const [one] = normalizeIdeas({
      items: [{ id: `id_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`, title: b.title, body: b.body, screen: b.screen, screenLabel: b.screenLabel, authorId: user.id, authorName: name, status: "new", createdAt: now, updatedAt: now }],
    });
    if (!one) return NextResponse.json({ error: "提案の内容を入れてください" }, { status: 400 });
    if (!one.title) one.title = one.body.slice(0, 40);
    items.push(one);
  } else {
    const it = items.find((x) => x.id === b?.id);
    if (!it || !(admin || it.authorId === user.id || it.shared)) return NextResponse.json({ error: "見つかりません" }, { status: 404 });
    if (b?.action === "edit" || b?.action === "withdraw") {
      if (it.authorId !== user.id || it.status !== "new") return NextResponse.json({ error: "直せるのは、出した人が「受付」のうちだけです" }, { status: 403 });
      if (b.action === "withdraw") items.splice(items.indexOf(it), 1);
      else {
        const [n] = normalizeIdeas({ items: [{ ...it, title: b.title, body: b.body }] });
        if (!n) return NextResponse.json({ error: "提案の内容を入れてください" }, { status: 400 });
        Object.assign(it, { title: n.title || n.body.slice(0, 40), body: n.body, updatedAt: now });
      }
    } else if (b?.action === "like") {
      if (!it.shared) return NextResponse.json({ error: "共有された提案だけです" }, { status: 403 });
      it.likes = it.likes.includes(user.id) ? it.likes.filter((x) => x !== user.id) : [...it.likes, user.id];
    } else if (b?.action === "manage") {
      if (!admin) return NextResponse.json({ error: "院長・河村だけができます" }, { status: 403 });
      const before = { status: it.status, reply: it.reply, shared: it.shared };
      const [n] = normalizeIdeas({ items: [{ ...it, status: b.status, assignee: b.assignee, priority: b.priority, due: b.due, reply: b.reply, shared: b.shared }] });
      if (!n) return NextResponse.json({ error: "内容を確かめてください" }, { status: 400 });
      Object.assign(it, { status: n.status, assignee: formatPersonName(n.assignee), priority: n.priority, due: n.due, reply: n.reply, shared: n.shared, updatedAt: now });
      if (n.reply !== before.reply) it.replyBy = name;
      const changes: string[] = [];
      if (n.status !== before.status) changes.push(`対応状況が「${statusLabel(n.status)}」になりました`);
      if (n.reply && n.reply !== before.reply) changes.push("返事が届きました");
      if (n.shared && !before.shared) changes.push("みんなに共有されました");
      if (changes.length && it.authorId !== user.id) {
        const thanks = n.status === "done" ? "ありがとうございました。あなたの提案でクリニックがよくなりました。" : "";
        notify = { to: it.authorId, text: `💡 改善提案「${it.title}」：${changes.join("・")}。${thanks}` };
      }
    } else {
      return NextResponse.json({ error: "操作が分かりません" }, { status: 400 });
    }
  }
  if (!(await serverPutContentRow(IDEAS_KEY, "admin", { items, updatedAt: now }, user.email || user.id))) {
    return NextResponse.json({ error: "保存できませんでした" }, { status: 500 });
  }
  if (notify) {
    try {
      await createSupabaseAdminClient().from("portal_messages").insert({ thread_key: `notify:${notify.to}`, author_id: user.id, kind: "text", body: notify.text });
    } catch {
      /* 知らせが送れなくても保存は済んでいる */
    }
  }
  return NextResponse.json({ ok: true });
}
