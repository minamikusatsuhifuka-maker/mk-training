// バイオスコア：看護師が診察前に採点し、看護記録にコピーするための判定（画面から切り離した純関数）
// - 「次にすること」：実際の入力状況から、足りない項目を順番に返す
// - 看護師の観察・評価記録の文章
// 看護師画面では「医師確認」は使わない。過去に「医師確認」で保存された項目は未評価として扱う（0点にしない）。

import {
  EASI_SIGN_KEYS,
  PASI_SIGN_KEYS,
  REGION_IDS,
  REGION_LABEL,
  calcIndex,
  fmt,
  igaPnS,
  isNum,
  type Marks,
  type MetricId,
  type RegionId,
} from "@/lib/bioscore/engine";
import { DRUG_BY_ID, SOURCES, SWITCH_MEMO, indicationOf, type Status } from "@/data/bioscore/drugs";
import { current, firstAssessment, metricFor, metricsFor, showMetric, type Assessment, type CaseState } from "@/lib/bioscore/case";
import { METRIC_LABEL } from "@/lib/bioscore/engine";

/** 「医師確認」で保存された値を外す（未評価として開く。0点には変えない） */
export function sanitizeMarks(m: Marks): Marks {
  const out: Marks = {};
  for (const [k, v] of Object.entries(m)) if (v !== "doctor" && v !== "unrated") out[k] = v;
  return out;
}
export function sanitizeCase(c: CaseState): CaseState {
  return { ...c, assessments: c.assessments.map((a) => ({ ...a, marks: sanitizeMarks(a.marks ?? {}) })) };
}

/** 面積の入力欄に出す「何を100%とするか」 */
export const REGION_SCOPE: Record<RegionId, string> = {
  head: "頭・顔・首を合わせた範囲を100％としたときの割合",
  upper: "両腕と手を合わせた範囲を100％としたときの割合",
  trunk: "胸・腹・背中・陰部を合わせた範囲を100％としたときの割合",
  lower: "お尻・両脚・足を合わせた範囲を100％としたときの割合",
};

export const SIGN_NAME: Record<string, string> = {
  erythema: "紅斑（赤み）",
  papule: "浮腫・丘疹（盛り上がり）",
  excoriation: "掻破痕（かき傷）",
  lichen: "苔癬化（厚み）",
  induration: "浸潤（厚み）",
  scale: "鱗屑（皮膚のはがれ）",
};

export type Task = {
  /** 入力欄の key（data-field と同じ） */
  key: string;
  /** 項目名 */
  label: string;
  /** 画面に出す案内 */
  message: string;
  region?: RegionId;
  index?: "easi" | "pasi";
};

export type Progress = {
  tasks: Task[];
  /** EASI/PASI の完了部位数 */
  regionsDone: number;
  index: "easi" | "pasi" | null;
  /** 入力どうしの矛盾（皮疹あり・BSA0％など） */
  warnings: string[];
  complete: boolean;
};

const has = (m: Marks, k: string) => isNum(m[k]);

function indexTasks(prefix: "easi" | "pasi", m: Marks): { tasks: Task[]; done: number } {
  const signs = prefix === "easi" ? EASI_SIGN_KEYS : PASI_SIGN_KEYS;
  const tasks: Task[] = [];
  let done = 0;
  for (const r of REGION_IDS) {
    const before = tasks.length;
    const ak = `${prefix}.${r}.area`;
    if (!has(m, ak)) tasks.push({ key: ak, label: `${REGION_LABEL[r]}・面積`, message: `${REGION_LABEL[r]}の病変がどのくらい広がっているか入力してください`, region: r, index: prefix });
    if (m[ak] !== 0)
      for (const s of signs) {
        const k = `${prefix}.${r}.${s}`;
        if (!has(m, k)) tasks.push({ key: k, label: `${REGION_LABEL[r]}・${SIGN_NAME[s]}`, message: `${REGION_LABEL[r]}の${SIGN_NAME[s]}を選んでください`, region: r, index: prefix });
      }
    if (tasks.length === before) done++;
  }
  return { tasks, done };
}

