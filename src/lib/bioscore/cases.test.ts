// バイオスコア：計算と判定の自動テスト（架空症例10パターン）
// 実行：esbuild などで束ねて node で実行する（例は PR の説明を参照）。実在の患者データは使わない。

import assert from "node:assert/strict";
import { calcIndex, classifyEvent, compare, change, areaScoreFromPct, metricOf, type Marks } from "@/lib/bioscore/engine";
import { buildChecks, buildOutputs, emptyCase, newAssessment, newCourse, current, eventOf, type CaseState } from "@/lib/bioscore/case";
import { indicationOf } from "@/data/bioscore/drugs";
import { approvedFor, photoIssues, type TeachingImage } from "@/data/bioscore/photos";
import { BSA_CONFLICT_TEXT, scoreReview, selfChecks, MANUAL_CHECKS, bsaNeed, buildNurseRecord, nextAction, nextStepText, nurseProgress, regionState, sanitizeCase } from "@/lib/bioscore/nurse";
import { EASI_BANDS, bandOf } from "@/components/bioscore/ScoreBar";

type T = { name: string; fn: () => void };
const tests: T[] = [];
const test = (name: string, fn: () => void) => tests.push({ name, fn });

/** 指定した4部位の EASI 入力を作る */
function easiMarks(r: Record<"head" | "upper" | "trunk" | "lower", [number, number, number, number, number]>): Marks {
  const m: Marks = {};
  for (const [region, [e, p, x, l, a]] of Object.entries(r)) {
    m[`easi.${region}.erythema`] = e;
    m[`easi.${region}.papule`] = p;
    m[`easi.${region}.excoriation`] = x;
    m[`easi.${region}.lichen`] = l;
    m[`easi.${region}.area`] = a;
  }
  return m;
}

// ご提示のテスト値
const TEST_1875 = easiMarks({
  head: [1, 1, 1, 1, 3],
  trunk: [1.5, 1.5, 2, 1.5, 3],
  upper: [1.5, 1.5, 2, 1.5, 3],
  lower: [1.5, 1.5, 2, 1.5, 3],
});

function adCase(over: Partial<CaseState> = {}): CaseState {
  const c = emptyCase("new");
  Object.assign(c, {
    disease: "ad",
    diagnosis: "アトピー性皮膚炎",
    age: 35,
    weight: 60,
    plan: { drugId: "dupixent", spec: "300mgシリンジ", initialMg: 600, maintMg: 300, intervalWeeks: 2, plannedStart: "2026-12-10", route: "in" },
    prior: { topical: "ストロングステロイド外用", topicalWeeks: 30, oral: "", oralWeeks: null, shortReason: "", priorReq: "前治療要件ア（成人）" },
    doctorReq: "施設要件ア（皮膚科5年以上・成人小児）",
    facilityChecked: true,
    inadequateReason: "6か月の外用で改善せず",
  });
  Object.assign(c, over);
  const cur = current(c);
  cur.date = "2026-12-10";
  cur.marks = { ...TEST_1875, "ad.iga": 3, "ad.bsa": 40 };
  return c;
}

// ------------------------------------------------------------------
test("EASI テスト値 18.75（頭頸部1.2・体幹5.85・上肢3.9・下肢7.8）", () => {
  const t = calcIndex("easi", TEST_1875, 35);
  const by = Object.fromEntries(t.regions.map((r) => [r.region, r.score]));
  assert.equal(by.head, 1.2);
  assert.equal(by.trunk, 5.85);
  assert.equal(by.upper, 3.9);
  assert.equal(by.lower, 7.8);
  assert.equal(t.total, 18.75);
  assert.equal(t.regions.find((r) => r.region === "trunk")!.formula, "(1.5＋1.5＋2＋1.5)×3×0.3＝5.85");
});

test("未評価・医師確認があると合計を出さない（0点扱いにしない）", () => {
  const m = { ...TEST_1875 };
  delete m["easi.lower.lichen"];
  assert.equal(calcIndex("easi", m, 35).total, null);
  assert.equal(calcIndex("easi", m, 35).status, "unrated");
  const d = { ...TEST_1875, "easi.head.erythema": "doctor" as const };
  assert.equal(calcIndex("easi", d, 35).total, null);
  assert.equal(calcIndex("easi", d, 35).status, "doctor");
});

