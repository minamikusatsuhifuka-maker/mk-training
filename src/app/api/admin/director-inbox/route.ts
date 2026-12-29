// 第130便: 💬 院長への相談・確認（院長・河村＝管理者だけ）
// GET 一覧 / POST {action: add|reply|done|reopen|delete}
import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { serverGetContentRow, serverPutContentRow } from "@/lib/content-store-server";
import { displayNameOf } from "@/lib/staff-profiles-server";
import { formatPersonName } from "@/lib/staff-sheet";
import { DIRECTOR_INBOX_KEY, normalizeInbox, type InboxItem } from "@/lib/director-inbox";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const NO_STORE = { "Cache-Control": "no-store" };

async function load(): Promise<InboxItem[]> {
  const row = await serverGetContentRow(DIRECTOR_INBOX_KEY).catch(() => null);
  return normalizeInbox(row?.data);
}

export async function GET() {
  const g = await requireAdmin();
  if (g.response) return g.response;
  return NextResponse.json({ items: await load() }, { headers: NO_STORE });
}

export async function POST(req: Request) {
  const g = await requireAdmin();
  if (g.response) return g.response;
  const body = (await req.json().catch(() => null)) as { action?: string; id?: string; kind?: string; title?: string; detail?: string; due?: string; reply?: string } | null;
  const items = await load();
  const now = new Date().toISOString();
  const name = formatPersonName(displayNameOf(g.user));
  if (body?.action === "add") {
    const [one] = normalizeInbox({
      items: [{ id: `ib_${Date.now().toString(36)}`, kind: body.kind, title: body.title, detail: body.detail, due: body.due, byId: g.user.id, byName: name, status: "open", createdAt: now, updatedAt: now }],
    });
    if (!one) return NextResponse.json({ error: "件名を入れてください" }, { status: 400 });
    items.push(one);
  } else {
    const it = items.find((x) => x.id === body?.id);
    if (!it) return NextResponse.json({ error: "見つかりません" }, { status: 404 });
    if (body?.action === "reply") {
      const reply = (body.reply ?? "").trim().slice(0, 2000);
      if (!reply) return NextResponse.json({ error: "返事を入れてください" }, { status: 400 });
      Object.assign(it, { reply, replyBy: name, status: "answered" });
    } else if (body?.action === "done") it.status = "done";
    else if (body?.action === "reopen") it.status = "open";
    else if (body?.action === "delete") {
      if (it.byId !== g.user.id) return NextResponse.json({ error: "消せるのは出した人だけです" }, { status: 403 });
      items.splice(items.indexOf(it), 1);
    } else return NextResponse.json({ error: "操作が分かりません" }, { status: 400 });
    it.updatedAt = now;
  }
  if (!(await serverPutContentRow(DIRECTOR_INBOX_KEY, "admin", { items, updatedAt: now }, g.user.email || g.user.id))) {
    return NextResponse.json({ error: "保存できませんでした" }, { status: 500 });
  }
  return NextResponse.json({ items });
}