export function nurseProgress(c: CaseState): Progress {
  const m = current(c).marks;
  const ms = metricsFor(c);
  const need = (x: MetricId) => ms.includes(x);
  const tasks: Task[] = [];
  let index: Progress["index"] = null;
  let regionsDone = 0;
  const one = (key: string, label: string, message: string) => {
    if (!has(m, key)) tasks.push({ key, label, message });
  };
  const three = (prefix: string, label: string) => {
    for (const [d, day] of [
      [1, "2日前"],
      [2, "前日"],
      [3, "当日"],
    ] as const)
      one(`${prefix}.d${d}`, `${label}（${day}）`, `${label}の${day}の値を入力してください`);
  };
  if (c.disease === "ad") {
    if (need("iga")) one("ad.iga", "IGA（全体の重症度）", "全身を見て、IGA（全体の重症度）を選んでください");
    if (need("easi")) {
      const r = indexTasks("easi", m);
      tasks.push(...r.tasks);
      regionsDone = r.done;
      index = "easi";
    }
    if (need("bsa") && bsaNeed(c)?.required) one("ad.bsa", "BSA（全身の病変の割合）", "BSA（全身を100％とした病変の割合）を入力してください");
    if (need("nrsMin3d")) {
      const vasDone = [1, 2, 3].every((d) => has(m, `vas.d${d}`));
      if (!vasDone) three("nrs", "そう痒NRS");
    }
    if (need("itchMin3d")) three("itch", "かゆみスコア");
  } else if (c.disease === "pn") {
    one("pn.count", "痒疹結節の数", "全身の痒疹結節の数を入力してください");
    one("nrs.itch", "かゆみNRS", "かゆみNRS（0〜10）を入力してください");
    one("itch.score", "かゆみスコア", "かゆみスコア（0〜4）を入力してください");
  } else if (c.disease === "pso") {
    const r = indexTasks("pasi", m);
    tasks.push(...r.tasks);
    regionsDone = r.done;
    index = "pasi";
    if (bsaNeed(c)?.required) one("pso.bsa", "BSA（全身の皮疹の割合）", "BSA（全身を100％とした皮疹の割合）を入力してください");
    one("pso.pga", "PGA", "PGA（全般評価）を選んでください");
  }
  const warnings = bsaConflict(c) ? [BSA_CONFLICT_TEXT] : [];
  return { tasks, regionsDone, index, warnings, complete: tasks.length === 0 && warnings.length === 0 && !!c.disease };
}

// ------------------------------------------------------------------
// BSA：EASI（PASI）の計算には使わない。薬剤導入の記録で必要なときだけ必須にする
// ------------------------------------------------------------------
export type BsaNeed = { key: "ad.bsa" | "pso.bsa"; required: boolean; reason: string; status?: Status; srcTitle?: string };

export function bsaNeed(c: CaseState): BsaNeed | null {
  if (c.disease !== "ad" && c.disease !== "pso") return null;
  const key = c.disease === "ad" ? "ad.bsa" : "pso.bsa";
  const metric = c.disease === "ad" ? "bsa" : "psoBsa";
  const idx = c.disease === "ad" ? "EASI" : "PASI";
  const ind = indicationOf(c.plan.drugId, c.disease);
  if (!ind) return { key, required: false, reason: `${idx}の計算にはBSAを使いません。薬剤を選ぶと、導入の記録に必要かを表示します。` };
  const fact = ind.criteriaFacts.find((f) => f.text.includes("BSA"));
  const drug = DRUG_BY_ID[c.plan.drugId!]?.name ?? "";
  if (!ind.requiredMetrics.includes(metric) || !fact) return { key, required: false, reason: `${drug}の導入の基準にBSAは見当たりません（${idx}の計算にも使いません）。` };
  if (fact.status !== "確認済") return { key, required: false, reason: `${drug}でBSAが必要かは公式資料確認です。分かる範囲で入力してください。`, status: "公式資料確認" };
  const src = fact.src ? SOURCES[fact.src] : undefined;
  if (c.entry !== "new")
    return {
      key,
      required: false,
      reason: c.entry === "switch" ? `スイッチのときは、摘要欄に初回導入時の値を書きます（院内運用）。今回のBSAは任意です。` : `継続・経過評価では必須にしていません（導入時の基準にBSAがあるため、記録しておくと比べられます）。`,
      status: fact.status,
      srcTitle: src?.title,
    };
  return { key, required: true, reason: `${drug}の導入の記録に必要：基準に「BSA 10%以上」があります。`, status: fact.status, srcTitle: src?.title };
}