test("7歳以下は頭頸部0.2・下肢0.3", () => {
  const t = calcIndex("easi", TEST_1875, 7);
  assert.equal(t.regions[0].score, 2.4);
  assert.equal(t.regions.find((r) => r.region === "lower")!.score, 5.85);
});

test("面積％→面積スコア", () => {
  assert.deepEqual([0, 1, 9, 10, 29, 30, 49, 50, 69, 70, 89, 90, 100].map(areaScoreFromPct), [0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6]);
});

// ① 新規導入
test("① 新規導入：区分・基準比較・摘要欄", () => {
  const c = adCase();
  assert.equal(eventOf(c), "new");
  const ind = indicationOf("dupixent", "ad")!;
  const rows = compare(ind.criteria, { marks: current(c).marks, age: 35 });
  assert.deepEqual(rows.map((r) => r.status), ["meets", "meets", "meets"]);
  current(c).finalized = true;
  const o = buildOutputs(c);
  assert.match(o.receipt, /EASI：18\.75（頭頸部EASI：1\.2）/);
  assert.match(o.receipt, /施設要件ア/);
  assert.match(o.receipt, /返戻・査定がないことを保証するものではない/);
  assert.match(o.doctor, /EASI 16以上：18\.75 → 満たす/);
});

// ② デュピクセント → イブグリース
test("② デュピクセント→イブグリース：他剤への切替、初回導入時スコアを残す", () => {
  const c = adCase();
  const d = newCourse("dupixent");
  d.startDate = "2025-04-01";
  d.lastDoseDate = "2026-11-26";
  c.courses = [d];
  c.firstBioDate = "2025-04-01";
  const first = newAssessment("初回導入時", "2025-04-01");
  first.courseId = d.id;
  first.marks = { "ad.iga": 4, "ad.bsa": 60, ...easiMarks({ head: [2, 2, 2, 2, 4], upper: [2, 2, 2, 2, 4], trunk: [2, 2, 2, 2, 4], lower: [2, 2, 2, 2, 4] }) };
  c.assessments.push(first);
  c.plan = { drugId: "ebglyss", spec: "250mgシリンジ", initialMg: 500, maintMg: 250, intervalWeeks: 2, plannedStart: "2026-12-10", route: "in" };
  c.switchReasons = ["効果減弱"];
  assert.equal(eventOf(c), "switch");
  const checks = buildChecks(c);
  assert.ok(checks.some((x) => x.label === "初回導入時のスコア" && x.status === "ok"));
  // 院内運用：スイッチ時も摘要欄には初回導入時のスコアを書く
  const rc = buildOutputs(c).receipt;
  assert.match(rc, /初回導入時（2025-04-01）のスコアを記載/);
  assert.doesNotMatch(rc, /EASI：18\.75/);
  // 数値を摘要欄に書く薬剤（アドトラーザ）では、初回導入時の値が入る
  const rc2 = buildOutputs({ ...c, plan: { ...c.plan, drugId: "adtralza", spec: "150mgシリンジ", initialMg: 600, maintMg: 300 } }).receipt;
  assert.match(rc2, /IGA：4/);
  assert.match(rc2, /EASI：32（頭頸部EASI：3\.2）/);
  assert.match(rc2, /体表面積に占める病変の割合：60%/);
  assert.doesNotMatch(rc2, /EASI：18\.75/);
  // 初回EASI 32、今回18.75 → 改善率 41.4%
  const base = metricOf("easi", { marks: first.marks, age: 35 });
  const now = metricOf("easi", { marks: current(c).marks, age: 35 });
  const ch = change(base, now);
  assert.equal(base.status === "value" && base.value, 32);
  assert.equal(Math.round(ch.rate! * 10) / 10, 41.4);
  // 初回導入時の記録が残っていること
  assert.equal(c.assessments.find((a) => a.tag === "初回導入時")!.marks["ad.iga"], 4);
});

