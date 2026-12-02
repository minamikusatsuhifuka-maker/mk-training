// バイオスコア：1人分の症例データ（患者名・IDは持たない）と、投与前・請求前チェック、コピー用の文章
// 初回導入時・各切替時・現在の情報は別々に持ち、上書きしない。

import {
  EVENT_LABEL,
  METRIC_LABEL,
  METRIC_UNIT,
  REGION_LABEL,
  addDays,
  calcIndex,
  classifyEvent,
  compare,
  daysBetween,
  fmt,
  metricOf,
  type DiseaseId,
  type EventType,
  type Marks,
  type MetricId,
  type MetricValue,
} from "@/lib/bioscore/engine";
import { DRUG_BY_ID, SOURCES, eligibility, indicationOf, regimenFor, type Fact } from "@/data/bioscore/drugs";

export type Assessment = {
  id: string;
  date: string;
  /** 何のときの評価か */
  tag: "初回導入時" | "切替時" | "経過評価" | "今回";
  /** どの治療（courses の id）の開始時か */
  courseId?: string;
  marks: Marks;
  /** カルテから写した合計値だけの記録 */
  manual?: Partial<Record<MetricId, number>>;
  scoreUnknown?: boolean;
  finalized?: boolean;
  evaluator?: string;
  /** 採点後の「自分で確認するチェックリスト」で、看護師が自分でチェックした項目 */
  selfCheck?: Record<string, boolean>;
};

export type Course = {
  id: string;
  drugId: string;
  spec: string;
  initialMg: number | null;
  maintMg: number | null;
  intervalWeeks: number | null;
  startDate: string;
  lastDoseDate: string;
  paused: boolean;
  reasons: string[];
  reasonText: string;
  doctorNote: string;
};

export type LabState = "" | "done" | "planned" | "na";

export type CaseState = {
  entry: "new" | "switch" | "continue";
  disease: DiseaseId | null;
  diagnosis: string;
  age: number | null;
  weight: number | null;
  firstBioDate: string;
  courses: Course[];
  assessments: Assessment[];
  plan: {
    drugId: string | null;
    spec: string;
    initialMg: number | null;
    maintMg: number | null;
    intervalWeeks: number | null;
    plannedStart: string;
    route: "out" | "in" | null;
  };
  switchReasons: string[];
  switchReasonText: string;
  residual: string;
  doctorConfirm: string;
  prior: { topical: string; topicalWeeks: number | null; oral: string; oralWeeks: number | null; shortReason: string; priorReq: string };
  doctorReq: string;
  facilityChecked: boolean;
  inadequateReason: string;
  concomitant: string;
  labs: Record<string, LabState>;
  labDates: Record<string, string>;
  karteDone: Record<string, boolean>;
};

export const SWITCH_REASON_OPTIONS = ["効果不十分", "効果減弱", "副作用", "残存症状（かゆみ・顔面など）", "通院・注射間隔の希望", "自己注射／院内注射の希望", "費用", "その他"];

export function newAssessment(tag: Assessment["tag"], date = ""): Assessment {
  return { id: `a${Math.random().toString(36).slice(2, 9)}`, date, tag, marks: {} };
}
export function newCourse(drugId = ""): Course {
  return { id: `c${Math.random().toString(36).slice(2, 9)}`, drugId, spec: "", initialMg: null, maintMg: null, intervalWeeks: null, startDate: "", lastDoseDate: "", paused: false, reasons: [], reasonText: "", doctorNote: "" };
}

export function emptyCase(entry: CaseState["entry"] = "new"): CaseState {
  return {
    entry,
    disease: null,
    diagnosis: "",
    age: null,
    weight: null,
    firstBioDate: "",
    courses: [],
    assessments: [newAssessment("今回")],
    plan: { drugId: null, spec: "", initialMg: null, maintMg: null, intervalWeeks: null, plannedStart: "", route: null },
    switchReasons: [],
    switchReasonText: "",
    residual: "",
    doctorConfirm: "",
    prior: { topical: "", topicalWeeks: null, oral: "", oralWeeks: null, shortReason: "", priorReq: "" },
    doctorReq: "",
    facilityChecked: false,
    inadequateReason: "",
    concomitant: "",
    labs: {},
    labDates: {},
    karteDone: {},
  };
}

