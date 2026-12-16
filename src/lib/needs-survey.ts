// 選択理論「5つの基本的欲求サーベイ」の共有（指示書58）
// 数値は staff_profile:<userId> の needsSurvey に保存（専用テーブルなし）。
// 画像は Storage staff-photos の {userId}/survey/ 配下。
// 数値は「相互理解のための共有」が目的であり、評価・優劣付けには使わない。

// ─── 5欲求 ───
export const NEED_KEYS = [
  "survival",
  "belonging",
  "power",
  "freedom",
  "fun",
] as const;

export type NeedKey = (typeof NEED_KEYS)[number];

/** レーダー描画専用の軸順（Achievement Survey 原本に合わせる: 上から時計回り）
 *  ※ NEED_KEYS（保存・normalize用）とは意図的に別物。混同しないこと。 */
export const NEEDS_RADAR_ORDER = [
  "survival",
  "fun",
  "freedom",
  "power",
  "belonging",
] as const satisfies readonly NeedKey[];

export const NEED_LABELS: Record<NeedKey, string> = {
  survival: "生存",
  belonging: "愛・所属",
  power: "力",
  freedom: "自由",
  fun: "楽しみ",
};

// ─── 詳細15項目（欲求内訳） ───
export type NeedDetailItem = {
  key: string;
  label: string;
  need: NeedKey;
};

export const NEED_DETAIL_ITEMS: NeedDetailItem[] = [
  { key: "safety", label: "安全・安定", need: "survival" },
  { key: "health", label: "健康", need: "survival" },
  { key: "love", label: "愛", need: "belonging" },
  { key: "belong", label: "所属", need: "belonging" },
  { key: "achievement", label: "達成", need: "power" },
  { key: "approval", label: "承認", need: "power" },
  { key: "contribution", label: "貢献", need: "power" },
  { key: "competition", label: "競争", need: "power" },
  { key: "release", label: "解放", need: "freedom" },
  { key: "change", label: "変化", need: "freedom" },
  { key: "individuality", label: "自分らしさ", need: "freedom" },
  { key: "humor", label: "ユーモア", need: "fun" },
  { key: "curiosity", label: "好奇心", need: "fun" },
  { key: "learning", label: "学習・成長", need: "fun" },
  { key: "creativity", label: "創造性", need: "fun" },
];

// ─── 5グループの見た目（指示書62。/profile・/members で同一定義を共用） ───
// Tailwind purge回避のためリテラルクラスで列挙（動的組み立て禁止）。
// 落ち着いた医療系トーン: 生存=rose/愛・所属=amber/力=violet/自由=emerald/楽しみ=sky
export const NEED_GROUP_STYLE: Record<
  NeedKey,
  { dot: string; headerBg: string; rowBorder: string; text: string }
> = {
  survival: {
    dot: "bg-rose-400",
    headerBg: "bg-rose-50",
    rowBorder: "border-l-rose-300",
    text: "text-rose-700",
  },
  belonging: {
    dot: "bg-amber-400",
    headerBg: "bg-amber-50",
    rowBorder: "border-l-amber-300",
    text: "text-amber-700",
  },
  power: {
    dot: "bg-violet-400",
    headerBg: "bg-violet-50",
    rowBorder: "border-l-violet-300",
    text: "text-violet-700",
  },
  freedom: {
    dot: "bg-emerald-400",
    headerBg: "bg-emerald-50",
    rowBorder: "border-l-emerald-300",
    text: "text-emerald-700",
  },
  fun: {
    dot: "bg-sky-400",
    headerBg: "bg-sky-50",
    rowBorder: "border-l-sky-300",
    text: "text-sky-700",
  },
};

// グループ（順序・ラベル・サブ項目）の一括定義。表のグループ描画はこれを回す
export const NEEDS_GROUPS: {
  key: NeedKey;
  label: string;
  items: NeedDetailItem[];
}[] = NEED_KEYS.map((k) => ({
  key: k,
  label: NEED_LABELS[k],
  items: NEED_DETAIL_ITEMS.filter((i) => i.need === k),
}));

// 詳細の3値: 欲求（本来の高さ）／注力（時間・エネルギー）／現況（満たされ度）
export type NeedDetailValues = {
  desire?: number;
  focus?: number;
  current?: number;
};

