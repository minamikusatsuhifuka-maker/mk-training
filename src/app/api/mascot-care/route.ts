// 第34便: みんなのホームの当番マスコットのお世話（全員共通）
//   GET            → { care, fedToday }      （fedToday = 自分が今日もうおやつをあげたか）
//   POST { action: "feed" | "pet" } → { care, result }
// 使える人: ログインしているスタッフ。保存はサーバーだけ（content_store mascot_care は ADMIN_ONLY_KEYS で画面から書けない）。
// おやつをあげた人は、その日だけの印（ユーザーIDと日付のハッシュ）で数える。名前・IDは残さない。
import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { requireLogin } from "@/lib/require-login";
import { serverGetContentRow, serverPutContentRow } from "@/lib/content-store-server";
import { jstTodayYmd } from "@/lib/library";
import { currentYm } from "@/lib/mascot-duty";
import { MASCOT_CARE_KEY, decayCare, mascotMoodOf, normalizeCare, type MascotCare } from "@/lib/mascot-care";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };

function markOf(userId: string, day: string, kind = "mascot"): string {
  return createHash("sha256").update(`${userId}:${day}:${kind}`).digest("hex").slice(0, 16);
}

async function load(now: Date): Promise<MascotCare> {
  const row = await serverGetContentRow(MASCOT_CARE_KEY);
  const care = decayCare(normalizeCare(row?.data ?? null, currentYm(now), now), now);
  const today = jstTodayYmd();
  return care.feedDay === today ? care : { ...care, feedDay: today, feeders: [], petters: [] };
}

export async function GET() {
  const gate = await requireLogin();
  if (gate.response) return gate.response;
  const now = new Date();
  const care = await load(now);
  const fedToday = care.feeders.includes(markOf(gate.user.id, care.feedDay));
  return NextResponse.json({ care: { ...care, feeders: [], petters: [], feedersToday: care.feeders.length, pettersToday: care.petters.length }, fedToday }, { headers: NO_STORE });
}

export async function POST(req: Request) {
  const gate = await requireLogin();
  if (gate.response) return gate.response;
  let action = "";
  try {
    const b = (await req.json()) as { action?: unknown };
    action = typeof b.action === "string" ? b.action : "";
  } catch {
    /* ignore */
  }
  if (action !== "feed" && action !== "pet") {
    return NextResponse.json({ error: "不正なリクエストです" }, { status: 400, headers: NO_STORE });
  }
  const now = new Date();
  let care = await load(now);
  const mark = markOf(gate.user.id, care.feedDay);
  let result: "fed" | "already" | "petted" | "sleeping" = "petted";
  if (mascotMoodOf(care, now) === "sleep") {
    result = "sleeping";
  } else if (action === "feed") {
    if (care.feeders.includes(mark)) {
      result = "already";
      care = { ...care, mood: Math.min(100, care.mood + 2) };
    } else {
      result = "fed";
      care = {
        ...care,
        fullness: Math.min(100, care.fullness + 25),
        mood: Math.min(100, care.mood + 10),
        feeders: [...care.feeders, mark],
        feedTotal: care.feedTotal + 1,
        lastCareAt: now.toISOString(),
      };
    }
  } else {
    // 第35便: 庭が育つのは1人1日1回まで（きげんは何回でも上がる）
    const pm = markOf(gate.user.id, care.feedDay, "pet");
    const first = !care.petters.includes(pm);
    care = {
      ...care,
      mood: Math.min(100, care.mood + 6),
      petTotal: care.petTotal + (first ? 1 : 0),
      petters: first ? [...care.petters, pm] : care.petters,
      lastCareAt: now.toISOString(),
    };
  }
  if (result !== "sleeping") {
    await serverPutContentRow(MASCOT_CARE_KEY, "portal", care, "mascot-care");
  }
  return NextResponse.json(
    { care: { ...care, feeders: [], petters: [], feedersToday: care.feeders.length, pettersToday: care.petters.length }, fedToday: care.feeders.includes(mark), result },
    { headers: NO_STORE }
  );
}