export const current = (c: CaseState) => c.assessments.find((a) => a.tag === "今回")!;
export const eventOf = (c: CaseState): EventType | null => classifyEvent(c.courses, c.plan.drugId);

/** 初回導入時の評価（1剤目の開始時） */
export function firstAssessment(c: CaseState): Assessment | null {
  const first = c.courses[0];
  if (!first) return null;
  return c.assessments.find((a) => a.courseId === first.id && a.tag === "初回導入時") ?? null;
}
/** 前回切替時の評価（いちばん新しい治療の開始時。1剤目しかないときは null） */
export function lastSwitchAssessment(c: CaseState): Assessment | null {
  if (c.courses.length < 2) return null;
  const last = c.courses[c.courses.length - 1];
  return c.assessments.find((a) => a.courseId === last.id) ?? null;
}

export const metricFor = (id: MetricId, a: Assessment | null, age: number | null): MetricValue =>
  a ? metricOf(id, { marks: a.marks, manual: a.manual, scoreUnknown: a.scoreUnknown, age }) : { status: "unknown" };

export function showMetric(v: MetricValue, id?: MetricId): string {
  if (v.status === "value") return `${fmt(v.value)}${id ? METRIC_UNIT[id] ?? "" : ""}`;
  return v.status === "doctor" ? "医師確認" : v.status === "unknown" ? "不明" : "未評価";
}

// ------------------------------------------------------------------
// チェック
// ------------------------------------------------------------------
export type CheckStatus = "ok" | "missing" | "mismatch" | "confirm";
export type CheckItem = { id: string; group: "投与前" | "請求前"; label: string; status: CheckStatus; detail: string; who?: string };

const DIAG_WORD: Record<DiseaseId, string[]> = { ad: ["アトピー"], pn: ["痒疹"], pso: ["乾癬"] };