export const DETAIL_VALUE_LABELS: { key: keyof NeedDetailValues; label: string }[] =
  [
    { key: "desire", label: "欲求" },
    { key: "focus", label: "注力" },
    { key: "current", label: "現況" },
  ];

// ─── 公開設定（指示書182 A-1: 3択）───
//   private        … 何も見えない（既定）
//   public         … レーダーチャート・結果画像（＝182以前の「公開」。詳細は見えない方向に倒す・A-2）
//   public_details … 上に加えて詳細15項目の「欲求」の値
// 「注力」「現況」はどの設定でも本人以外に見せない。判定は lib/survey-visibility.ts（サーバーで渡す前に絞る）。
export type SurveyVisibility = "private" | "public" | "public_details";

export function normalizeSurveyVisibility(v: unknown): SurveyVisibility {
  return v === "public" || v === "public_details" ? v : "private";
}

/** 本人以外に何かしら見せる設定か */
export function isSurveyShared(v: unknown): boolean {
  return v === "public" || v === "public_details";
}

export const SURVEY_VISIBILITY_OPTIONS: {
  value: SurveyVisibility;
  label: string;
  /** 何が誰に見えるか（182 A-4） */
  desc: string;
}[] = [
  {
    value: "private",
    label: "🔒 非公開（自分のみ）",
    desc: "誰にも見えません。管理者にも見えません。",
  },
  {
    value: "public",
    label: "🌐 レーダーと画像を公開",
    desc: "レーダーチャート（5つの欲求の点数）と結果画像が、ログイン中のスタッフと管理者に見えます。詳細15項目は見えません。",
  },
  {
    value: "public_details",
    label: "🌐 詳細（詳細15項目の欲求値）も公開",
    desc: "レーダーチャート・結果画像に加えて、詳細15項目の「欲求」の値も、ログイン中のスタッフと管理者に見えます。",
  },
];

// ─── プロフィール内の保存形 ───
export type NeedsSurvey = {
  /** 結果画像（または旧データでは PDF もここに入っている） */
  imageUrl?: string;
  /** 第10便: 結果PDF（画像とは別に持つ。画像を消さずに PDF を足せる） */
  pdfUrl?: string;
  /** 5欲求の代表値（0-100） */
  values?: Partial<Record<NeedKey, number>>;
  /** 詳細15項目（任意） */
  details?: Record<string, NeedDetailValues>;
  /** 既定 private（自分のみ）。182で3択（public / public_details） */
  visibility: SurveyVisibility;
  /** 182 A-5: 選択肢が増えた案内を見たか（「公開」のままの人に1回だけ出す） */
  optionsNoticeSeen?: boolean;
  /** AI読み取り由来で確定済みか（指示書61・既定false）。
   *  true の間は /profile の5欲求スライダーを出さない（修正は削除→再読み取りで） */
  aiParsed?: boolean;
  updatedAt: string;
};

// 0-100 に丸める（不正値は undefined）
export function clampNeedValue(v: unknown): number | undefined {
  const n = typeof v === "string" ? Number(v) : v;
  if (typeof n !== "number" || isNaN(n)) return undefined;
  return Math.max(0, Math.min(100, Math.round(n)));
}

// 保存・受信データの正規化（不正キーは捨てる）
export function normalizeNeedsSurvey(raw: unknown): {
  values: Partial<Record<NeedKey, number>>;
  details: Record<string, NeedDetailValues>;
  visibility: SurveyVisibility;
  aiParsed: boolean;
} {
  const o = (raw && typeof raw === "object" ? raw : {}) as Record<
    string,
    unknown
  >;
  const values: Partial<Record<NeedKey, number>> = {};
  if (o.values && typeof o.values === "object") {
    for (const k of NEED_KEYS) {
      const v = clampNeedValue((o.values as Record<string, unknown>)[k]);
      if (v !== undefined) values[k] = v;
    }
  }
  const details: Record<string, NeedDetailValues> = {};
  if (o.details && typeof o.details === "object") {
    for (const item of NEED_DETAIL_ITEMS) {
      const d = (o.details as Record<string, unknown>)[item.key];
      if (!d || typeof d !== "object") continue;
      const row: NeedDetailValues = {};
      const dd = d as Record<string, unknown>;
      const desire = clampNeedValue(dd.desire);
      const focus = clampNeedValue(dd.focus);
      const current = clampNeedValue(dd.current);
      if (desire !== undefined) row.desire = desire;
      if (focus !== undefined) row.focus = focus;
      if (current !== undefined) row.current = current;
      if (Object.keys(row).length > 0) details[item.key] = row;
    }
  }
  return {
    values,
    details,
    visibility: normalizeSurveyVisibility(o.visibility),
    aiParsed: o.aiParsed === true,
  };
}

