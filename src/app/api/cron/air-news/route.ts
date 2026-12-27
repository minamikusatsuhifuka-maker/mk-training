// 第89便: 📰 A.I.R.通信を毎朝8時（日本時間）に作る（Vercel Cron・23:00 UTC）
// 【認証】CRON_SECRET 必須（ほかの定期実行と同じ・未設定なら動かない）
// 【費用】管理画面の「✨ AIの管理」で A.I.R.通信を「開始」していて、上限・予算の内のときだけ作る（AIは1日1回）
import { NextResponse } from "next/server";
import { aiFeatureBlocked } from "@/lib/ai-meter-server";
import { buildDigest } from "@/lib/air-news-server";

export const runtime = "nodejs";
export const maxDuration = 120;
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const blocked = await aiFeatureBlocked("air-news", null);
  if (blocked) return NextResponse.json({ ok: true, skipped: blocked });
  const d = await buildDigest();
  return NextResponse.json({ ok: true, items: d.items.length, candidates: d.candidates, errors: d.errors });
}