/** 皮疹ありの入力と BSA 0% が同時にあるか */
export function bsaConflict(c: CaseState): boolean {
  const n = bsaNeed(c);
  if (!n) return false;
  const m = current(c).marks;
  if (m[n.key] !== 0) return false;
  const prefix = c.disease === "ad" ? "easi" : "pasi";
  return Object.entries(m).some(([k, v]) => k.startsWith(`${prefix}.`) && typeof v === "number" && v > 0);
}
export const BSA_CONFLICT_TEXT = "皮疹あり・BSA0％が入力されています。病変の広がりを見直してください";

export type RegionState = "完了" | "入力中" | "未評価";
export function regionState(prefix: "easi" | "pasi", m: Marks, r: RegionId): RegionState {
  const signs = prefix === "easi" ? EASI_SIGN_KEYS : PASI_SIGN_KEYS;
  const keys = [`${prefix}.${r}.area`, ...signs.map((s) => `${prefix}.${r}.${s}`)];
  const any = keys.some((k) => has(m, k));
  if (!any) return "未評価";
  if (m[`${prefix}.${r}.area`] === 0) return "完了";
  return keys.every((k) => has(m, k)) ? "完了" : "入力中";
}

/** 次の部位へ進むときの案内（部位の言い方は看護師が見る範囲で） */
export const REGION_NEXT: Record<RegionId, string> = {
  head: "次は、頭・顔・首（頭頸部）を評価する",
  upper: "次は、両腕と手を評価する",
  trunk: "次は、体幹を評価する",
  lower: "次は、下肢を評価する",
};

const shortName = (t: Task) => (t.region ? t.label.replace(/^[^・]*・/, "").replace(/（.*）$/, "") : t.label);

/** 画面下の固定ボタンに出す内容 */
export type NextAction = { text: string; button: string; target: Task | "record"; warn?: boolean };
export function nextAction(c: CaseState): NextAction {
  const p = nurseProgress(c);
  if (p.warnings.length) {
    const n = bsaNeed(c)!;
    return { text: BSA_CONFLICT_TEXT, button: "BSAの欄へ", target: { key: n.key, label: "BSA", message: BSA_CONFLICT_TEXT }, warn: true };
  }
  if (p.complete) return { text: "採点が完了しました。看護記録をコピーできます", button: "看護記録を確認してコピー", target: "record" };
  const t = p.tasks[0];
  if (t.region && p.index) {
    const m = current(c).marks;
    const st = regionState(p.index, m, t.region);
    const same = p.tasks.filter((x) => x.region === t.region);
    if (st === "未評価") {
      const done = p.regionsDone;
      return { text: `4部位のうち${done}部位が完了。次は${REGION_LABEL[t.region]}です`, button: REGION_NEXT[t.region], target: t };
    }
    return { text: same.length === 1 ? t.message : `${REGION_LABEL[t.region]}の${same.map(shortName).join("と")}を入力してください`, button: `${REGION_LABEL[t.region]}の未入力欄へ`, target: t };
  }
  const lead = p.tasks.findIndex((x) => !!x.region);
  const rest = (lead < 0 ? p.tasks : p.tasks.slice(0, lead)).filter((x) => !x.region);
  if (rest.length > 1) return { text: `${rest.slice(0, 3).map((x) => x.label).join("と")}${rest.length > 3 ? ` ほか${rest.length - 3}項目` : ""}を入力してください`, button: `${t.label.replace(/（.*）$/, "")}の欄へ`, target: t };
  return { text: t.message, button: `${t.label.replace(/（.*）$/, "")}の欄へ`, target: t };
}

