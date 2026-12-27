// 第89便: A.I.R.通信を読む（ログイン必須）。いちばん新しい配信か、?date=YYYY-MM-DD の日
import { NextResponse } from "next/server";
import { requireLogin } from "@/lib/require-login";
import { loadDigest, loadLatestDigest } from "@/lib/air-news-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const g = await requireLogin();
  if (g.response) return g.response;
  const date = new URL(req.url).searchParams.get("date");
  const digest = date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? await loadDigest(date) : await loadLatestDigest();
  return NextResponse.json({ digest }, { headers: { "Cache-Control": "no-store" } });
}
