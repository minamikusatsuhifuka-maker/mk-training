// バイオスコア：計算・判定のエンジン（画面から切り離した純関数）
// - EASI / PASI の計算（中間点・未評価・医師確認・7歳以下の部位係数）
// - 面積％ → 面積スコアの変換
// - 薬剤基準との比較（確定後に表示）
// - 治療歴（新規導入・切替・再切替・中止後再開・継続）の判定
// - 同じ指標どうしの差・改善率
// 「未評価」「医師確認」は 0 点として扱わない。

export type DiseaseId = "ad" | "pn" | "pso";
export type RegionId = "head" | "upper" | "trunk" | "lower";

/** 1項目の入力。数値／未評価／医師確認 */
export type Mark = number | "unrated" | "doctor";
export type Marks = Record<string, Mark>;

export const REGION_IDS: RegionId[] = ["head", "upper", "trunk", "lower"];
export const REGION_LABEL: Record<RegionId, string> = { head: "頭頸部", upper: "上肢", trunk: "体幹", lower: "下肢" };

export const EASI_SIGN_KEYS = ["erythema", "papule", "excoriation", "lichen"] as const;
export const PASI_SIGN_KEYS = ["erythema", "induration", "scale"] as const;

/** EASI の症状スコアで選べる値（0.5 は使わない） */
export const EASI_SEVERITY_VALUES = [0, 1, 1.5, 2, 2.5, 3];
/** PASI の症状スコア（整数） */
export const PASI_SEVERITY_VALUES = [0, 1, 2, 3, 4];

export function markOf(m: Marks, key: string): Mark {
  return m[key] ?? "unrated";
}
export const isNum = (v: Mark | undefined): v is number => typeof v === "number" && Number.isFinite(v);

/** 面積％ → 面積スコア（0〜6） */
export function areaScoreFromPct(pct: number): number {
  if (!Number.isFinite(pct) || pct <= 0) return 0;
  if (pct < 10) return 1;
  if (pct < 30) return 2;
  if (pct < 50) return 3;
  if (pct < 70) return 4;
  if (pct < 90) return 5;
  return 6;
}

export const AREA_BANDS = [
  { score: 0, label: "0%" },
  { score: 1, label: "1〜9%" },
  { score: 2, label: "10〜29%" },
  { score: 3, label: "30〜49%" },
  { score: 4, label: "50〜69%" },
  { score: 5, label: "70〜89%" },
  { score: 6, label: "90〜100%" },
];

/** EASI 部位係数。7歳以下は頭頸部0.2・下肢0.3、8歳以上は0.1・0.4 */
export function easiMultiplier(region: RegionId, age: number | null): number {
  const child = age !== null && age <= 7;
  if (region === "head") return child ? 0.2 : 0.1;
  if (region === "upper") return 0.2;
  if (region === "trunk") return 0.3;
  return child ? 0.3 : 0.4;
}
export const PASI_MULTIPLIER: Record<RegionId, number> = { head: 0.1, upper: 0.2, trunk: 0.3, lower: 0.4 };

/** 数字の表示（小数2桁まで、末尾の0は消す） */
export function fmt(n: number): string {
  const r = Math.round(n * 100) / 100;
  return String(r);
}

export type RegionResult = {
  region: RegionId;
  status: "done" | "unrated" | "doctor";
  score: number | null;
  area: Mark;
  signs: Mark[];
  multiplier: number;
  /** 例：(1.5＋1.5＋2＋1.5)×3×0.3＝5.85 */
  formula: string;
  missing: string[];
};

function regionCalc(prefix: "easi" | "pasi", region: RegionId, m: Marks, age: number | null): RegionResult {
  const keys = prefix === "easi" ? EASI_SIGN_KEYS : PASI_SIGN_KEYS;
  const mult = prefix === "easi" ? easiMultiplier(region, age) : PASI_MULTIPLIER[region];
  const area = markOf(m, `${prefix}.${region}.area`);
  const signs = keys.map((k) => markOf(m, `${prefix}.${region}.${k}`));
  const signTxt = signs.map((s) => (isNum(s) ? fmt(s) : s === "doctor" ? "医" : "未")).join("＋");
  const areaTxt = isNum(area) ? String(area) : area === "doctor" ? "医" : "未";
  const formula = `(${signTxt})×${areaTxt}×${mult}`;
  if (area === 0) return { region, status: "done", score: 0, area, signs, multiplier: mult, formula: `面積0 → 0`, missing: [] };
  const all = [area, ...signs];
  const missing: string[] = [];
  if (!isNum(area)) missing.push(`${REGION_LABEL[region]}・面積`);
  keys.forEach((k, i) => {
    if (!isNum(signs[i])) missing.push(`${REGION_LABEL[region]}・${k}`);
  });
  if (all.some((x) => x === "doctor")) return { region, status: "doctor", score: null, area, signs, multiplier: mult, formula, missing };
  if (missing.length) return { region, status: "unrated", score: null, area, signs, multiplier: mult, formula, missing };
  const sum = (signs as number[]).reduce((a, b) => a + b, 0);
  const score = Math.round(sum * (area as number) * mult * 1000) / 1000;
  return { region, status: "done", score, area, signs, multiplier: mult, formula: `${formula}＝${fmt(score)}`, missing };
}