/** 前回の値（今回以外で評価日と値があるもの）。新しい順 */
export function previousPoints(c: CaseState, metric: MetricId): { value: number; label: string; date?: string }[] {
  const list: Assessment[] = c.assessments.filter((a) => a.tag !== "今回" && !a.scoreUnknown);
  const pts = list
    .map((a) => {
      const v = metricFor(metric, a, c.age);
      if (v.status !== "value") return null;
      return { value: v.value, label: a.tag === "経過評価" ? "前回" : a.tag, date: a.date || undefined };
    })
    .filter((x): x is { value: number; label: string; date: string | undefined } => x !== null);
  return pts.sort((a, b) => (b.date ?? "").localeCompare(a.date ?? "")).slice(0, 2);
}

/** 部位のふだんの言い方 */
export const REGION_PLAIN: Record<RegionId, string> = { head: "頭・顔・首", upper: "両腕と手", trunk: "胸・おなか・背中", lower: "お尻・両脚・足" };

/** いま何をしているか（最後に触った入力欄から）。看護師が自分の行動を確かめられるように画面に出す */
export function nowDoing(key: string | null): string {
  if (!key) return "採点を始める前です。まず患者さんの全身を前と後ろから見ます";
  const m = key.match(/^(easi|pasi)\.(head|upper|trunk|lower)\.(\w+)$/);
  if (m) {
    const r = m[2] as RegionId;
    const where = `${REGION_LABEL[r]}（${REGION_PLAIN[r]}）`;
    if (m[3] === "area" || m[3] === "areaPct") return `${where}の病変の広がり（面積）を見ています`;
    return `${where}の${SIGN_NAME[m[3]] ?? m[3]}を観察して採点しています`;
  }
  if (key === "ad.iga") return "全身を見て、IGA（全体の重症度）を決めています";
  if (key === "ad.bsa" || key === "pso.bsa") return "全身の病変の広がり（BSA）を数えています";
  if (key === "pso.pga") return "PGA（全般評価）を決めています";
  if (key === "pn.count") return "全身の痒疹結節の数を数えています";
  if (/^(nrs|vas)\./.test(key)) return "かゆみの強さ（NRS・VAS）を患者さんに聞いています";
  if (/^itch\./.test(key)) return "かゆみスコアを患者さんに聞いています";
  return "入力しています";
}

// ------------------------------------------------------------------
// 採点後の「自分で確認するチェックリスト」
// 画面が入力から分かる項目（自動）と、看護師にしか分からない項目（自分でチェック）に分ける。
// ------------------------------------------------------------------
export type SelfCheckItem = { id: string; text: string; auto: boolean; ok: boolean; detail?: string; jump?: string };

export const MANUAL_CHECKS: { id: string; text: string }[] = [
  { id: "both", text: "体の前と後ろの両方を見た" },
  { id: "hidden", text: "服で隠れた部位（お尻・陰部・足の裏など）も、同意を得て見た（見ていない部位は未評価にした）" },
  { id: "light", text: "明るいところで、赤みの色を見た" },
  { id: "touch", text: "盛り上がり・厚みは、触って確かめた" },
  { id: "rules", text: "迷ったところは「迷ったときの決まり」に沿って決めた" },
];

