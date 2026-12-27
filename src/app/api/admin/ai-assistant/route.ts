// 第87便: AIの管理（院長・事務長＝管理者のみ）
//   GET → { settings, usage(今月・先月の利用回数とエラー), provider }
//   PUT { settings } → 使う／使わない・文章のひな形
import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { serverGetContentRow, serverPutContentRow } from "@/lib/content-store-server";
import { AI_ASSISTANT_KEY, normalizeSettings } from "@/lib/ai-assistant";
import { getAiProvider } from "@/lib/ai-provider";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function ym(offset: number) {
  const now = new Date();
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + offset, 15));
  return d.toISOString().slice(0, 7);
}

export async function GET() {
  const g = await requireAdmin();
  if (g.response) return g.response;
  const settings = normalizeSettings((await serverGetContentRow(AI_ASSISTANT_KEY))?.data);
  const usage = await Promise.all(
    [0, -1].map(async (o) => {
      const m = ym(o);
      const d = ((await serverGetContentRow(`ai_assistant_usage_${m}`))?.data ?? {}) as { calls?: number; errors?: number };
      return { month: m, calls: d.calls ?? 0, errors: d.errors ?? 0 };
    })
  );
  const provider = await getAiProvider().catch(() => "gemini");
  return NextResponse.json({ settings, usage, provider }, { headers: { "Cache-Control": "no-store" } });
}

export async function PUT(req: Request) {
  const g = await requireAdmin();
  if (g.response) return g.response;
  const body = (await req.json().catch(() => null)) as { settings?: unknown } | null;
  const settings = normalizeSettings(body?.settings);
  settings.updatedAt = new Date().toISOString();
  settings.updatedBy = g.user.email || g.user.id;
  const ok = await serverPutContentRow(AI_ASSISTANT_KEY, "admin", settings, settings.updatedBy);
  if (!ok) return NextResponse.json({ error: "保存できませんでした" }, { status: 500 });
  return NextResponse.json({ settings });
}