// ③ デュピクセント → ミチーガ30mg（13歳以上のAD）は規格の不整合
test("③ デュピクセント→ミチーガ30mg：ADの13歳以上は30mgの対象外", () => {
  const c = adCase();
  const d = newCourse("dupixent");
  d.startDate = "2025-01-10";
  d.lastDoseDate = "2026-11-20";
  c.courses = [d];
  c.plan = { drugId: "mitchga30", spec: "30mgバイアル", initialMg: 30, maintMg: 30, intervalWeeks: 4, plannedStart: "2026-12-10", route: "in" };
  const checks = buildChecks(c);
  assert.ok(checks.some((x) => x.label === "年齢・体重" && x.status === "mismatch"));
  // 10歳なら対象。3日間のかゆみスコアが必要
  const k = adCase({ age: 10, weight: 30 });
  k.courses = [d];
  k.plan = { ...c.plan };
  k.prior = { topical: "ストロング外用", topicalWeeks: 8, oral: "抗ヒスタミン薬", oralWeeks: 4, shortReason: "", priorReq: "" };
  current(k).marks = { ...current(k).marks, "itch.d1": 3, "itch.d2": 3, "itch.d3": 2 };
  const rows = compare(indicationOf("mitchga30", "ad")!.criteria, { marks: current(k).marks, age: 10 });
  assert.equal(rows[0].status, "below"); // 3日間の最小が2
  assert.equal(rows[1].status, "meets");
  const kc = buildChecks(k);
  assert.ok(kc.some((x) => x.label === "年齢・体重" && x.status === "ok"));
  assert.ok(kc.some((x) => x.label === "3日間のかゆみ評価の日付" && x.detail.startsWith("2026-12-08")));
});

// ④ デュピクセント → イブグリース → デュピクセント
test("④ デュピ→イブグリース→デュピ：再切替", () => {
  const a = newCourse("dupixent");
  const b = newCourse("ebglyss");
  assert.equal(classifyEvent([a, b], "dupixent"), "reswitch");
});

// ⑤ 4剤目以降
test("⑤ 4剤目以降：治療歴を何行でも持てる", () => {
  const c = adCase();
  c.courses = ["dupixent", "ebglyss", "adtralza", "mitchga60"].map((id, i) => {
    const x = newCourse(id);
    x.startDate = `202${2 + i}-04-01`;
    x.lastDoseDate = `202${2 + i}-12-01`;
    return x;
  });
  c.plan = { drugId: "ebglyss", spec: "250mgシリンジ", initialMg: 500, maintMg: 250, intervalWeeks: 2, plannedStart: "2026-12-10", route: "in" };
  assert.equal(eventOf(c), "reswitch");
  c.plan.drugId = "skyrizi"; // AD では適応なし
  assert.ok(buildChecks(c).some((x) => x.status === "mismatch" && x.label === "薬剤と疾患の適応"));
  const o = buildOutputs({ ...c, plan: { ...c.plan, drugId: "ebglyss" } });
  assert.match(o.doctor, /4剤目：ミチーガ 60mgシリンジ/);
});

// ⑥ 初回スコア不明
test("⑥ 初回導入時のスコアが不明", () => {
  const c = adCase();
  const d = newCourse("dupixent");
  d.startDate = "2023-05-01";
  d.lastDoseDate = "2026-11-26";
  c.courses = [d];
  const f = newAssessment("初回導入時", "2023-05-01");
  f.courseId = d.id;
  f.scoreUnknown = true;
  c.assessments.push(f);
  c.plan = { drugId: "adtralza", spec: "150mgシリンジ", initialMg: 600, maintMg: 300, intervalWeeks: 2, plannedStart: "2026-12-10", route: "in" };
  c.switchReasons = ["副作用"];
  const x = buildChecks(c).find((k) => k.label === "初回導入時のスコア")!;
  assert.equal(x.status, "confirm");
  assert.equal(metricOf("easi", { marks: f.marks, scoreUnknown: true, age: 35 }).status, "unknown");
  assert.match(buildOutputs(c).doctor, /スコア不明/);
});

