// 第38便: 🎁 ごあいさつ・贈り物名簿（スタッフの画面）
//   GET → { book, canManage }  ログインしているスタッフ全員が見られる（2026-12-24 院長の決定）
//   POST { recordId, field: "sent"|"received", value } → その1行のチェックだけ変える（スタッフ全員）
// 名簿そのもの（宛先・住所）を直す・行をつくるのは、院長と任された人だけ（/api/admin/gifts）。
import { NextResponse } from "next/server";
import { requireLogin } from "@/lib/require-login";
import { isAdminUser } from "@/lib/admin-role";
import { isActiveAccountId, loadDelegatedItems } from "@/lib/admin-delegation-server";
import { serverGetContentRow, serverPutContentRow } from "@/lib/content-store-server";
import { GIFT_BOOK_KEY, normalizeBook } from "@/lib/gifts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const NO_STORE = { "Cache-Control": "no-store" };

async function gate() {
  const g = await requireLogin();
  if (g.response) return { response: g.response, user: null, canManage: false };
  if (!(await isActiveAccountId(g.user.id))) {
    return { response: NextResponse.json({ error: "Not Found" }, { status: 404, headers: NO_STORE }), user: null, canManage: false };
  }
  const canManage = isAdminUser(g.user) || (await loadDelegatedItems(g.user.id).catch(() => [] as string[])).includes("gifts");
  return { response: null, user: g.user, canManage };
}

async function load() {
  const row = await serverGetContentRow(GIFT_BOOK_KEY).catch(() => null);
  return normalizeBook(row?.data ?? null);
}

export async function GET() {
  const g = await gate();
  if (g.response) return g.response;
  return NextResponse.json({ book: await load(), canManage: g.canManage }, { headers: NO_STORE });
}

export async function POST(req: Request) {
  const g = await gate();
  if (g.response || !g.user) return g.response!;
  const body = (await req.json().catch(() => null)) as { recordId?: unknown; field?: unknown; value?: unknown } | null;
  const field = body?.field === "sent" || body?.field === "received" ? body.field : null;
  if (!field || typeof body?.recordId !== "string" || typeof body.value !== "boolean") {
    return NextResponse.json({ error: "中身が正しくありません" }, { status: 400, headers: NO_STORE });
  }
  const book = await load();
  const rec = book.records.find((r) => r.id === body.recordId);
  if (!rec) return NextResponse.json({ error: "その行が見つかりません。読み込み直してください", book }, { status: 409, headers: NO_STORE });
  rec[field] = body.value;
  book.updatedAt = new Date().toISOString();
  book.updatedBy = g.user.email || g.user.id;
  const ok = await serverPutContentRow(GIFT_BOOK_KEY, "admin", book, book.updatedBy);
  if (!ok) return NextResponse.json({ error: "保存できませんでした" }, { status: 500, headers: NO_STORE });
  return NextResponse.json({ book, canManage: g.canManage }, { headers: NO_STORE });
}