export function buildChecks(c: CaseState): CheckItem[] {
  const out: CheckItem[] = [];
  const add = (i: Omit<CheckItem, "id">) => out.push({ ...i, id: `k${out.length}` });
  const ind = indicationOf(c.plan.drugId, c.disease);
  const drug = c.plan.drugId ? DRUG_BY_ID[c.plan.drugId] : null;
  const ev = eventOf(c);
  const cur = current(c);

  // 傷病名と適応
  if (!c.diagnosis.trim()) add({ group: "請求前", label: "傷病名", status: "missing", detail: "傷病名が未入力" });
  else if (c.disease && !DIAG_WORD[c.disease].some((w) => c.diagnosis.includes(w)))
    add({ group: "請求前", label: "傷病名と疾患の整合", status: "mismatch", detail: `傷病名「${c.diagnosis}」と選んだ疾患が一致しない` });
  else add({ group: "請求前", label: "傷病名", status: "ok", detail: c.diagnosis });

  if (!drug) {
    add({ group: "投与前", label: "薬剤", status: "missing", detail: "予定薬剤が未選択" });
    return out;
  }
  if (!ind) {
    add({ group: "投与前", label: "薬剤と疾患の適応", status: "mismatch", detail: `${drug.name}には選んだ疾患の適応が登録されていない` });
    return out;
  }
  add({ group: "投与前", label: "薬剤と疾患の適応", status: ind.ageStatus === "確認済" ? "ok" : "confirm", detail: `${drug.name}：${ind.label}`, who: ind.ageStatus === "確認済" ? undefined : ind.ageStatus });

  // 年齢・体重
  const el = eligibility(ind, c.age, c.weight);
  add({ group: "投与前", label: "年齢・体重", status: !el.ok ? "mismatch" : el.warn ? "confirm" : "ok", detail: el.reason ?? el.warn ?? `${c.age}歳${c.weight !== null ? `・${c.weight}kg` : ""}（対象：${ind.ageText}）` });

  // 規格・投与量・間隔
  const reg = regimenFor(ind, c.age, c.weight);
  if (!c.plan.spec) add({ group: "投与前", label: "規格", status: "missing", detail: "規格が未選択" });
  else if (!ind.specs.includes(c.plan.spec)) add({ group: "投与前", label: "規格", status: "mismatch", detail: `${c.plan.spec}は${drug.name}（${ind.label}）の規格にない` });
  else if (reg && !reg.spec.split("／").some((s) => c.plan.spec.includes(s.replace(/シリンジ|ペン/g, "")))) add({ group: "投与前", label: "規格", status: "confirm", detail: `この年齢・体重の目安は ${reg.spec}`, who: "医師確認" });
  else add({ group: "投与前", label: "規格", status: "ok", detail: c.plan.spec });
  if (c.plan.initialMg === null || c.plan.maintMg === null || c.plan.intervalWeeks === null)
    add({ group: "投与前", label: "投与量・投与間隔", status: "missing", detail: "初回量・維持量・間隔のどれかが未入力" });
  else if (!reg) add({ group: "投与前", label: "投与量・投与間隔", status: "confirm", detail: "この年齢・体重に当てはまる用法を判定できない", who: "医師確認" });
  else {
    const okDose =
      (ev === "continue" || c.plan.initialMg === reg.initialMg) &&
      c.plan.maintMg === reg.maintMg &&
      (c.plan.intervalWeeks === reg.intervalWeeks || ind.regimens.some((r) => r.maintMg === c.plan.maintMg && r.intervalWeeks === c.plan.intervalWeeks && r.status === "確認済"));
    add({
      group: "投与前",
      label: "投与量・投与間隔",
      status: reg.status !== "確認済" ? "confirm" : okDose ? "ok" : "mismatch",
      detail: okDose ? reg.text : `入力：初回${c.plan.initialMg}mg・維持${c.plan.maintMg}mg・${c.plan.intervalWeeks}週ごと／用法：${reg.text}`,
      who: reg.status !== "確認済" ? reg.status : undefined,
    });
  }

  // 施設・医師要件
  add({ group: "請求前", label: "施設要件", status: c.facilityChecked ? "ok" : "confirm", detail: c.facilityChecked ? "医事で確認済み" : "施設要件を医事で確認", who: "医事確認" });
  if (ind.doctorReq.options.length)
    add({ group: "請求前", label: "医師要件の区分", status: c.doctorReq ? "ok" : "missing", detail: c.doctorReq || "区分が未選択" });
  else add({ group: "請求前", label: "医師要件の区分", status: "confirm", detail: ind.doctorReq.fact.text, who: ind.doctorReq.fact.status });

  // 前治療
  if (ev === "new" || ev === "switch" || ev === "reswitch") {
    const isNemo = c.plan.drugId?.startsWith("mitchga") && c.disease === "ad";
    if (!c.prior.topical) add({ group: "投与前", label: "前治療（外用）", status: "missing", detail: "外用薬の内容が未入力" });
    else {
      const need = isNemo ? 4 : c.disease === "ad" ? 26 : 0;
      const w = c.prior.topicalWeeks;
      if (need && (w === null || w < need) && !c.prior.shortReason)
        add({ group: "投与前", label: "前治療（外用）の期間", status: "mismatch", detail: `${w ?? "?"}週。必要な期間（${isNemo ? "4週" : "直近6か月"}）に足りず、理由も未入力` });
      else add({ group: "投与前", label: "前治療（外用）", status: "ok", detail: `${c.prior.topical} ${w ?? "?"}週${c.prior.shortReason ? `（${c.prior.shortReason}）` : ""}` });
    }
    if (isNemo) {
      const w = c.prior.oralWeeks;
      if (!c.prior.oral) add({ group: "投与前", label: "前治療（内服）", status: "missing", detail: "抗ヒスタミン薬・抗アレルギー薬の内服が未入力" });
      else if ((w === null || w < 2) && !c.prior.shortReason) add({ group: "投与前", label: "前治療（内服）の期間", status: "mismatch", detail: `${w ?? "?"}週。2週に足りず、理由も未入力` });
      else add({ group: "投与前", label: "前治療（内服）", status: "ok", detail: `${c.prior.oral} ${w ?? "?"}週` });
    }
    if (ind.priorTx.length && ind.priorTx[0].status === "確認済" && c.disease === "ad" && !isNemo)
      add({ group: "請求前", label: "前治療要件の区分", status: c.prior.priorReq ? "ok" : "missing", detail: c.prior.priorReq || "区分（ア・イ・ウ）が未選択" });
  }

  // 効果不十分などの理由
  if (ev === "new") add({ group: "投与前", label: "既存治療で効果不十分の内容", status: c.inadequateReason ? "ok" : "missing", detail: c.inadequateReason || "未入力" });
  if (ev === "switch" || ev === "reswitch")
    add({ group: "投与前", label: "切替理由", status: c.switchReasons.length || c.switchReasonText ? "ok" : "missing", detail: [...c.switchReasons, c.switchReasonText].filter(Boolean).join("、") || "未入力" });

  // スコアと評価日
  if (!cur.date) add({ group: "請求前", label: "今回の評価日", status: "missing", detail: "評価日が未入力" });
  else if (c.plan.plannedStart && daysBetween(cur.date, c.plan.plannedStart)! < 0)
    add({ group: "請求前", label: "評価日と開始予定日", status: "mismatch", detail: `評価日 ${cur.date} が開始予定日 ${c.plan.plannedStart} より後` });
  else add({ group: "請求前", label: "今回の評価日", status: "ok", detail: cur.date });
  for (const m of ind.requiredMetrics) {
    const v = metricFor(m, cur, c.age);
    if (m === "vasMin3d") continue; // NRSとどちらか
    if (m === "nrsMin3d") {
      const vas = metricFor("vasMin3d", cur, c.age);
      if (v.status !== "value" && vas.status !== "value") add({ group: "請求前", label: "そう痒NRS/VAS（3日間）", status: v.status === "doctor" ? "confirm" : "missing", detail: "3日間すべての値が必要" });
      else add({ group: "請求前", label: "そう痒NRS/VAS（3日間）", status: "ok", detail: v.status === "value" ? `NRS最小 ${fmt(v.value)}` : `VAS最小 ${showMetric(vas)}` });
      continue;
    }
    add({
      group: "請求前",
      label: METRIC_LABEL[m],
      status: v.status === "value" ? "ok" : v.status === "doctor" ? "confirm" : "missing",
      detail: v.status === "value" ? showMetric(v, m) : v.status === "doctor" ? "医師確認が必要" : "未評価",
      who: v.status === "doctor" ? "医師確認" : undefined,
    });
  }
  if (ind.requiredMetrics.some((m) => m.endsWith("3d"))) {
    if (!c.plan.plannedStart) add({ group: "請求前", label: "3日間のかゆみ評価の日付", status: "missing", detail: "開始予定日がないため3日間（2日前〜当日）を決められない" });
    else add({ group: "請求前", label: "3日間のかゆみ評価の日付", status: "ok", detail: `${addDays(c.plan.plannedStart, -2)}・${addDays(c.plan.plannedStart, -1)}・${c.plan.plannedStart}` });
  }

  // 検査・安全性
  for (const l of ind.labs) {
    const s = c.labs[l.name] ?? "";
    if (l.status !== "確認済") add({ group: "投与前", label: l.name, status: "confirm", detail: l.when, who: l.status });
    else if (s === "") add({ group: "投与前", label: l.name, status: "missing", detail: "実施・予定・対象外のどれかを選ぶ（自動では記載しない）" });
    else add({ group: "投与前", label: l.name, status: s === "planned" ? "confirm" : "ok", detail: s === "done" ? `実施済 ${c.labDates[l.name] || "（日付未入力）"}` : s === "planned" ? "予定（結果確認前）" : "対象外（理由をカルテに）", who: s === "planned" ? "医師確認" : undefined });
  }

  // 投与間隔・併用薬
  const prev = c.courses[c.courses.length - 1];
  if (prev && c.plan.plannedStart) {
    if (!prev.lastDoseDate) add({ group: "投与前", label: "前薬の最終投与日", status: "missing", detail: `${DRUG_BY_ID[prev.drugId]?.name ?? prev.drugId}の最終投与日が未入力` });
    else {
      const gap = daysBetween(prev.lastDoseDate, c.plan.plannedStart)!;
      if (gap < 0) add({ group: "投与前", label: "前薬の最終投与日と開始予定日", status: "mismatch", detail: `開始予定日が最終投与日より ${-gap}日前` });
      else if (ev === "continue" && prev.intervalWeeks && Math.abs(gap - prev.intervalWeeks * 7) > 3)
        add({ group: "投与前", label: "投与間隔", status: "confirm", detail: `前回から${gap}日（予定は${prev.intervalWeeks * 7}日）`, who: "医師確認" });
      else add({ group: "投与前", label: "前薬の最終投与日", status: "ok", detail: `${prev.lastDoseDate}（開始予定まで${gap}日）` });
    }
  }
  if (c.courses.some((x, i) => i < c.courses.length - 1 && !x.startDate) || c.courses.some((x) => !x.startDate))
    add({ group: "請求前", label: "治療歴の開始日", status: "missing", detail: "開始日が未入力の治療がある" });
  const dateOrder = c.courses.every((x, i) => i === 0 || !x.startDate || !c.courses[i - 1].startDate || x.startDate >= c.courses[i - 1].startDate);
  if (!dateOrder) add({ group: "請求前", label: "治療歴の日付の順番", status: "mismatch", detail: "後の治療の開始日が前の治療より早い" });
  if (c.firstBioDate && c.courses[0]?.startDate && c.firstBioDate !== c.courses[0].startDate)
    add({ group: "請求前", label: "初回導入日", status: "mismatch", detail: `初回導入日 ${c.firstBioDate} と1剤目の開始日 ${c.courses[0].startDate} が違う` });
  if (c.concomitant.trim()) add({ group: "投与前", label: "併用薬", status: "confirm", detail: `${c.concomitant}（生物学的製剤・JAK阻害薬との併用は医師確認）`, who: "医師確認" });

  // スイッチ
  if (ev === "switch" || ev === "reswitch") {
    const f = firstAssessment(c);
    add({
      group: "請求前",
      label: "初回導入時のスコア",
      status: !f || f.scoreUnknown ? "confirm" : "ok",
      detail: !f || f.scoreUnknown ? "初回導入時のスコアが不明。摘要欄に書くため、カルテ・紹介状で確認する" : `${f.date} の記録あり（摘要欄にはこの値を記載：院内運用）`,
      who: !f || f.scoreUnknown ? "カルテ・紹介状で確認" : undefined,
    });
  }
  if (ev === "resume") add({ group: "投与前", label: "一時中止後の再開", status: "confirm", detail: "再開時に必要なスコア・前治療要件は医師・医事で確認（アドトラーザは再燃後の再開で前治療要件②不要の記載あり）", who: "医事確認" });

  // カルテ・摘要欄・コード
  for (const k of ind.karte) add({ group: "請求前", label: `カルテ：${k}`, status: c.karteDone[k] ? "ok" : "missing", detail: c.karteDone[k] ? "記載済み" : "カルテへの記載を確認" });
  const adult = (c.age ?? 0) >= 18;
  const receiptApplies = (t: string) => !(adult && t.includes("小児")) && !(t.startsWith("継続投与時") && ev !== "continue" && ev !== "resume");
  for (const r of ind.receipt.filter((x) => receiptApplies(x.text))) add({ group: "請求前", label: `摘要欄：${r.text}`, status: r.status === "確認済" ? "ok" : "confirm", detail: r.status === "確認済" ? "下の摘要欄用文章に反映" : "公式資料で未確認", who: r.status === "確認済" ? undefined : r.status });
  add({ group: "請求前", label: "レセプトコメントコード", status: "confirm", detail: ind.commentCode.text, who: ind.commentCode.status });
  if (drug.legacy) add({ group: "投与前", label: "登録内容", status: "confirm", detail: "既存アプリの登録内容のみ。バイオスコア用の公式資料確認がまだ", who: "公式資料確認" });
  return out;
}

