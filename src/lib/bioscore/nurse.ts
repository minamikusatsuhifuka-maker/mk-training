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
import { DRUG_BY_ID, SWITCH_MEMO } from "@/data/bioscore/drugs";
import { current, firstAssessment, metricFor, metricsFor, showMetric, type CaseState } from "@/lib/bioscore/case";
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
    if (need("bsa")) one("ad.bsa", "BSA（全身の病変の割合）", "BSA（全身を100％とした病変の割合）を入力してください");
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
    one("pso.bsa", "BSA（全身の皮疹の割合）", "BSA（全身を100％とした皮疹の割合）を入力してください");
    one("pso.pga", "PGA", "PGA（全般評価）を選んでください");
  }
  return { tasks, regionsDone, index, complete: tasks.length === 0 && !!c.disease };
}

/** 画面上部に出す「次にすること」 */
export function nextStepText(p: Progress): { headline: string; button?: string } {
  if (p.complete) return { headline: "採点が完了しました。看護記録をコピーできます" };
  const t = p.tasks[0];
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

export function buildNurseRecord(c: CaseState): string {
  const a = current(c);
  const m = a.marks;
  const drug = c.plan.drugId ? DRUG_BY_ID[c.plan.drugId]?.name : null;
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
    if (ms.includes("bsa")) lines.push(`BSA（全身の病変の割合）：${v(m, "ad.bsa", "%")}`);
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
    lines.push(`BSA（全身の皮疹の割合）：${v(m, "pso.bsa", "%")}　PGA：${v(m, "pso.pga")}`);
  }
  lines.push(p.complete ? "未評価の項目：なし" : `未評価の項目：${p.tasks.map((t) => t.label).join("、")}`);
  if (c.entry === "switch") lines.push(`※${SWITCH_MEMO.text.replace(/^院内の運用：/, "院内の目安：")}`);
  lines.push("※未評価の項目は0点として計算していない（0は観察して所見がなかったもの）");
  return lines.join("\n");
}
