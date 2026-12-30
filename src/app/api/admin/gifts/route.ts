// 第37便: 🎁 ごあいさつ・贈り物名簿 — 院長と、「gifts」を任された人だけ
//   GET → { book }
//   PUT { book, base } → 保存。base（読んだときの updatedAt）が今と違えば 409（ほかの人が先に直した）
import { NextResponse } from "next/server";
import { requireAdminItem } from "@/lib/admin-delegation-server";
import { serverPutContentRow } from "@/lib/content-store-server";
import { loadGiftBook } from "@/lib/gifts-server";
import { GIFT_BOOK_KEY, kyushinVendorsFromOld, normalizeBook } from "@/lib/gifts";
import { formatPersonName } from "@/lib/staff-sheet";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const NO_STORE = { "Cache-Control": "no-store" };

async function load() {
  return loadGiftBook();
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

// 第171便: POST { action: "importKyushin", mode: "preview"|"apply", data } — 旧院内アプリ（休診日の段取り）の関係先・担当者・設備を取り込む
export async function POST(req: Request) {
  const auth = await requireAdminItem("gifts");
  if (auth.response) return auth.response;
  const body = (await req.json().catch(() => null)) as { action?: unknown; mode?: unknown; data?: unknown } | null;
  if (body?.action !== "importKyushin") return NextResponse.json({ error: "中身が正しくありません" }, { status: 400, headers: NO_STORE });
  const d = (body.data ?? {}) as Record<string, unknown>;
  const all = (d.all_data && typeof d.all_data === "object" ? d.all_data : d) as Record<string, unknown>;
  if (!Array.isArray(all.kyu_vendors)) return NextResponse.json({ error: "院内アプリ_全データ_….json を選んでください" }, { status: 400, headers: NO_STORE });
  const names = new Map((Array.isArray(all.staff) ? (all.staff as { id: string; name: string }[]) : []).map((s) => [String(s.id), formatPersonName(String(s.name ?? ""))]));
  const book = await load();
  const r = kyushinVendorsFromOld(all, (id) => names.get(id) ?? "", book);
  if (body.mode !== "apply") {
    // 見比べ：取り込んだらこうなる、の数（保存しない）
    return NextResponse.json({ verify: r.verify, added: r.added }, { headers: NO_STORE });
  }
  r.book.updatedAt = new Date().toISOString();
  r.book.updatedBy = auth.user.email || auth.user.id;
  const ok = await serverPutContentRow(GIFT_BOOK_KEY, "admin", normalizeBook(r.book), r.book.updatedBy);
  if (!ok) return NextResponse.json({ error: "保存できませんでした" }, { status: 500, headers: NO_STORE });
  return NextResponse.json({ verify: r.verify, added: r.added, book: r.book }, { headers: NO_STORE });
}
