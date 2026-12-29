// 第88便: AIの費用管理（予算・上限・機能ごとの開始/停止・利用対象者）— クライアントとサーバーで共通の型と計算
// 料金の目安は「入力100万トークンあたり」「出力100万トークンあたり」のドル×為替で計算する（管理画面で直せる）
// 既定値は Gemini 3.8 Flash の 2027年1月1日からの標準料金（入力 $1.50・出力 $7.50／100万トークン。思考トークンは出力として数える）

export const AI_BUDGET_KEY = "ai_budget_settings";
export const aiMeterKey = (ym: string) => `ai_meter_${ym}`;

export type AiFeatureKey = "assistant" | "air-news" | "sort";
export type AiFeatureSetting = { enabled: boolean; audience: "admins" | "all"; monthlyLimitYen: number };
export type AiBudgetSettings = {
  monthlyBudgetYen: number; // AI全体の月の予算
  warnPercent: number; // 予算の何％で知らせるか
  stopAllAtLimit: boolean; // 予算に達したら、既存のAI機能も止めるか（既定は止めない＝新しい機能だけ止める）
  usdInPerM: number;
  usdOutPerM: number;
  yenPerUsd: number;
  features: Record<AiFeatureKey, AiFeatureSetting>;
  /** クリニック全体（AI院長などほかのアプリも含む）の実際の請求額を、月ごとに手で入れる（Googleの請求画面の金額） */
  billed: Record<string, number>;
  updatedAt?: string;
  updatedBy?: string;
};

export const FEATURE_LABEL: Record<AiFeatureKey | "other", string> = {
  assistant: "✍️ 文章づくり（AIアシスタント）",
  "air-news": "📰 A.I.R.通信（毎朝8時）",
  sort: "🗂️ 振り分け（AI院長の係・みんなの声のジャンルと議題）",
  other: "これまでのAI機能（くすり・算定AI・文章を整える・読み取りなど）",
};

export const DEFAULT_BUDGET: AiBudgetSettings = {
  monthlyBudgetYen: 5000,
  warnPercent: 80,
  stopAllAtLimit: false,
  usdInPerM: 1.5,
  usdOutPerM: 7.5,
  yenPerUsd: 155,
  features: {
    assistant: { enabled: false, audience: "admins", monthlyLimitYen: 3000 },
    "air-news": { enabled: false, audience: "all", monthlyLimitYen: 1000 },
    // 第151便: 院長の承認（2026-12-30）で既定は開始。名前・電話番号などは伏せて送る。止めればいつもの言葉の判定に戻る
    sort: { enabled: true, audience: "all", monthlyLimitYen: 300 },
  },
  billed: {},
};

const num = (v: unknown, d: number, min: number, max: number) => (typeof v === "number" && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : d);

export function normalizeBudget(raw: unknown): AiBudgetSettings {
  const r = (raw && typeof raw === "object" ? raw : {}) as Partial<AiBudgetSettings>;
  const f = (r.features ?? {}) as Partial<Record<AiFeatureKey, Partial<AiFeatureSetting>>>;
  const feat = (k: AiFeatureKey): AiFeatureSetting => ({
    enabled: typeof f[k]?.enabled === "boolean" ? f[k]?.enabled === true : DEFAULT_BUDGET.features[k].enabled,
    audience: f[k]?.audience === "all" ? "all" : f[k]?.audience === "admins" ? "admins" : DEFAULT_BUDGET.features[k].audience,
    monthlyLimitYen: num(f[k]?.monthlyLimitYen, DEFAULT_BUDGET.features[k].monthlyLimitYen, 0, 1_000_000),
  });
  return {
    monthlyBudgetYen: num(r.monthlyBudgetYen, DEFAULT_BUDGET.monthlyBudgetYen, 0, 10_000_000),
    warnPercent: num(r.warnPercent, DEFAULT_BUDGET.warnPercent, 10, 100),
    stopAllAtLimit: r.stopAllAtLimit === true,
    usdInPerM: num(r.usdInPerM, DEFAULT_BUDGET.usdInPerM, 0, 1000),
    usdOutPerM: num(r.usdOutPerM, DEFAULT_BUDGET.usdOutPerM, 0, 1000),
    yenPerUsd: num(r.yenPerUsd, DEFAULT_BUDGET.yenPerUsd, 50, 500),
    features: { assistant: feat("assistant"), "air-news": feat("air-news"), sort: feat("sort") },
    billed: Object.fromEntries(
      Object.entries((r.billed ?? {}) as Record<string, unknown>).filter(([k, v]) => /^\d{4}-\d{2}$/.test(k) && typeof v === "number" && v >= 0).slice(-24)
    ) as Record<string, number>,
    updatedAt: r.updatedAt,
    updatedBy: r.updatedBy,
  };
}

export type MeterRow = { calls: number; errors: number; inTok: number; outTok: number; yen: number; helpful?: number; minutesSaved?: number };
export type AiMeter = { total: MeterRow; byFeature: Record<string, MeterRow>; warnedAt?: string; limitNotifiedAt?: string };
export const emptyRow = (): MeterRow => ({ calls: 0, errors: 0, inTok: 0, outTok: 0, yen: 0, helpful: 0, minutesSaved: 0 });

export function costYen(b: Pick<AiBudgetSettings, "usdInPerM" | "usdOutPerM" | "yenPerUsd">, inTok: number, outTok: number): number {
  return ((inTok / 1e6) * b.usdInPerM + (outTok / 1e6) * b.usdOutPerM) * b.yenPerUsd;
}
