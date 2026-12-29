// 第151便: 🤖 AI院長の入口 — 聞いたことを、どの係が答えるかAIで振り分ける
// 名前・電話番号などは伏せてから送る（lib/ai-sort-server）。使えないときは ai:false を返し、画面はいつもの言葉の判定を使う
import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/staff-profiles-server";
import { aiRouteOf } from "@/lib/ai-sort-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const { user } = await getSessionUser();
  if (!user) return NextResponse.json({ error: "ログインが必要です" }, { status: 401 });
  const b = (await req.json().catch(() => null)) as { q?: unknown } | null;
  const q = typeof b?.q === "string" ? b.q.slice(0, 600) : "";
  const r = q ? await aiRouteOf(q, user).catch(() => null) : null;
  return NextResponse.json(r ? { ai: true, ...r } : { ai: false }, { headers: { "Cache-Control": "no-store" } });
}