// ⑦ 現在のスコアが基準を下回る
test("⑦ 現在のスコアが基準を下回る（点数は変えず、下回ると表示）", () => {
  const m: Marks = { ...easiMarks({ head: [1, 1, 0, 0, 1], upper: [1, 1, 1, 0, 1], trunk: [1, 1, 0, 0, 2], lower: [1, 1, 1, 1, 1] }), "ad.iga": 2, "ad.bsa": 8 };
  const rows = compare(indicationOf("dupixent", "ad")!.criteria, { marks: m, age: 35 });
  assert.deepEqual(rows.map((r) => r.status), ["below", "below", "below"]);
  // 頭頸部だけ強い場合は例外確認
  const h: Marks = { ...m, "easi.head.erythema": 3, "easi.head.papule": 3, "easi.head.excoriation": 2, "easi.head.lichen": 2, "easi.head.area": 3 };
  const r2 = compare(indicationOf("dupixent", "ad")!.criteria, { marks: h, age: 35 });
  assert.equal(r2[1].status, "exception");
});

// ⑧ 一時中止後の再開
test("⑧ 一時中止後の再開", () => {
  const c = adCase();
  const d = newCourse("dupixent");
  d.startDate = "2024-01-01";
  d.lastDoseDate = "2026-05-01";
  d.paused = true;
  c.courses = [d];
  assert.equal(eventOf(c), "resume");
  assert.ok(buildChecks(c).some((x) => x.label === "一時中止後の再開" && x.who === "医事確認"));
});

// ⑨ 薬剤・疾患・年齢・投与量の不整合
test("⑨ 不整合の検出（疾患・年齢・投与量・日付）", () => {
  const c = adCase({ diagnosis: "尋常性乾癬", age: 15, weight: 35 });
  c.plan = { drugId: "ebglyss", spec: "250mgシリンジ", initialMg: 250, maintMg: 250, intervalWeeks: 2, plannedStart: "2026-12-05", route: "in" };
  const k = buildChecks(c);
  assert.ok(k.some((x) => x.label === "傷病名と疾患の整合" && x.status === "mismatch"));
  assert.ok(k.some((x) => x.label === "年齢・体重" && x.status === "mismatch")); // 40kg未満
  assert.ok(k.some((x) => x.label === "評価日と開始予定日" && x.status === "mismatch"));
  const c2 = adCase();
  c2.plan.initialMg = 300;
  assert.ok(buildChecks(c2).some((x) => x.label === "投与量・投与間隔" && x.status === "mismatch"));
});

// ⑩ 摘要欄必須項目の記載漏れ
test("⑩ 摘要欄の必須項目の漏れ（医師要件・前治療要件・BSA）", () => {
  const c = adCase({ doctorReq: "" });
  c.prior.priorReq = "";
  delete current(c).marks["ad.bsa"];
  const k = buildChecks(c);
  assert.ok(k.some((x) => x.label === "医師要件の区分" && x.status === "missing"));
  assert.ok(k.some((x) => x.label === "前治療要件の区分" && x.status === "missing"));
  assert.ok(k.some((x) => x.label.startsWith("BSA") && x.status === "missing"));
  const o = buildOutputs(c);
  assert.match(o.receipt, /体表面積に占める病変の割合：未評価/);
  // 実施していない検査は書かない
  assert.doesNotMatch(o.karte, /血算（好酸球）：実施/);
});


// ------------------------------------------------------------------
// 看護師の流れ（次にすること・看護記録）
test("看護師：何も入れていないときは IGA から案内", () => {
  const c = adCase();
  current(c).marks = {};
  const p = nurseProgress(c);
  assert.equal(p.tasks[0].key, "ad.iga");
  assert.equal(p.complete, false);
});