export function selfChecks(c: CaseState): SelfCheckItem[] {
  const a = current(c);
  const m = a.marks;
  const p = nurseProgress(c);
  const ms = metricsFor(c);
  const items: SelfCheckItem[] = [];
  items.push({ id: "date", text: "評価日を入れた", auto: true, ok: !!a.date, jump: "eval-date" });
  if (c.disease === "ad" && ms.includes("iga")) items.push({ id: "iga", text: "IGA（全体の重症度）を選んだ", auto: true, ok: isNum(m["ad.iga"]), jump: "ad.iga" });
  if (p.index) {
    const states = REGION_IDS.map((r) => [r, regionState(p.index!, m, r)] as const);
    const left = states.filter(([, s]) => s !== "完了").map(([r]) => REGION_LABEL[r]);
    items.push({ id: "regions", text: `${p.index === "easi" ? "EASI" : "PASI"}の4部位すべてを見て入力した`, auto: true, ok: left.length === 0, detail: left.length ? `未完了：${left.join("・")}` : undefined, jump: p.tasks.find((t) => t.region)?.key });
  }
  const bsa = bsaNeed(c);
  if (bsa && (c.disease === "pso" || ms.includes("bsa"))) {
    const entered = isNum(m[bsa.key]);
    items.push({ id: "bsa", text: `BSAを入れた${bsa.required ? "（この記録では必須）" : "（任意）"}`, auto: true, ok: entered || !bsa.required, detail: entered ? undefined : "BSA未評価", jump: bsa.key });
    if (entered) items.push({ id: "bsaConflict", text: "皮疹ありの入力とBSA 0％が食い違っていない", auto: true, ok: !bsaConflict(c), jump: bsa.key });
  }
  const rv = scoreReview(c);
  if (rv.ready && p.index) items.push({ id: "review", text: "採点の見直しで、入力どうしの食い違いがない（あれば見直した）", auto: true, ok: rv.items.length === 0, detail: rv.items.length ? `${rv.items.length}件` : undefined, jump: rv.items[0]?.jump });
  items.push({ id: "unrated", text: "未評価の項目が残っていない（残すときは理由が分かるようにする）", auto: true, ok: p.tasks.length === 0, detail: p.tasks.length ? `残り${p.tasks.length}項目` : undefined, jump: p.tasks[0]?.key });
  for (const x of MANUAL_CHECKS) items.push({ id: x.id, text: x.text, auto: false, ok: !!a.selfCheck?.[x.id] });
  return items;
}

/** 画面上部に出す「次にすること」 */
export function nextStepText(p: Progress): { headline: string; button?: string } {
  if (p.complete) return { headline: "採点が完了しました。看護記録をコピーできます" };
  const t = p.tasks[0];
  if (!t) return { headline: p.warnings.join("、") };
  if (t.region && p.index) {
    const name = p.index === "easi" ? "EASI" : "PASI";
    return {
      headline: `${name}：4部位のうち${p.regionsDone}部位が完了。次は${REGION_LABEL[t.region]}です（${t.message}）`,
      button: `${REGION_LABEL[t.region]}の採点へ`,
    };
  }
  return { headline: t.message, button: `${t.label}へ` };
}


/** バイオスコア：スイッチ時に写す「初回導入時のスコア」の項目（3日間の項目は除く） */
export const firstMetrics = (c: CaseState): MetricId[] => metricsFor(c).filter((m) => !m.endsWith("3d") && m !== "igaPnS");

/** 初回導入時のスコアの状態：入力済み／不明／未入力 */
export function firstState(c: CaseState): "done" | "unknown" | "missing" {
  const f = firstAssessment(c);
  if (!f) return "missing";
  if (f.scoreUnknown) return "unknown";
  return firstMetrics(c).some((m) => f.manual?.[m] !== undefined) ? "done" : "missing";
}

function firstLines(c: CaseState): string[] {
  const f = firstAssessment(c);
  const drug = c.courses[0]?.drugId ? DRUG_BY_ID[c.courses[0].drugId]?.name : null;
  const st = firstState(c);
  return [
    "＜初回導入時のスコア（摘要欄に記載する値・院内運用）＞",
    `1剤目：${drug ?? "未入力"}　初回導入日：${c.courses[0]?.startDate || f?.date || "未入力"}`,
    st === "unknown"
      ? "スコア：不明（カルテ・紹介状に記録なし）"
      : st === "missing"
        ? "スコア：未入力"
        : firstMetrics(c)
            .map((m) => `${METRIC_LABEL[m]} ${showMetric(metricFor(m, f, c.age), m)}`)
            .join("・"),
    "＜今回（スイッチ時）のスコア＞",
  ];
}

