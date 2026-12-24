// 第37便: 🎁 ごあいさつ・贈り物名簿 — 院長と、「gifts」を任された人だけ
//   GET → { book }
//   PUT { book, base } → 保存。base（読んだときの updatedAt）が今と違えば 409（ほかの人が先に直した）
import { NextResponse } from "next/server";
import { requireAdminItem } from "@/lib/admin-delegation-server";
import { serverGetContentRow, serverPutContentRow } from "@/lib/content-store-server";
import { GIFT_BOOK_KEY, normalizeBook } from "@/lib/gifts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const NO_STORE = { "Cache-Control": "no-store" };

async function load() {
  const row = await serverGetContentRow(GIFT_BOOK_KEY).catch(() => null);
  return normalizeBook(row?.data ?? null);
}

export async function GET() {
  const auth = await requireAdminItem("gifts");
  if (auth.response) return auth.response;
  return NextResponse.json({ book: await load() }, { headers: NO_STORE });
}

export async function PUT(req: Request) {
  const auth = await requireAdminItem("gifts");
  if (auth.response) return auth.response;
  const body = (await req.json().catch(() => null)) as { book?: unknown; base?: unknown } | null;
  if (!body?.book) return NextResponse.json({ error: "中身がありません" }, { status: 400, headers: NO_STORE });
  const now = await load();
  if ((typeof body.base === "string" ? body.base : "") !== now.updatedAt) {
    return NextResponse.json({ error: "ほかの人が先に直しました。読み込み直してから、もう一度入れてください", book: now }, { status: 409, headers: NO_STORE });
  }
  const next = normalizeBook(body.book);
  next.updatedAt = new Date().toISOString();
  next.updatedBy = auth.user.email || auth.user.id;
  const ok = await serverPutContentRow(GIFT_BOOK_KEY, "admin", next, next.updatedBy);
  if (!ok) return NextResponse.json({ error: "保存できませんでした" }, { status: 500, headers: NO_STORE });
  return NextResponse.json({ book: next }, { headers: NO_STORE });
}