test("看護師：頭頸部だけ完了 →「4部位のうち1部位が完了。次は上肢です」", () => {
  const c = adCase();
  const m: Marks = { "ad.iga": 3 };
  for (const k of ["erythema", "papule", "excoriation", "lichen", "area"]) m[`easi.head.${k}`] = TEST_1875[`easi.head.${k}`];
  current(c).marks = m;
  const p = nurseProgress(c);
  const n = nextStepText(p);
  assert.equal(p.regionsDone, 1);
  assert.match(n.headline, /4部位のうち1部位が完了。次は上肢です/);
  assert.match(n.headline, /上肢の病変がどのくらい広がっているか入力してください/);
  assert.equal(n.button, "上肢の採点へ");
  assert.equal(p.tasks[0].key, "easi.upper.area");
});

test("看護師：上肢の面積だけ未入力なら、上肢の面積を案内", () => {
  const c = adCase();
  delete current(c).marks["easi.upper.area"];
  const p = nurseProgress(c);
  assert.equal(p.tasks.length, 1);
  assert.equal(p.tasks[0].message, "上肢の病変がどのくらい広がっているか入力してください");
  const rec = buildNurseRecord(c);
  assert.match(rec, /EASI：未確定/);
  assert.match(rec, /未評価の項目：上肢・面積/);
});

test("看護師：全部入ると完了の案内、記録の部位点・合計が画面の計算と一致", () => {
  const c = adCase();
  const p = nurseProgress(c);
  assert.equal(p.complete, true);
  assert.equal(nextStepText(p).headline, "採点が完了しました。看護記録をコピーできます");
  const rec = buildNurseRecord(c);
  assert.match(rec, /IGA：3（中等症）/);
  assert.match(rec, /EASI：18\.75（頭頸部1\.2・上肢3\.9・体幹5\.85・下肢7\.8）/);
  assert.match(rec, /体幹：.*\(1\.5＋1\.5＋2＋1\.5\)×3×0\.3＝5\.85/);
  assert.match(rec, /BSA（全身を100％とした病変の割合）：40%/);
  assert.doesNotMatch(rec, /医師確認/);
});

test("看護師：観察した0点と未評価を区別（面積0の部位は完了、IGA 0 は値として記録）", () => {
  const c = adCase();
  const m = current(c).marks;
  for (const k of ["erythema", "papule", "excoriation", "lichen"]) delete m[`easi.head.${k}`];
  m["easi.head.area"] = 0;
  m["ad.iga"] = 0;
  const p = nurseProgress(c);
  assert.equal(p.complete, true);
  const rec = buildNurseRecord(c);
  assert.match(rec, /IGA：0（消失）/);
  assert.match(rec, /EASI：17\.55/);
  assert.match(rec, /頭頸部：病変の割合（％未入力）→面積スコア0、症状は採点不要/);
});

test("看護師：過去に「医師確認」で保存された項目は未評価として開く（0点にしない）", () => {
  const c = adCase();
  current(c).marks["easi.head.erythema"] = "doctor";
  const s2 = sanitizeCase(c);
  assert.equal(current(s2).marks["easi.head.erythema"], undefined);
  assert.equal(nurseProgress(s2).tasks[0].key, "easi.head.erythema");
  assert.match(buildNurseRecord(s2), /紅斑未評価/);
});

test("看護師：バイオスイッチの記録に初回導入時のスコアを載せる（※の注記は付けない）", () => {
  const c = adCase({ entry: "switch" });
  const d = newCourse("dupixent");
  d.startDate = "2023-04-01";
  c.courses = [d];
  const f = newAssessment("初回導入時", "2023-04-01");
  f.courseId = d.id;
  f.manual = { iga: 4, easi: 32, headEasi: 3.2, bsa: 60 };
  c.assessments.push(f);
  const rec = buildNurseRecord(c);
  assert.match(rec, /初回導入時のスコア（摘要欄に記載する値・院内運用）/);
  assert.match(rec, /1剤目：デュピクセント　初回導入日：2023-04-01/);
  assert.match(rec, /IGA 4・EASI 32・頭頸部EASI 3\.2・BSA（体表面積） 60%/);
  assert.match(rec, /今回（スイッチ時）のスコア/);
  assert.doesNotMatch(rec, /※/); // スイッチの記録には※の注記を付けない（院内の指示）
  f.scoreUnknown = true;
  assert.match(buildNurseRecord(c), /スコア：不明/);
});