// ------------------------------------------------------------------
// コピー用の文章
// ------------------------------------------------------------------
function scoreLines(c: CaseState, a: Assessment | null, metrics: MetricId[]): string[] {
  if (!a) return ["記録なし"];
  if (a.scoreUnknown) return [`${a.tag}：スコア不明`];
  return metrics.filter((m) => m !== "vasMin3d" || metricFor(m, a, c.age).status === "value").map((m) => `${METRIC_LABEL[m]}：${showMetric(metricFor(m, a, c.age), m)}`);
}

function easiDetail(c: CaseState, a: Assessment): string[] {
  if (c.disease === "pn" || a.manual) return [];
  const prefix = c.disease === "pso" ? "pasi" : "easi";
  const t = calcIndex(prefix, a.marks, c.age);
  return t.regions.map((r) => `  ${REGION_LABEL[r.region]}：${r.formula}${r.status === "done" ? "" : r.status === "doctor" ? "（医師確認）" : "（未評価あり）"}`);
}

function unresolved(c: CaseState): string[] {
  return buildChecks(c)
    .filter((x) => x.status !== "ok")
    .map((x) => `・${x.label}：${x.detail}${x.who ? `【${x.who}】` : ""}`);
}

function header(c: CaseState): string[] {
  const drug = c.plan.drugId ? DRUG_BY_ID[c.plan.drugId] : null;
  const ev = eventOf(c);
  return [
    `疾患：${c.disease ? { ad: "アトピー性皮膚炎", pn: "結節性痒疹", pso: "尋常性乾癬" }[c.disease] : "未選択"}　傷病名：${c.diagnosis || "未入力"}`,
    `年齢：${c.age ?? "未入力"}歳${c.weight !== null ? `　体重：${c.weight}kg` : ""}`,
    `区分：${ev ? EVENT_LABEL[ev] : "未判定"}　予定薬剤：${drug?.name ?? "未選択"} ${c.plan.spec || ""}`,
    `投与量：初回${c.plan.initialMg ?? "?"}mg／維持${c.plan.maintMg ?? "?"}mg／${c.plan.intervalWeeks ?? "?"}週ごと　開始予定日：${c.plan.plannedStart || "未入力"}　${c.plan.route === "in" ? "院内注射" : c.plan.route === "out" ? "院外処方" : ""}`,
  ];
}

