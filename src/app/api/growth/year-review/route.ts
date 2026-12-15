// 第22便⑥: 今年のふりかえりと来年に向けて
//
//   GET   ?user=&year=           → { review: YearReview | null, year, canEdit, canComment }
//   PUT   { year, answers, score } → 本人だけが書く（自分の分）
//   PATCH { user, year, comment }  → 院長・担当の幹部がひとことを書く（本人の分には書けない）
//
// 見られる人は可能性ノートの決まりどおり（authorizeGrowth）：
//   院長＝全員／担当の幹部＝担当のスタッフ／本人＝自分の分（selfAllowed）。非許可・未ログインは 404、範囲外は 403。
// 評価・等級・AIには流さない（ここ以外で record_type "year_review" を読まない）。

import { NextResponse } from "next/server";
import { authorizeGrowth, canViewStaff, GROWTH_TABLE, isMissingTable, GrowthTableMissingError } from "@/lib/staff-growth-server";
import { badRequest, growthErrorResponse, hidden, readJson } from "@/lib/staff-growth-route";
import { jstTodayYmd } from "@/lib/library";
import {
  YEAR_REVIEW_TYPE,
  normalizeAnswers,
  normalizeScore,
  normalizeYearReview,
  reviewYearOf,
  yearReviewId,
  type YearReview,
} from "@/lib/year-review";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };
const forbidden = () => NextResponse.json({ error: "Forbidden" }, { status: 403, headers: NO_STORE });

type Auth = Extract<Awaited<ReturnType<typeof authorizeGrowth>>, { ok: true }>;

function parseYear(v: unknown): number {
  const n = typeof v === "number" ? v : typeof v === "string" && v ? Number(v) : NaN;
  return Number.isInteger(n) && n >= 2020 && n <= 2100 ? n : reviewYearOf(jstTodayYmd());
}

async function load(auth: Auth, userId: string, year: number): Promise<YearReview | null> {
  const id = yearReviewId(userId, year);
  const { data, error } = await auth.admin
    .from(GROWTH_TABLE)
    .select("id, data")
    .eq("id", id)
    .eq("record_type", YEAR_REVIEW_TYPE)
    .maybeSingle();
  if (error) {
    if (isMissingTable(error.message)) throw new GrowthTableMissingError();
    throw new Error(error.message);
  }
  const r = data ? normalizeYearReview(String(data.id), data.data) : null;
  // 念のため、行の持ち主が合っているかも確かめる
  return r && r.userId === userId ? r : null;
}

async function save(auth: Auth, r: YearReview): Promise<void> {
  const { id, ...data } = r;
  const { error } = await auth.admin.from(GROWTH_TABLE).upsert({
    id,
    record_type: YEAR_REVIEW_TYPE,
    data,
    updated_by: auth.userEmail || auth.userId,
    updated_at: new Date().toISOString(),
  });
  if (error) {
    if (isMissingTable(error.message)) throw new GrowthTableMissingError();
    throw new Error(error.message);
  }
}

function empty(userId: string, year: number): YearReview {
  return {
    id: yearReviewId(userId, year),
    userId,
    year,
    answers: {},
    score: null,
    comment: "",
    commentBy: "",
    commentAt: "",
    updatedAt: "",
  };
}

export async function GET(req: Request) {
  const auth = await authorizeGrowth();
  if (!auth.ok) return hidden();
  const sp = new URL(req.url).searchParams;
  const user = sp.get("user") || auth.userId;
  const self = user === auth.userId;
  if (self ? !auth.selfAllowed : !canViewStaff(auth, user)) return forbidden();
  const year = parseYear(sp.get("year"));
  try {
    const review = await load(auth, user, year);
    return NextResponse.json(
      { review, year, canEdit: self && auth.selfAllowed, canComment: !self && canViewStaff(auth, user) },
      { headers: NO_STORE }
    );
  } catch (e) {
    return growthErrorResponse(e);
  }
}

export async function PUT(req: Request) {
  const auth = await authorizeGrowth();
  if (!auth.ok || !auth.selfAllowed) return hidden();
  const body = await readJson(req);
  if (!body) return badRequest("不正なリクエストです");
  const year = parseYear(body.year);
  try {
    const cur = (await load(auth, auth.userId, year)) ?? empty(auth.userId, year);
    const next: YearReview = {
      ...cur,
      answers: normalizeAnswers(body.answers, year),
      score: normalizeScore(body.score),
      updatedAt: new Date().toISOString(),
    };
    await save(auth, next);
    return NextResponse.json({ review: next }, { headers: NO_STORE });
  } catch (e) {
    return growthErrorResponse(e);
  }
}

export async function PATCH(req: Request) {
  const auth = await authorizeGrowth();
  if (!auth.ok) return hidden();
  const body = await readJson(req);
  if (!body) return badRequest("不正なリクエストです");
  const user = typeof body.user === "string" ? body.user : "";
  if (!user || user === auth.userId || !canViewStaff(auth, user)) return forbidden();
  const year = parseYear(body.year);
  const comment = typeof body.comment === "string" ? body.comment.trim().slice(0, 1500) : "";
  try {
    const cur = (await load(auth, user, year)) ?? empty(user, year);
    const next: YearReview = {
      ...cur,
      comment,
      commentBy: comment ? auth.userName || "院長・担当" : "",
      commentAt: comment ? new Date().toISOString() : "",
    };
    await save(auth, next);
    return NextResponse.json({ review: next }, { headers: NO_STORE });
  } catch (e) {
    return growthErrorResponse(e);
  }
}