// ------------------------------------------------------------------
// 横棒・BSA・画面下の案内
test("EASI の区切り：小数の境界でも判定漏れがない", () => {
  const name = (v: number) => bandOf(EASI_BANDS, v).label;
  assert.equal(name(0), "消失");
  assert.equal(name(0.05), "ほぼ消失");
  assert.equal(name(1), "ほぼ消失");
  assert.equal(name(1.05), "軽症");
  assert.equal(name(7), "軽症");
  assert.equal(name(7.05), "中等症");
  assert.equal(name(21), "中等症");
  assert.equal(name(21.05), "重症");
  assert.equal(name(50), "重症");
  assert.equal(name(50.05), "最重症");
  assert.equal(name(72), "最重症");
  for (let v = 0; v <= 72; v = Math.round((v + 0.05) * 100) / 100) assert.ok(bandOf(EASI_BANDS, v));
});

test("BSA：薬剤なしは任意、デュピクセントの新規導入は必須（理由つき）、空欄は「BSA未評価」", () => {
  const c = adCase();
  delete current(c).marks["ad.bsa"];
  assert.equal(bsaNeed(c)!.required, true);
  assert.match(bsaNeed(c)!.reason, /BSA 10%以上/);
  assert.equal(nurseProgress(c).tasks[0]?.key, "ad.bsa");
  assert.match(buildNurseRecord(c), /BSA未評価/);
  c.plan.drugId = null;
  assert.equal(bsaNeed(c)!.required, false);
  assert.equal(nurseProgress(c).complete, true);
  assert.match(buildNurseRecord(c), /BSA未評価/);
});

test("BSA：皮疹ありで BSA 0% は矛盾として案内し、完了にしない", () => {
  const c = adCase();
  current(c).marks["ad.bsa"] = 0;
  const p = nurseProgress(c);
  assert.equal(p.complete, false);
  assert.deepEqual(p.warnings, [BSA_CONFLICT_TEXT]);
  const n = nextAction(c);
  assert.equal(n.text, BSA_CONFLICT_TEXT);
  assert.equal(typeof n.target === "object" && n.target.key, "ad.bsa");
  assert.match(buildNurseRecord(c), /要見直し：皮疹あり・BSA0％/);
  assert.equal(nextStepText(p).headline, BSA_CONFLICT_TEXT); // 未入力がなく矛盾だけのときも案内が出る（画面が止まらない）
});

test("画面下の案内：部位ごとに「次は、両腕と手を評価する」など、入力不足は具体的に", () => {
  const c = adCase();
  const m: Marks = { "ad.iga": 3, "ad.bsa": 40 };
  for (const k of ["erythema", "papule", "excoriation", "lichen", "area"]) m[`easi.head.${k}`] = TEST_1875[`easi.head.${k}`];
  current(c).marks = m;
  assert.equal(nextAction(c).button, "次は、両腕と手を評価する");
  assert.equal(regionState("easi", m, "head"), "完了");
  assert.equal(regionState("easi", m, "upper"), "未評価");
  m["easi.upper.papule"] = 1;
  m["easi.upper.excoriation"] = 1;
  m["easi.upper.lichen"] = 1;
  assert.equal(regionState("easi", m, "upper"), "入力中");
  assert.equal(nextAction(c).text, "上肢の面積と紅斑を入力してください");
  for (const k of ["erythema", "area"]) m[`easi.upper.${k}`] = 1;
  assert.equal(nextAction(c).button, "次は、体幹を評価する");
  for (const k of ["erythema", "papule", "excoriation", "lichen", "area"]) m[`easi.trunk.${k}`] = 1;
  assert.equal(nextAction(c).button, "次は、下肢を評価する");
  for (const k of ["erythema", "papule", "excoriation", "lichen", "area"]) m[`easi.lower.${k}`] = 1;
  assert.equal(nextAction(c).button, "看護記録を確認してコピー");
});

