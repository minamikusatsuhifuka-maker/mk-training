// 第88便: AIアシスタントの答えが役に立ったか・どれくらい時間が減ったか（分）を数える（だれの答えかは記録しない）
import { NextResponse } from "next/server";
import { requireLogin } from "@/lib/require-login";
import { recordAiFeedback } from "@/lib/ai-meter-server";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const g = await requireLogin();
  if (g.response) return g.response;
  const body = (await req.json().catch(() => null)) as { minutes?: unknown } | null;
  const minutes = typeof body?.minutes === "number" && [0, 5, 15, 30, 60].includes(body.minutes) ? body.minutes : 0;
  await recordAiFeedback("assistant", minutes).catch(() => {});
  return NextResponse.json({ ok: true });
}
