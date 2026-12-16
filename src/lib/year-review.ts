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
  /** 選ぶ欄（フィロソフィー7つなど）。選んだ値は answers[`${id}_pick`] に入る */
  choices?: string[];
  /** コーポレートデザインブックの一文（問いの土台） */
  book?: string;
  /** 第29便: 記入例をいくつか（「ほかの例を見る」で開く。1つ目は入力欄の薄い字にも使う） */
  examples?: string[];
};

/** コーポレートデザインブック「フィロソフィー」7つの行動規範（P.14〜16） */
export const PHILOSOPHY_7 = [
  "変化を楽しむ",
  "分かち愛",
  "ぶれない柔軟性",
  "選択と集中",
  "Win–Win",
  "最高のチーム医療",
  "責任",
];

export const YEAR_REVIEW_INTRO =
  "評価には使いません。コーポレートデザインブックを土台に、1年をふりかえり、来年の自分を思い描くための時間です。書いた内容は、本人・院長・担当の方だけが見られます。";

export function yearReviewQuestions(year: number): YearReviewQuestion[] {
  return [
    {
      id: "r1",
      part: 1,
      text: `${year}年、いちばんうれしかったこと・できるようになったこと`,
      hint: "小さなことで大丈夫です。できたことを先に。そのとき自分が何を選んで行動したかも書くと、来年に活きます。",
      example: "例：はじめての患者さんに「ここに来てよかった」と言っていただけた。説明の前に、患者さんの話を最後まで聞くようにした",
      examples: [
        "はじめての患者さんに「ここに来てよかった」と言っていただけた。説明の前に、患者さんの話を最後まで聞くようにした",
        "忙しい日も、仲間に「何か手伝えることはありますか」と自分から声をかけられるようになった",
        "苦手だった電話の対応で、落ち着いて答えられるようになった。うまくいかなかった日も、次はどうするかを考えるようにした",
        "学んだことを仲間に話したら、「助かった」と言ってもらえた",
      ],
      book: "あなたが日々積み重ねてきた学びと誠実な姿勢が、患者さんに「ここに来てよかった」と感じていただける瞬間をつくっています（患者さんへの約束）",
    },
    {
      id: "r2",
      part: 1,
      text: "ありがとうを伝えたい人と、その出来事",
      hint: "院内の人でも、家族や友人でも。",
      example: "例：忙しい日に〇〇さんが受付を手伝ってくれて、患者さんをお待たせせずにすんだ",
      book: "感謝・誠実・分かち愛（クリニック理念）",
    },
    {
      id: "r5",
      part: 1,
      text: "フィロソフィー7つのうち、今年いちばん体現できたもの",
      hint: "1つ選んで、そう思う場面を書きましょう。",
      example: "例：分かち愛。うまくいった説明のコツを、その日のうちに仲間に伝えた",
      choices: PHILOSOPHY_7,
      book: "スタッフ一人ひとりが7つのフィロソフィーを体現することを通じて、南草津皮フ科らしい文化がつくられます（フィロソフィー）",
    },
    {
      id: "r3",
      part: 1,
      text: "うまくいかなかったことと、そこから学んだこと",
      hint: "責めるためではなく、次に活かすために。",
      example: "例：予約の確認を忘れたことがあった → 前日に一覧で確かめるようにした",
      book: "事実は一つ、解釈は無数（スタッフへの約束）",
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
      hint: "肩書きや資格ではなく、「どんな在り方で、だれに、どんな良い影響を与えているか」を。仕事・暮らし・人とのつながり、周りからかけられていたい言葉も想像してみましょう。",
      example: "例：患者さんの不安に先に気づいて、声をかけられる人。「話をていねいに聞いてくれて、うれしかった」と言っていただけている",
      examples: [
        "患者さんの不安に先に気づいて、声をかけられる人。「話をていねいに聞いてくれて、うれしかった」と言っていただけている",
        "新しい施術や機器を楽しみながら学び、仲間に分かち合っている人（変化を楽しむ・分かち愛）",
        "新人さんに安心して頼られる先輩。「〇〇さんに聞けば大丈夫」と言われている",
        "家族との時間も大切にしながら、自分の仕事に誇りを持って笑顔で働いている人",
      ],
      book: "“才、徳、美”を備えた、明るくポジティブなリーダー（人材育成方針）",
    },
    {
      id: "n5",
      part: 2,
      text: `フィロソフィー7つのうち、${year + 1}年に伸ばしたいもの`,
      hint: "1つ選んで、そのためにする行動を書きましょう。",
      example: "例：変化を楽しむ。新しい機器の勉強会に、自分から手をあげる",
      choices: PHILOSOPHY_7,
    },
    {
      id: "n2",
      part: 2,
      text: `そのための${year + 1}年の目標（何を・いつまでに・その先に）`,
      hint: "目標は、目的（なりたい自分）に向かう通過点です。資格や数字で終わらせず、「その先に、だれがどう喜ぶか」までつなげると、達成したあとも続く目標になります。「〇〇までに〇〇する。その先に〇〇」の形がおすすめです。",
      example: "例：6月までに、シミ治療の説明を一人でできるようになる。その先に、患者さんが安心して治療を選べるクリニックをつくる",
      examples: [
        "6月までに、シミ治療の説明を一人でできるようになる。その先に、患者さんが安心して治療を選べるクリニックをつくる",
        "毎月1つ、学んだことを仲間に分かち合う。その先に、だれが担当しても同じ安心を届けられるチームにする",
        "3月までに受付の流れを見直す。その先に、患者さんの待ち時間を減らし、仲間が笑顔で患者さんに向き合える時間を増やす",
        "化粧品検定の合格をきっかけに、患者さんの毎日のスキンケアの相談に乗れる人になる（資格は通過点）",
      ],
      book: "目標・目的なきところに成長無し（スタッフへの約束）",
    },
    {
      id: "n3",
      part: 2,
      text: "最初の1か月でやる、小さな一歩",
      hint: "明日からでもできる大きさに。",
      example: "例：毎週金曜に15分、検定の問題集を解く",
    },
    {
      id: "n4",
      part: 2,
      text: "院長・先輩に手伝ってほしいこと",
      hint: "遠慮せずに。一緒に考えます。",
      example: "例：〇〇の研修に参加したい／月1回、説明の練習を見てほしい",
      book: "当院は目標・目的を定める機会を提供しサポートします（スタッフへの約束）",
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
  const qs = yearReviewQuestions(year);
  const ids = new Set(qs.map((q) => q.id));
  const picks = new Map(qs.filter((q) => q.choices).map((q) => [`${q.id}_pick`, q.choices as string[]]));
  const out: Record<string, string> = {};
  if (raw && typeof raw === "object") {
    for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
      if (typeof v !== "string" || !v.trim()) continue;
      if (ids.has(k)) out[k] = v.trim().slice(0, MAX);
      else if (picks.get(k)?.includes(v)) out[k] = v;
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
  return yearReviewQuestions(r.year).filter((q) =>
    q.score
      ? r.score !== null || !!r.answers[q.id]
      : q.choices
        ? !!r.answers[`${q.id}_pick`] || !!r.answers[q.id]
        : !!r.answers[q.id]
  ).length;
}

// 第26便: 導入期（はじめての記入）は、まずこの3問だけ。ほかは任意
export const YEAR_REVIEW_CORE_IDS = ["r1", "n1", "n2"];

/** まずの3問のうち、書けた数 */
export function coreAnsweredCount(r: Pick<YearReview, "answers"> | null): number {
  if (!r) return 0;
  return YEAR_REVIEW_CORE_IDS.filter((id) => !!r.answers[id]).length;
}