test("症例写真：項目がそろった写真だけを点数の順に出す（外部URL・未加工・許可なしは出さない）", () => {
  const base: TeachingImage = { id: "x", kind: "院内承認済み写真", topic: "erythema", score: 2, path: "/bioscore/photos/x.jpg", source: "院内撮影", permission: "同意あり", approvedBy: "担当", approvedDate: "2027-01-12", evalDate: "2027-01-10", deidentified: true };
  assert.deepEqual(photoIssues(base), []);
  const list: TeachingImage[] = [
    { ...base, id: "b", score: 3 },
    base,
    { ...base, id: "url", path: "https://example.com/a.jpg" },
    { ...base, id: "raw", deidentified: false },
    { ...base, id: "noperm", permission: "" },
  ];
  assert.deepEqual(approvedFor("erythema", undefined, list).map((x) => x.id), ["x", "b"]);
  assert.ok(photoIssues(list[2]).some((t) => t.includes("置き場所")));
  assert.deepEqual(approvedFor("erythema"), []); // いまは登録なし（すべて模式図）
});

test("自己確認：入力から分かる項目は自動で、看護師のチェックは記録に件数が載る", () => {
  const c = adCase();
  current(c).date = "2026-12-10";
  let items = selfChecks(c);
  assert.ok(items.filter((x) => x.auto).every((x) => x.ok));
  assert.match(buildNurseRecord(c), new RegExp(`自己確認（看護師がチェック）：${MANUAL_CHECKS.length}項目中0項目`));
  delete current(c).marks["easi.lower.lichen"];
  items = selfChecks(c);
  assert.equal(items.find((x) => x.id === "regions")!.ok, false);
  assert.match(items.find((x) => x.id === "regions")!.detail!, /下肢/);
  current(c).selfCheck = Object.fromEntries(MANUAL_CHECKS.map((x) => [x.id, true]));
  assert.match(buildNurseRecord(c), new RegExp(`${MANUAL_CHECKS.length}項目中${MANUAL_CHECKS.length}項目`));
});

test("採点の見直し：食い違いがなければ0件、IGAとEASI・面積と症状・BSAの食い違いを知らせる", () => {
  const c = adCase();
  let rv = scoreReview(c);
  assert.equal(rv.ready, true);
  assert.deepEqual(rv.items.map((x) => x.id), []);
  assert.match(buildNurseRecord(c), /採点の見直し（入力どうしの食い違い）：なし/);
  current(c).marks["ad.iga"] = 1; // EASI 18.75（中等症）なのに IGA 1
  rv = scoreReview(c);
  assert.ok(rv.items.some((x) => x.id === "iga-easi"));
  current(c).marks["ad.iga"] = 3;
  for (const s of ["erythema", "papule", "excoriation", "lichen"]) current(c).marks[`easi.head.${s}`] = 0;
  rv = scoreReview(c);
  assert.ok(rv.items.some((x) => x.id === "zero-head"));
  assert.equal(selfChecks(c).find((x) => x.id === "review")!.ok, false);
  const d = adCase();
  current(d).marks["ad.bsa"] = 95;
  assert.ok(scoreReview(d).items.some((x) => x.id === "bsa-area"));
  delete current(d).marks["easi.lower.lichen"];
  assert.equal(scoreReview(d).ready, false); // 採点が終わるまでは出さない
});

test("看護記録：規格を載せる。スイッチの記録には※の注記を付けない", () => {
  const c = adCase();
  assert.match(buildNurseRecord(c), /予定薬剤：デュピクセント（300mgシリンジ）/);
  c.plan.spec = "";
  assert.match(buildNurseRecord(c), /予定薬剤：デュピクセント　/);
  assert.match(buildNurseRecord(c), /※未評価の項目は0点/);
  const sw = adCase({ entry: "switch" });
  assert.doesNotMatch(buildNurseRecord(sw), /※/);
});

// ------------------------------------------------------------------
let failed = 0;
for (const t of tests) {
  try {
    t.fn();
    console.log(`✔ ${t.name}`);
  } catch (e) {
    failed++;
    console.log(`✘ ${t.name}\n   ${(e as Error).message.split("\n").join("\n   ")}`);
  }
}
console.log(`\n${tests.length - failed} / ${tests.length} 件 合格`);
if (failed) process.exitCode = 1;
