// 第22便⑥: 今年のふりかえりと来年に向けて（年末の1on1の前に本人が書く）
//
// 保存先: clinic_staff_growth の record_type "year_review"（id = yr_<userId>_<year>）
// 見られる人: 本人（書く）／院長・担当の幹部（読む・ひとことを書く）。可能性ノートの決まりと同じ（authorizeGrowth）。
// 評価には使わない（事前アンケートと同じ約束）。

export type YearReviewQuestion = {
  id: string;
  part: 1 | 2;
  text: string;
  hint: string;
  example: string;
  /** 10点満点の点数欄を付ける */
  score?: true;
};

export const YEAR_REVIEW_INTRO =
  "評価には使いません。1年をふりかえり、来年の自分を思い描くための時間です。書いた内容は、本人・院長・担当の方だけが見られます。";

export function yearReviewQuestions(year: number): YearReviewQuestion[] {
  return [
    {
      id: "r1",
      part: 1,
      text: `${year}年、いちばんうれしかったこと・できるようになったこと`,
      hint: "小さなことで大丈夫です。できたことを先に書きましょう。",
      example: "例：新しい機械の説明を、一人で患者さんにできるようになった",
    },
    {
      id: "r2",
      part: 1,
      text: "ありがとうを伝えたい人と、その出来事",
      hint: "院内の人でも、家族や友人でも。",
      example: "例：忙しい日に〇〇さんが受付を手伝ってくれて助かった",
    },
    {
      id: "r3",
      part: 1,
      text: "うまくいかなかったことと、そこから学んだこと",
      hint: "責めるためではなく、次に活かすために。",
      example: "例：予約の確認を忘れたことがあった → 前日に一覧で確かめるようにした",
    },
    {
      id: "r4",
      part: 1,
      text: `${year}年の自分に点数をつけると？（10点満点）`,
      hint: "点数の理由と、あと1点上げるには何があればよかったか。",
      example: "例：7点。新しいことに挑戦できた。あと1点は、早めに相談できればよかった",
      score: true,
    },
    {
      id: "n1",
      part: 2,
      text: `1年後（${year + 1}年12月）、どんな自分になっていたい？`,
      hint: "仕事・暮らし・人とのつながり。周りからどんな言葉をかけられていたいかも想像してみましょう。",
      example: "例：新人さんに安心して頼られる先輩になっている。「〇〇さんに聞けば大丈夫」と言われたい",
    },
    {
      id: "n2",
      part: 2,
      text: `そのための${year + 1}年の目標（何を・いつまでに）`,
      hint: "「何を・いつまでに」を入れると、1on1でふりかえりやすくなります。",
      example: "例：6月までに〇〇の資格を取る／3月までに受付の手順書を1つ作る",
    },
    {
      id: "n3",
      part: 2,
      text: "最初の1か月でやる、小さな一歩",
      hint: "明日からでもできる大きさに。",
      example: "例：毎週金曜に15分、資格の問題集を解く",
    },
    {
      id: "n4",
      part: 2,
      text: "院長・先輩に手伝ってほしいこと",
      hint: "遠慮せずに。1on1で一緒に考えます。",
      example: "例：〇〇の研修に参加したい／月1回、練習を見てほしい",
    },
  ];
}

export const YEAR_REVIEW_PARTS: Record<1 | 2, (year: number) => string> = {
  1: (y) => `${y}年をふりかえる`,
  2: (y) => `${y + 1}年に向けて`,
};

export type YearReview = {
  id: string;
  userId: string;
  year: number;
  answers: Record<string, string>;
  score: number | null;
  /** 院長・担当の方からのひとこと（本人も読める） */
  comment: string;
  commentBy: string;
  commentAt: string;
  updatedAt: string;
};

export const YEAR_REVIEW_TYPE = "year_review";

export function yearReviewId(userId: string, year: number): string {
  return `yr_${userId}_${year}`;
}

/** いまふりかえる年（1〜3月は前の年、それ以外はその年） */
export function reviewYearOf(ymd: string): number {
  const y = Number(ymd.slice(0, 4));
  const m = Number(ymd.slice(5, 7));
  return m <= 3 ? y - 1 : y;
}

/** ホームなどで「書きましょう」と知らせる時期（12月〜1月） */
export function isYearReviewSeason(ymd: string): boolean {
  const m = Number(ymd.slice(5, 7));
  return m === 12 || m === 1;
}

const MAX = 1500;

export function normalizeAnswers(raw: unknown, year: number): Record<string, string> {
  const ids = new Set(yearReviewQuestions(year).map((q) => q.id));
  const out: Record<string, string> = {};
  if (raw && typeof raw === "object") {
    for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
      if (ids.has(k) && typeof v === "string" && v.trim()) out[k] = v.trim().slice(0, MAX);
    }
  }
  return out;
}

export function normalizeScore(v: unknown): number | null {
  const n = typeof v === "number" ? v : typeof v === "string" ? Number(v) : NaN;
  return Number.isInteger(n) && n >= 0 && n <= 10 ? n : null;
}

export function normalizeYearReview(id: string, raw: unknown): YearReview | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  const year = typeof o.year === "number" ? o.year : NaN;
  if (typeof o.userId !== "string" || !Number.isInteger(year)) return null;
  const s = (v: unknown, max = 200) => (typeof v === "string" ? v.slice(0, max) : "");
  return {
    id,
    userId: o.userId,
    year,
    answers: normalizeAnswers(o.answers, year),
    score: normalizeScore(o.score),
    comment: s(o.comment, MAX),
    commentBy: s(o.commentBy),
    commentAt: s(o.commentAt),
    updatedAt: s(o.updatedAt),
  };
}

/** 書けた問いの数（点数の問いは点数か文のどちらかがあれば書けた扱い） */
export function answeredCount(r: Pick<YearReview, "answers" | "score" | "year"> | null): number {
  if (!r) return 0;
  return yearReviewQuestions(r.year).filter((q) => (q.score ? r.score !== null || !!r.answers[q.id] : !!r.answers[q.id])).length;
}