// ------------------------------------------------------------------
const IGA_TEXT = ["消失", "ほぼ消失", "軽症", "中等症", "重症"];
const v = (m: Marks, k: string, unit = "") => (isNum(m[k]) ? `${fmt(m[k] as number)}${unit}` : "未評価");

function indexLines(prefix: "easi" | "pasi", m: Marks, age: number | null): string[] {
  const name = prefix === "easi" ? "EASI" : "PASI";
  const signs = prefix === "easi" ? EASI_SIGN_KEYS : PASI_SIGN_KEYS;
  const t = calcIndex(prefix, m, age);
  const lines = [
    t.total !== null
      ? `${name}：${fmt(t.total)}（${t.regions.map((r) => `${REGION_LABEL[r.region]}${fmt(r.score!)}`).join("・")}）`
      : `${name}：未確定（未評価の項目があるため合計は出していない）`,
  ];
  for (const r of t.regions) {
    const pct = m[`${prefix}.${r.region}.areaPct`];
    const area = `病変の割合${isNum(pct) ? `${fmt(pct)}%` : "（％未入力）"}→面積スコア${v(m, `${prefix}.${r.region}.area`)}`;
    const ss = m[`${prefix}.${r.region}.area`] === 0 ? "症状は採点不要" : signs.map((s) => `${SIGN_NAME[s].replace(/（.*/, "")}${v(m, `${prefix}.${r.region}.${s}`)}`).join("・");
    lines.push(`  ${REGION_LABEL[r.region]}：${area}、${ss} → ${r.status === "done" ? r.formula : "部位点 未確定"}`);
  }
  return lines;
}

function bsaLine(m: Marks, key: string, what: string): string {
  return isNum(m[key]) ? `BSA（全身を100％とした${what}の割合）：${fmt(m[key] as number)}%` : "BSA未評価";
}

function prevRecordLines(c: CaseState): string[] {
  const ms = metricsFor(c).filter((x) => ["easi", "headEasi", "iga", "bsa", "pasi", "psoBsa"].includes(x));
  const out: string[] = [];
  for (const a of c.assessments.filter((x) => x.tag === "経過評価" && !x.scoreUnknown)) {
    const vals = ms.map((x) => [x, metricFor(x, a, c.age)] as const).filter(([, v]) => v.status === "value");
    if (vals.length) out.push(`前回の値（カルテから・評価日 ${a.date || "未入力"}）：${vals.map(([x, v]) => `${METRIC_LABEL[x]} ${showMetric(v, x)}`).join("・")}`);
  }
  return out;
}