// レーダーチャートに使う5欲求値: values があればそれ、無ければ詳細の「欲求」平均で補完
export function radarValuesOf(
  survey: Pick<NeedsSurvey, "values" | "details"> | undefined | null
): Partial<Record<NeedKey, number>> {
  if (!survey) return {};
  const out: Partial<Record<NeedKey, number>> = { ...(survey.values ?? {}) };
  for (const need of NEED_KEYS) {
    if (out[need] !== undefined) continue;
    const items = NEED_DETAIL_ITEMS.filter((i) => i.need === need);
    const nums = items
      .map((i) => survey.details?.[i.key]?.desire)
      .filter((v): v is number => typeof v === "number");
    if (nums.length > 0) {
      out[need] = Math.round(nums.reduce((a, b) => a + b, 0) / nums.length);
    }
  }
  return out;
}

// レーダーに描ける5欲求値があるか（代表値 or 詳細desire平均補完込み。指示書65）。
// 一覧カードのミニレーダー表示条件・詳細と共用する。
export function hasNeedsValues(
  survey: Pick<NeedsSurvey, "values" | "details"> | undefined | null
): boolean {
  return Object.keys(radarValuesOf(survey ?? null)).length > 0;
}

// アセットがPDFか（指示書60。mimeType優先・無ければURL末尾 .pdf で判定）。
// /profile プレビュー・/members 表示・AI抽出の分岐で共用する。
export function isPdfAsset(
  url: string | undefined | null,
  mime?: string | null
): boolean {
  if (mime && mime.toLowerCase().includes("application/pdf")) return true;
  if (!url) return false;
  return url.split("?")[0].toLowerCase().endsWith(".pdf");
}

// 表示可能なサーベイか（公開設定かつ何かしら中身がある）
export function hasSurveyContent(
  survey: NeedsSurvey | undefined | null
): boolean {
  if (!survey) return false;
  return (
    !!survey.imageUrl ||
    !!survey.pdfUrl ||
    Object.keys(survey.values ?? {}).length > 0 ||
    Object.keys(survey.details ?? {}).length > 0
  );
}

/** 第10便: 結果PDFのURL（pdfUrl、無ければ旧データで imageUrl に入っている PDF）。無ければ "" */
export function surveyPdfUrl(survey: Pick<NeedsSurvey, "imageUrl" | "pdfUrl"> | undefined | null): string {
  if (!survey) return "";
  if (survey.pdfUrl) return survey.pdfUrl;
  return survey.imageUrl && isPdfAsset(survey.imageUrl) ? survey.imageUrl : "";
}

/** 第10便: 結果画像（PDFではない方）のURL。無ければ "" */
export function surveyPictureUrl(survey: Pick<NeedsSurvey, "imageUrl"> | undefined | null): string {
  return survey?.imageUrl && !isPdfAsset(survey.imageUrl) ? survey.imageUrl : "";
}

// ─── 入力状態（スタッフ画面と管理画面で同じ表記・同じ判定を使う）───
// 第10便（院長決定）: 「そろっています（入力済み）」は次の4つがすべてそろったときだけ。
//   ① 結果PDF  ② 5つの欲求すべての点数  ③ 詳細15項目すべての「欲求」の値  ④ 院内方針の公開範囲
//   未入力       … 結果PDF・画像・点数・詳細のどれも無い
//   一部入力済み … それ以外で、何か足りない（次にすることを todo に具体的に入れる）
// 点数そのものは返さない。

