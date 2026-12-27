// 第89便: A.I.R.通信の管理（院長・事務長＝管理者）
//   GET → { settings, latest }
//   PUT { settings } → 情報源・件数
//   POST { action: "run" } → 今すぐ作る（AIの費用がかかる・開始していて上限内のときだけ）
//   POST { action: "review", date, id } → 医療情報を「院長・医師が確認済み」にする
import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { serverPutContentRow } from "@/lib/content-store-server";
import { AIR_SETTINGS_KEY, airDigestKey, normalizeAirSettings } from "@/lib/air-news";
import { buildDigest, loadAirSettings, loadDigest, loadLatestDigest } from "@/lib/air-news-server";
import { aiFeatureBlocked } from "@/lib/ai-meter-server";

export const runtime = "nodejs";
export const maxDuration = 120;
export const dynamic = "force-dynamic";

export async function GET() {
  const g = await requireAdmin();
  if (g.response) return g.response;
  const [settings, latest, blocked] = await Promise.all([loadAirSettings(), loadLatestDigest(), aiFeatureBlocked("air-news", g.user)]);
  return NextResponse.json({ settings, latest, blocked }, { headers: { "Cache-Control": "no-store" } });
}

export async function PUT(req: Request) {
  const g = await requireAdmin();
  if (g.response) return g.response;
  const body = (await req.json().catch(() => null)) as { settings?: unknown } | null;
  const s = normalizeAirSettings(body?.settings);
  const by = g.user.email || g.user.id;
  if (!(await serverPutContentRow(AIR_SETTINGS_KEY, "admin", { ...s, updatedAt: new Date().toISOString(), updatedBy: by }, by))) return NextResponse.json({ error: "保存できませんでした" }, { status: 500 });
  return NextResponse.json({ settings: s });
}

export async function POST(req: Request) {
  const g = await requireAdmin();
  if (g.response) return g.response;
  const body = (await req.json().catch(() => null)) as { action?: string; date?: string; id?: string } | null;
  if (body?.action === "run") {
    const blocked = await aiFeatureBlocked("air-news", g.user);
    if (blocked) return NextResponse.json({ error: blocked }, { status: 403 });
    return NextResponse.json({ latest: await buildDigest() });
  }
  if (body?.action === "review" && body.date && body.id) {
    const d = await loadDigest(body.date);
    const it = d?.items.find((x) => x.id === body.id);
    if (!d || !it) return NextResponse.json({ error: "見つかりません" }, { status: 404 });
    it.reviewedBy = g.user.email || g.user.id;
    it.reviewedAt = new Date().toISOString();
    await serverPutContentRow(airDigestKey(body.date), "admin", d);
    return NextResponse.json({ latest: d });
  }
  return NextResponse.json({ error: "中身が正しくありません" }, { status: 400 });
}