function historyLines(c: CaseState): string[] {
  if (!c.courses.length) return ["生物学的製剤の使用歴：なし"];
  const lines = [`生物学的製剤の初回導入日：${c.firstBioDate || c.courses[0].startDate || "未入力"}`];
  c.courses.forEach((x, i) => {
    const a = c.assessments.find((s) => s.courseId === x.id);
    lines.push(
      `${i + 1}剤目：${DRUG_BY_ID[x.drugId]?.name ?? (x.drugId || "未選択")} ${x.spec}／開始 ${x.startDate || "未入力"}／最終投与 ${x.lastDoseDate || "未入力"}${x.paused ? "（一時中止中）" : ""}${
        x.reasons.length || x.reasonText ? `／変更理由：${[...x.reasons, x.reasonText].filter(Boolean).join("、")}` : ""
      }`,
    );
    if (a) lines.push(`　開始時の評価（${a.date || "日付未入力"}）：${a.scoreUnknown ? "スコア不明" : scoreLines(c, a, metricsFor(c)).join("、")}`);
  });
  return lines;
}

export function metricsFor(c: CaseState): MetricId[] {
  const ind = indicationOf(c.plan.drugId, c.disease);
  if (ind) return ind.requiredMetrics;
  return c.disease === "pso" ? ["pasi", "psoBsa", "pga"] : c.disease === "pn" ? ["pnCount", "igaPnS", "nrs", "itch"] : ["iga", "easi", "headEasi", "bsa"];
}