export type TotalResult = {
  regions: RegionResult[];
  status: "done" | "unrated" | "doctor";
  total: number | null;
  /** 入力済み部位だけの合計（参考。確定値ではない） */
  partial: number;
};

export function calcIndex(prefix: "easi" | "pasi", m: Marks, age: number | null): TotalResult {
  const regions = REGION_IDS.map((r) => regionCalc(prefix, r, m, age));
  const status = regions.some((r) => r.status === "doctor") ? "doctor" : regions.some((r) => r.status === "unrated") ? "unrated" : "done";
  const partial = regions.reduce((a, r) => a + (r.score ?? 0), 0);
  return { regions, status, total: status === "done" ? Math.round(partial * 1000) / 1000 : null, partial };
}

export function igaPnS(count: number): number {
  if (count <= 0) return 0;
  if (count <= 5) return 1;
  if (count <= 19) return 2;
  if (count <= 100) return 3;
  return 4;
}

// ------------------------------------------------------------------
// 指標の取り出し
// ------------------------------------------------------------------
export type MetricId =
  | "easi"
  | "headEasi"
  | "iga"
  | "bsa"
  | "nrsMin3d"
  | "vasMin3d"
  | "itchMin3d"
  | "nrs"
  | "itch"
  | "pnCount"
  | "igaPnS"
  | "pasi"
  | "psoBsa"
  | "pga";

export const METRIC_LABEL: Record<MetricId, string> = {
  easi: "EASI",
  headEasi: "頭頸部EASI",
  iga: "IGA",
  bsa: "BSA（体表面積）",
  nrsMin3d: "そう痒NRS（3日間の最小値）",
  vasMin3d: "そう痒VAS（3日間の最小値）",
  itchMin3d: "かゆみスコア（3日間の最小値）",
  nrs: "かゆみNRS",
  itch: "かゆみスコア",
  pnCount: "結節の数",
  igaPnS: "IGA PN-S",
  pasi: "PASI",
  psoBsa: "BSA（体表面積）",
  pga: "PGA",
};
export const METRIC_UNIT: Partial<Record<MetricId, string>> = { bsa: "%", psoBsa: "%", vasMin3d: "mm", pnCount: "個" };
/** 値が小さいほど良い指標（すべて小さいほど良い） */
export const LOWER_IS_BETTER: MetricId[] = Object.keys(METRIC_LABEL) as MetricId[];

export type MetricValue = { status: "value"; value: number } | { status: "unrated" } | { status: "doctor" } | { status: "unknown" };

function min3(m: Marks, prefix: string): MetricValue {
  const vs = [1, 2, 3].map((d) => markOf(m, `${prefix}.d${d}`));
  if (vs.some((v) => v === "doctor")) return { status: "doctor" };
  if (!vs.every(isNum)) return { status: "unrated" };
  return { status: "value", value: Math.min(...(vs as number[])) };
}
function single(m: Marks, key: string): MetricValue {
  const v = markOf(m, key);
  if (v === "doctor") return { status: "doctor" };
  if (!isNum(v)) return { status: "unrated" };
  return { status: "value", value: v };
}

/** 評価（1回分）から指標を取り出す。manual はカルテから写した合計値だけの記録 */
export function metricOf(id: MetricId, a: { marks: Marks; manual?: Partial<Record<MetricId, number>>; scoreUnknown?: boolean; age: number | null }): MetricValue {
  if (a.scoreUnknown) return { status: "unknown" };
  if (a.manual && a.manual[id] !== undefined) return { status: "value", value: a.manual[id]! };
  const m = a.marks;
  switch (id) {
    case "easi": {
      const t = calcIndex("easi", m, a.age);
      return t.status === "done" ? { status: "value", value: t.total! } : { status: t.status };
    }
    case "headEasi": {
      const r = calcIndex("easi", m, a.age).regions[0];
      return r.status === "done" ? { status: "value", value: r.score! } : { status: r.status };
    }
    case "pasi": {
      const t = calcIndex("pasi", m, a.age);
      return t.status === "done" ? { status: "value", value: t.total! } : { status: t.status };
    }
    case "iga":
      return single(m, "ad.iga");
    case "bsa":
      return single(m, "ad.bsa");
    case "psoBsa":
      return single(m, "pso.bsa");
    case "pga":
      return single(m, "pso.pga");
    case "nrsMin3d":
      return min3(m, "nrs");
    case "vasMin3d":
      return min3(m, "vas");
    case "itchMin3d":
      return min3(m, "itch");
    case "nrs":
      return single(m, "nrs.itch");
    case "itch":
      return single(m, "itch.score");
    case "pnCount":
      return single(m, "pn.count");
    case "igaPnS": {
      const c = markOf(m, "pn.count");
      if (c === "doctor") return { status: "doctor" };
      if (!isNum(c)) return { status: "unrated" };
      return { status: "value", value: igaPnS(c) };
    }
  }
}