export function buildNurseRecord(c: CaseState): string {
  const a = current(c);
  const m = a.marks;
  const drugName = c.plan.drugId ? DRUG_BY_ID[c.plan.drugId]?.name : null;
  const drug = drugName ? `${drugName}${c.plan.spec ? `（${c.plan.spec}）` : ""}` : null;
  const p = nurseProgress(c);
  const lines = [
    "【看護師 観察・評価記録】",
    `評価日：${a.date || "未入力"}　評価者：${a.evaluator || "（　　　）"}`,
    `疾患：${c.disease ? { ad: "アトピー性皮膚炎", pn: "結節性痒疹", pso: "尋常性乾癬" }[c.disease] : "未選択"}　予定薬剤：${drug ?? "未選択"}　区分：${{ new: "新規導入", switch: "バイオスイッチ", continue: "継続投与・経過評価" }[c.entry]}`,
    `年齢：${c.age ?? "未入力"}歳${c.weight !== null ? `　体重：${c.weight}kg` : ""}`,
  ];
  const ms = metricsFor(c);
  if (c.entry === "switch") lines.push(...firstLines(c));
  if (c.disease === "ad") {
    if (ms.includes("iga")) lines.push(`IGA：${isNum(m["ad.iga"]) ? `${m["ad.iga"]}（${IGA_TEXT[m["ad.iga"] as number]}）` : "未評価"}`);
    if (ms.includes("easi")) lines.push(...indexLines("easi", m, c.age));
    if (ms.includes("bsa")) lines.push(bsaLine(m, "ad.bsa", "病変"));
    if (ms.includes("nrsMin3d")) {
      const useVas = [1, 2, 3].every((d) => isNum(m[`vas.d${d}`]));
      lines.push(useVas ? `そう痒VAS：2日前 ${v(m, "vas.d1")}・前日 ${v(m, "vas.d2")}・当日 ${v(m, "vas.d3")}` : `そう痒NRS：2日前 ${v(m, "nrs.d1")}・前日 ${v(m, "nrs.d2")}・当日 ${v(m, "nrs.d3")}`);
    }
    if (ms.includes("itchMin3d")) lines.push(`かゆみスコア：2日前 ${v(m, "itch.d1")}・前日 ${v(m, "itch.d2")}・当日 ${v(m, "itch.d3")}`);
  } else if (c.disease === "pn") {
    lines.push(`痒疹結節の数：${v(m, "pn.count", "個")}${isNum(m["pn.count"]) ? `（IGA PN-S ${igaPnS(m["pn.count"] as number)}）` : ""}`);
    lines.push(`かゆみNRS：${v(m, "nrs.itch")}　かゆみスコア：${v(m, "itch.score")}`);
  } else if (c.disease === "pso") {
    lines.push(...indexLines("pasi", m, c.age));
    lines.push(bsaLine(m, "pso.bsa", "皮疹"));
    lines.push(`PGA：${v(m, "pso.pga")}`);
  }
  const prevLines = prevRecordLines(c);
  if (prevLines.length) lines.push(...prevLines);
  if (p.warnings.length) lines.push(`要見直し：${p.warnings.join("、")}`);
  lines.push(p.tasks.length === 0 ? "未評価の項目：なし" : `未評価の項目：${p.tasks.map((t) => t.label).join("、")}`);
  const manual = MANUAL_CHECKS.filter((x) => a.selfCheck?.[x.id]);
  lines.push(`自己確認（看護師がチェック）：${MANUAL_CHECKS.length}項目中${manual.length}項目${manual.length < MANUAL_CHECKS.length ? `（未チェック：${MANUAL_CHECKS.filter((x) => !a.selfCheck?.[x.id]).map((x) => x.text.replace(/（.*）/, "")).join("、")}）` : ""}`);
  const rv = scoreReview(c);
  if (rv.ready) lines.push(rv.items.length ? `採点の見直し（入力どうしの食い違い）：${rv.items.map((x) => x.title).join("、")}` : "採点の見直し（入力どうしの食い違い）：なし");
  if (c.entry === "switch") lines.push(`※${SWITCH_MEMO.text.replace(/^院内の運用：/, "院内の目安：")}`);
  lines.push("※未評価の項目は0点として計算していない（0は観察して所見がなかったもの）");
  return lines.join("\n");
}

// ------------------------------------------------------------------
// 採点の見直し：入力どうしの食い違い（点数が正しいかの判定ではない）
// 採点が終わってから、ありえにくい組み合わせだけを知らせる。看護師が見直して、そのままでよければそのまま記録する。
// ------------------------------------------------------------------
export type ReviewItem = { id: string; title: string; detail: string; jump?: string };
export type ScoreReview = { ready: boolean; items: ReviewItem[] };

/** EASI の重症度の段階（Leshem 2015）：0 消失／0.1〜1 ほぼ消失／1.1〜7 軽症／7.1〜21 中等症／21.1〜50 重症／50.1〜 最重症 */
export function easiBand(x: number): number {
  if (x <= 0) return 0;
  if (x <= 1) return 1;
  if (x <= 7) return 2;
  if (x <= 21) return 3;
  if (x <= 50) return 4;
  return 5;
}
const EASI_BAND_NAME = ["消失", "ほぼ消失", "軽症", "中等症", "重症", "最重症"];
const IGA_NAME = ["消失", "ほぼ消失", "軽症", "中等症", "重症"];
/** 面積スコア → その部位の病変の割合（％）の範囲 */
const AREA_RANGE: [number, number][] = [[0, 0], [1, 9], [10, 29], [30, 49], [50, 69], [70, 89], [90, 100]];