export type Outputs = { nurse: string; doctor: string; karte: string; receipt: string; office: string };

export function buildOutputs(c: CaseState): Outputs {
  const cur = current(c);
  const ind = indicationOf(c.plan.drugId, c.disease);
  const drug = c.plan.drugId ? DRUG_BY_ID[c.plan.drugId] : null;
  const ev = eventOf(c);
  const ms = metricsFor(c);
  const pending = unresolved(c);
  const pendingBlock = pending.length ? ["＜未入力・未確認＞", ...pending] : ["＜未入力・未確認＞なし"];

  const nurse = [
    `【看護師 観察・評価記録】評価日：${cur.date || "未入力"}`,
    ...scoreLines(c, cur, ms),
    ...easiDetail(c, cur),
    c.disease === "pso" ? "" : "",
    "※未評価・医師確認の項目は0点として計算していない",
    "評価者：看護師（　　　）",
  ]
    .filter(Boolean)
    .join("\n");

  const compareRows = ind && cur.finalized ? compare(ind.criteria, { marks: cur.marks, manual: cur.manual, scoreUnknown: cur.scoreUnknown, age: c.age }) : [];
  const doctor = [
    "【医師確認用まとめ】",
    ...header(c),
    "＜今回のスコア＞",
    ...scoreLines(c, cur, ms),
    "＜治療歴＞",
    ...historyLines(c),
    ...(ev === "switch" || ev === "reswitch" ? [`切替理由：${[...c.switchReasons, c.switchReasonText].filter(Boolean).join("、") || "未入力"}`, `残存症状：${c.residual || "未入力"}`] : []),
    "＜数値基準との比較（数値の位置関係のみ。投与・算定の可否は医師・医事が判断）＞",
    ...(cur.finalized ? (compareRows.length ? compareRows.map((r) => `${r.criterion.label}：${showMetric(r.value, r.criterion.metric)} → ${{ meets: "満たす", below: "下回る", unrated: "未評価", doctor: "医師確認", exception: "例外規定の確認", unknown: "不明" }[r.status]}`) : ["比較できる数値基準なし（公式資料確認）"]) : ["採点が確定していないため比較なし"]),
    ...pendingBlock,
    "医師確認：（　　　）",
  ].join("\n");

  const karte = [
    `【バイオ製剤 ${ev ? EVENT_LABEL[ev] : ""} 記録】`,
    ...header(c),
    `評価日：${cur.date || "未入力"}`,
    ...scoreLines(c, cur, ms),
    ...(c.prior.topical ? [`前治療：外用 ${c.prior.topical} ${c.prior.topicalWeeks ?? "?"}週${c.prior.oral ? `／内服 ${c.prior.oral} ${c.prior.oralWeeks ?? "?"}週` : ""}${c.prior.shortReason ? `（${c.prior.shortReason}）` : ""}`] : []),
    ...(c.inadequateReason ? [`既存治療で効果不十分の内容：${c.inadequateReason}`] : []),
    ...historyLines(c),
    ...(ind ? ind.labs.filter((l) => c.labs[l.name] === "done").map((l) => `${l.name}：実施 ${c.labDates[l.name] || "（日付未入力）"}`) : []),
    ...(c.doctorConfirm ? [`医師確認内容：${c.doctorConfirm}`] : []),
  ].join("\n");

  const receipt: string[] = [`【レセプト摘要欄（案）】${drug?.name ?? ""}`];
  // スイッチ時は初回導入時（1剤目の投与前）のスコアを記載する（院内運用 2026-12-02）
  const first0 = firstAssessment(c);
  const useFirst = (ev === "switch" || ev === "reswitch") && !!first0 && !first0.scoreUnknown;
  const sa = useFirst ? first0! : cur;
  if (useFirst) receipt.push(`※スイッチのため、初回導入時（${first0!.date || "日付未入力"}）のスコアを記載（院内運用）`);
  if (ind) {
    if (c.doctorReq) receipt.push(c.doctorReq.replace(/（.*$/, ""));
    if (c.prior.priorReq) receipt.push(c.prior.priorReq.replace(/（.*$/, ""));
    if (c.plan.drugId?.startsWith("mitchga") && c.disease === "ad") {
      receipt.push(`外用薬の治療期間：${c.prior.topicalWeeks ?? "未入力"}週${c.prior.topicalWeeks !== null && c.prior.topicalWeeks < 4 ? `（理由：${c.prior.shortReason || "未入力"}）` : ""}`);
      if ((c.age ?? 0) >= 6) receipt.push(`内服薬の治療期間：${c.prior.oralWeeks ?? "未入力"}週`);
      const days = c.plan.plannedStart ? [-2, -1, 0].map((d) => addDays(c.plan.plannedStart, d)) : ["2日前", "前日", "当日"];
      if ((c.age ?? 0) >= 13) {
        const useVas = [1, 2, 3].every((d) => typeof cur.marks[`vas.d${d}`] === "number");
        receipt.push(`${useVas ? "そう痒VAS" : "そう痒NRS"}：${[1, 2, 3].map((d, i) => `${days[i]} ${showVal(cur.marks[`${useVas ? "vas" : "nrs"}.d${d}`])}`).join("、")}`);
      }
      receipt.push(`かゆみスコア：${[1, 2, 3].map((d, i) => `${days[i]} ${showVal(cur.marks[`itch.d${d}`])}`).join("、")}`);
      receipt.push(`EASIスコア：${showMetric(metricFor("easi", sa, c.age))}`);
    } else if (ind.receipt.some((r) => r.text.includes("IGA"))) {
      receipt.push(`IGA：${showMetric(metricFor("iga", sa, c.age))}`);
      const e = metricFor("easi", sa, c.age);
      const h = metricFor("headEasi", sa, c.age);
      receipt.push(`EASI：${showMetric(e)}（頭頸部EASI：${showMetric(h)}）`);
      receipt.push(`体表面積に占める病変の割合：${showMetric(metricFor("bsa", sa, c.age), "bsa")}`);
      if ((c.age ?? 99) < 18 && c.weight !== null) receipt.push(`体重：${c.weight}kg`);
    }
    receipt.push(`評価日：${sa.date || "未入力"}`);
    const unconfirmed = ind.receipt.filter((r) => r.status !== "確認済");
    if (unconfirmed.length) receipt.push(...unconfirmed.map((r) => `【${r.status}】${r.text}`));
    receipt.push(`【${ind.commentCode.status}】コメントコード`);
  }
  receipt.push("※未評価・未確認の項目は自動で記載していない。返戻・査定がないことを保証するものではない");

  const office = [
    "【医事スタッフ向け確認事項】",
    ...header(c),
    `区分：${ev ? EVENT_LABEL[ev] : "未判定"}`,
    ...buildChecks(c)
      .filter((x) => x.group === "請求前")
      .map((x) => `${{ ok: "✔", missing: "□未入力", mismatch: "⚠不一致", confirm: "？要確認" }[x.status]} ${x.label}：${x.detail}${x.who ? `【${x.who}】` : ""}`),
    ...(ind ? [`資料：${[...new Set(ind.receipt.map((r) => r.src).filter(Boolean))].map((s) => `${SOURCES[s!].title}（${SOURCES[s!].revised ?? ""}）`).join("／") || "なし"}`] : []),
  ].join("\n");

  return { nurse, doctor, karte, receipt: receipt.join("\n"), office };
}

function showVal(v: unknown): string {
  return typeof v === "number" ? fmt(v) : v === "doctor" ? "医師確認" : "未評価";
}

export const factLabel = (f: Fact) => f.status;