// ------------------------------------------------------------------
// 基準との比較
// ------------------------------------------------------------------
export type Criterion = {
  metric: MetricId;
  /** 以上 */
  min: number;
  label: string;
  /** 主基準を満たさないときに見る例外（例：頭頸部EASI） */
  alternative?: { metric: MetricId; min: number; label: string };
  /** 13歳以上だけ、など */
  onlyIf?: (ctx: { age: number | null }) => boolean;
  /** NRS または VAS のように、どちらかでよい組 */
  orWith?: { metric: MetricId; min: number; label: string };
};

export type CompareStatus = "meets" | "below" | "unrated" | "doctor" | "exception" | "unknown";
export const COMPARE_LABEL: Record<CompareStatus, string> = {
  meets: "数値基準を満たしている",
  below: "数値基準を下回っている",
  unrated: "未評価",
  doctor: "医師確認が必要",
  exception: "例外規定の確認が必要",
  unknown: "スコア不明",
};

export type CompareRow = { criterion: Criterion; value: MetricValue; status: CompareStatus; diff: number | null; note?: string };

export function compare(criteria: Criterion[], a: Parameters<typeof metricOf>[1]): CompareRow[] {
  return criteria
    .filter((c) => !c.onlyIf || c.onlyIf({ age: a.age }))
    .map((c) => {
      let v = metricOf(c.metric, a);
      let usedOr: string | undefined;
      if (c.orWith && (v.status !== "value" || v.value < c.min)) {
        const o = metricOf(c.orWith.metric, a);
        if (o.status === "value" && o.value >= c.orWith.min) {
          v = o;
          usedOr = c.orWith.label;
        }
      }
      if (v.status !== "value") {
        // 主基準が未評価でも、例外側だけ値がある場合は例外確認
        return { criterion: c, value: v, status: v.status === "unknown" ? "unknown" : v.status, diff: null };
      }
      const min = usedOr ? c.orWith!.min : c.min;
      if (v.value >= min) return { criterion: c, value: v, status: "meets", diff: v.value - min, note: usedOr ? `${usedOr}で判定` : undefined };
      if (c.alternative) {
        const alt = metricOf(c.alternative.metric, a);
        if (alt.status === "value" && alt.value >= c.alternative.min)
          return { criterion: c, value: v, status: "exception", diff: v.value - min, note: `${c.alternative.label}は ${fmt(alt.value)}（例外規定の確認が必要）` };
      }
      return { criterion: c, value: v, status: "below", diff: v.value - min };
    });
}

// ------------------------------------------------------------------
// 治療歴
// ------------------------------------------------------------------
export type EventType = "new" | "switch" | "reswitch" | "resume" | "continue";
export const EVENT_LABEL: Record<EventType, string> = {
  new: "新規導入",
  switch: "他剤への切替",
  reswitch: "過去に使用した薬剤への再切替",
  resume: "一時中止後の再開",
  continue: "継続投与",
};

export type CourseLite = { drugId: string; paused?: boolean };

/** 予定薬剤が、これまでの治療歴から見てどの区分か */
export function classifyEvent(courses: CourseLite[], planDrugId: string | null): EventType | null {
  if (!planDrugId) return null;
  if (courses.length === 0) return "new";
  const cur = courses[courses.length - 1];
  if (cur.drugId === planDrugId) return cur.paused ? "resume" : "continue";
  if (courses.slice(0, -1).some((c) => c.drugId === planDrugId)) return "reswitch";
  return "switch";
}

/** 同じ指標の差と改善率。基準値が0や値がないときは null */
export function change(base: MetricValue, now: MetricValue): { diff: number | null; rate: number | null } {
  if (base.status !== "value" || now.status !== "value") return { diff: null, rate: null };
  const diff = now.value - base.value;
  const rate = base.value === 0 ? null : ((base.value - now.value) / base.value) * 100;
  return { diff, rate };
}

/** 日付文字列の差（日数）。b − a */
export function daysBetween(a: string, b: string): number | null {
  if (!a || !b) return null;
  const da = Date.parse(a);
  const db = Date.parse(b);
  if (Number.isNaN(da) || Number.isNaN(db)) return null;
  return Math.round((db - da) / 86400000);
}

/** a の n 日前の日付（YYYY-MM-DD） */
export function addDays(a: string, n: number): string {
  const d = new Date(Date.parse(a) + n * 86400000);
  return d.toISOString().slice(0, 10);
}