export function scoreReview(c: CaseState): ScoreReview {
  const p = nurseProgress(c);
  if (!p.complete || !p.index) return { ready: p.complete, items: [] };
  const a = current(c);
  const m = a.marks;
  const prefix = p.index;
  const signs = prefix === "easi" ? EASI_SIGN_KEYS : PASI_SIGN_KEYS;
  const items: ReviewItem[] = [];

  // 1. 面積があるのに症状がすべて0（面積か症状のどちらかの見落とし）
  for (const r of REGION_IDS) {
    const area = m[`${prefix}.${r}.area`];
    if (isNum(area) && area > 0 && signs.every((s) => m[`${prefix}.${r}.${s}`] === 0))
      items.push({ id: `zero-${r}`, title: `${REGION_LABEL[r]}：病変があるのに症状がすべて0`, detail: `面積スコアが${area}なのに、症状が4つとも0です。病変がないなら面積を0に、あるなら症状を見直してください。`, jump: `${prefix}.${r}.erythema` });
  }

  // 2. IGA と EASI の重さが大きく離れている（2段階以上）
  const t = calcIndex(prefix, m, c.age);
  if (prefix === "easi" && t.total !== null && isNum(m["ad.iga"])) {
    const iga = m["ad.iga"] as number;
    const band = easiBand(t.total);
    const near = iga === 4 ? band >= 3 : Math.abs(band - iga) <= 1;
    if (!near)
      items.push({ id: "iga-easi", title: "IGAとEASIの重さが大きく離れている", detail: `IGAは${iga}（${IGA_NAME[iga]}）、EASIは${fmt(t.total)}（${EASI_BAND_NAME[band]}の目安）です。全体の印象（IGA）と部位ごとの点数のどちらかを見直してください。`, jump: "ad.iga" });
  }

  // 3. BSA と、部位ごとの面積スコアから考えられる範囲が合わない
  const n = bsaNeed(c);
  if (n && isNum(m[n.key])) {
    const w: Record<RegionId, number> = prefix === "easi" && c.age !== null && c.age <= 7 ? { head: 20, upper: 20, trunk: 30, lower: 30 } : { head: 10, upper: 20, trunk: 30, lower: 40 };
    let lo = 0;
    let hi = 0;
    for (const r of REGION_IDS) {
      const s = m[`${prefix}.${r}.area`] as number;
      lo += (AREA_RANGE[s][0] * w[r]) / 100;
      hi += (AREA_RANGE[s][1] * w[r]) / 100;
    }
    const bsa = m[n.key] as number;
    const margin = 5;
    if (bsa > 0 && (bsa < lo - margin || bsa > hi + margin))
      items.push({ id: "bsa-area", title: "BSAと部位ごとの面積が合わない", detail: `部位ごとの面積スコアから考えると、BSAはおよそ${Math.round(lo)}〜${Math.round(hi)}％です。入力は${fmt(bsa)}％です。BSAか面積のどちらかを見直してください。`, jump: n.key });
  }

  // 4. 前回から大きく変わった（半分以下・2倍以上）
  const metric: MetricId = prefix === "easi" ? "easi" : "pasi";
  const prev = previousPoints(c, metric)[0];
  if (t.total !== null && prev && prev.value >= 4 && (t.total <= prev.value / 2 || t.total >= prev.value * 2))
    items.push({ id: "prev", title: `前回から${prefix === "easi" ? "EASI" : "PASI"}が大きく変わった`, detail: `前回${prev.date ? `（${prev.date}）` : ""}は${fmt(prev.value)}、今回は${fmt(t.total)}です。治療で変わることもあります。部位の見落としや付け間違いがないかだけ確かめてください。` });

  return { ready: true, items };
}
