// 第35便: ホームの「今日の予定」に出す予定の言葉 — 院長だけ
//   GET → { words, isDefault }
//   PUT { words: string[] | string } → 保存（空にすると既定に戻る）
import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { serverGetContentRow, serverPutContentRow } from "@/lib/content-store-server";
import { DEFAULT_HOME_CALENDAR_WORDS, HOME_CALENDAR_WORDS_KEY, normalizeWords } from "@/lib/home-calendar-words";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const NO_STORE = { "Cache-Control": "no-store" };

async function current(): Promise<{ words: string[]; isDefault: boolean }> {
  const row = await serverGetContentRow(HOME_CALENDAR_WORDS_KEY).catch(() => null);
  const words = normalizeWords((row?.data as { words?: unknown } | null)?.words);
  return words.length ? { words, isDefault: false } : { words: DEFAULT_HOME_CALENDAR_WORDS, isDefault: true };
}

export async function GET() {
  const auth = await requireAdmin();
  if (auth.response) return auth.response;
  return NextResponse.json(await current(), { headers: NO_STORE });
}

export async function PUT(req: Request) {
  const auth = await requireAdmin();
  if (auth.response) return auth.response;
  const body = (await req.json().catch(() => null)) as { words?: unknown } | null;
  const words = normalizeWords(body?.words);
  const ok = await serverPutContentRow(HOME_CALENDAR_WORDS_KEY, "portal", { words }, auth.user.email || auth.user.id);
  if (!ok) return NextResponse.json({ error: "保存できませんでした" }, { status: 500, headers: NO_STORE });
  return NextResponse.json(await current(), { headers: NO_STORE });
}
