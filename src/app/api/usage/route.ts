// 第19便: 画面が開かれた回数（個人は特定しない）
//   POST { path }  → ログインした人なら1回足す（誰が開いたかは保存しない）
//   GET  ?month=YYYY-MM → 管理者だけ。{ counts }

import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/staff-profiles-server";
import { isAdminUser } from "@/lib/admin-role";
import { serverGetContentRow, serverPutContentRow } from "@/lib/content-store-server";
import { normalizeUsagePath, usageKey } from "@/lib/usage-stats";
import { jstTodayYmd } from "@/lib/library";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const thisMonth = () => jstTodayYmd().slice(0, 7);

async function readCounts(ym: string): Promise<Record<string, number>> {
  const row = await serverGetContentRow(usageKey(ym));
  const c = (row?.data as { counts?: Record<string, unknown> } | null)?.counts ?? {};
  return Object.fromEntries(Object.entries(c).filter(([, v]) => typeof v === "number")) as Record<string, number>;
}

export async function POST(req: Request) {
  const { user } = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  let body: { path?: unknown };
  try {
    body = (await req.json()) as { path?: unknown };
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  const path = normalizeUsagePath(typeof body.path === "string" ? body.path : "");
  if (!path) return NextResponse.json({ ok: true });
  const ym = thisMonth();
  const counts = await readCounts(ym);
  if (!(path in counts) && Object.keys(counts).length >= 500) return NextResponse.json({ ok: true });
  counts[path] = (counts[path] ?? 0) + 1;
  await serverPutContentRow(usageKey(ym), "usage", { counts, updatedAt: new Date().toISOString() });
  return NextResponse.json({ ok: true });
}

export async function GET(req: Request) {
  const { user } = await getSessionUser();
  if (!user || !isAdminUser(user)) return NextResponse.json({ error: "Not Found" }, { status: 404 });
  const m = new URL(req.url).searchParams.get("month") ?? "";
  const ym = /^\d{4}-\d{2}$/.test(m) ? m : thisMonth();
  return NextResponse.json({ month: ym, counts: await readCounts(ym) });
}