export type SurveyInputState = "none" | "partial" | "done";

export const SURVEY_STATE_LABEL: Record<SurveyInputState, string> = {
  none: "未入力",
  partial: "一部入力済み",
  done: "入力済み",
};

/** 本人の画面のボタン名（状態ごと） */
export const SURVEY_ACTION_LABEL: Record<SurveyInputState, string> = {
  none: "結果を入力する",
  partial: "続きを入力する",
  done: "現在の結果を確認・編集する",
};

/** 足りないもの（状態の説明）と、次にすること。スタッフ画面・管理画面で共通の表記 */
export const SURVEY_MISSING = {
  pdf: "結果PDFが未登録です",
  pdfImageOnly: "結果PDFが未登録です（画像のみ登録済み）",
  values: "5つの欲求の点数がそろっていません",
  detailsNone: "詳細15項目が未入力です",
  detailsSome: (n: number) => `詳細15項目が一部未入力です（${n}/15）`,
  policy: "新しい共有方法の確認がまだです",
} as const;

export const SURVEY_TODO = {
  pdf: "結果PDFを追加してください",
  values: "5つの欲求の点数をすべて入力してください",
  details: (left: number) => `詳細15項目の欲求の値を入力してください（あと${left}項目）`,
  policy: "サーベイの共有方法がみんな同じになりました。確認をお願いします（「✅ 確認しました」を押すだけ）",
  start: "サーベイの結果（PDF）を登録してください",
} as const;

export type SurveyCompletion = {
  state: SurveyInputState;
  /** 足りないもの（SURVEY_MISSING の表記） */
  missing: string[];
  /** 次にすること（SURVEY_TODO の表記・missing と同じ順） */
  todo: string[];
  /** 詳細15項目のうち「欲求」が入っている数 */
  detailsFilled: number;
  /** 5つの欲求のうち点数がある数（詳細の欲求平均での補完を含む＝グラフに出る数） */
  valuesFilled: number;
  hasPdf: boolean;
  hasPicture: boolean;
  /** 院内方針の公開範囲（詳細まで共有）にまだそろっていない */
  policyPending: boolean;
};

export function surveyCompletion(
  survey: Pick<NeedsSurvey, "imageUrl" | "pdfUrl" | "values" | "details" | "visibility"> | undefined | null
): SurveyCompletion {
  const hasPdf = !!surveyPdfUrl(survey);
  const hasPicture = !!surveyPictureUrl(survey);
  const valuesFilled = Object.keys(radarValuesOf(survey ?? null)).length;
  const detailsFilled = NEED_DETAIL_ITEMS.filter(
    (i) => typeof survey?.details?.[i.key]?.desire === "number"
  ).length;
  const policyPending = survey?.visibility !== "public_details";
  if (!hasPdf && !hasPicture && valuesFilled === 0 && detailsFilled === 0) {
    return {
      state: "none",
      missing: [],
      todo: [SURVEY_TODO.start],
      detailsFilled: 0,
      valuesFilled: 0,
      hasPdf,
      hasPicture,
      policyPending,
    };
  }
  const missing: string[] = [];
  const todo: string[] = [];
  if (!hasPdf) {
    missing.push(hasPicture ? SURVEY_MISSING.pdfImageOnly : SURVEY_MISSING.pdf);
    todo.push(SURVEY_TODO.pdf);
  }
  if (valuesFilled < NEED_KEYS.length) {
    missing.push(SURVEY_MISSING.values);
    todo.push(SURVEY_TODO.values);
  }
  if (detailsFilled < NEED_DETAIL_ITEMS.length) {
    missing.push(detailsFilled === 0 ? SURVEY_MISSING.detailsNone : SURVEY_MISSING.detailsSome(detailsFilled));
    todo.push(SURVEY_TODO.details(NEED_DETAIL_ITEMS.length - detailsFilled));
  }
  if (policyPending) {
    missing.push(SURVEY_MISSING.policy);
    todo.push(SURVEY_TODO.policy);
  }
  return {
    state: missing.length === 0 ? "done" : "partial",
    missing,
    todo,
    detailsFilled,
    valuesFilled,
    hasPdf,
    hasPicture,
    policyPending,
  };
}
