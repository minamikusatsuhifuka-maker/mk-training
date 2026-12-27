// 第87便→第88便: AIの管理（院長・事務長＝管理者のみ）
//   GET → { settings(ひな形), budget(予算・機能ごとの開始/停止・対象者・上限・料金の単価), meter(今月・先月), provider, model }
//   PUT { settings?, budget? }
import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { serverGetContentRow, serverPutContentRow } from "@/lib/content-store-server";
import { AI_ASSISTANT_KEY, normalizeSettings } from "@/lib/ai-assistant";
import { AI_BUDGET_KEY, normalizeBudget } from "@/lib/ai-budget";
import { getCurrentAiModel } from "@/lib/ai-provider";
import { loadBudget, loadMeter, thisYm } from "@/lib/ai-meter-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function prevYm() {
  const [y, m] = thisYm().split("-").map(Number);
  return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, "0")}`;
}

export async function GET() {
  const g = await requireAdmin();
  if (g.response) return g.response;
  const [settings, budget, now, prev, cur] = await Promise.all([
    serverGetContentRow(AI_ASSISTANT_KEY).then((r) => normalizeSettings(r?.data)),
    loadBudget(),
    loadMeter(thisYm()),
    loadMeter(prevYm()),
    getCurrentAiModel().catch(() => ({ provider: "gemini" as const, model: "" })),
  ]);
  return NextResponse.json(
    { settings, budget, meter: [{ month: thisYm(), ...now }, { month: prevYm(), ...prev }], provider: cur.provider, model: cur.model },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function PUT(req: Request) {
  const g = await requireAdmin();
  if (g.response) return g.response;
  const body = (await req.json().catch(() => null)) as { settings?: unknown; budget?: unknown } | null;
  const by = g.user.email || g.user.id;
  const at = new Date().toISOString();
  if (body?.settings) {
    const s = normalizeSettings(body.settings);
    if (!(await serverPutContentRow(AI_ASSISTANT_KEY, "admin", { ...s, updatedAt: at, updatedBy: by }, by))) return NextResponse.json({ error: "保存できませんでした" }, { status: 500 });
  }
  if (body?.budget) {
    const b = normalizeBudget(body.budget);
    if (!(await serverPutContentRow(AI_BUDGET_KEY, "admin", { ...b, updatedAt: at, updatedBy: by }, by))) return NextResponse.json({ error: "保存できませんでした" }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
