"use client";

// バイオスコア：看護師が診察前にスコアをつけ、看護記録にコピーする流れ（3段階）
// 1. 疾患・薬剤を選ぶ → 2. 観察して採点する → 3. 看護記録をコピー
// 採点画面の下に「次にすること」と大きな操作ボタンを固定し、実際の入力状況に合わせて案内する。
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { ALL_DRUGS, SWITCH_MEMO, eligibility, indicationOf, regimenFor } from "@/data/bioscore/drugs";
import { METRIC_LABEL, METRIC_UNIT, REGION_IDS, REGION_LABEL, type Mark, type Marks, type MetricId, type RegionId } from "@/lib/bioscore/engine";
import { current, firstAssessment, metricFor, metricsFor, newAssessment, newCourse, type Assessment, type CaseState, type Course } from "@/lib/bioscore/case";
import { MANUAL_CHECKS, SIGN_NAME, selfChecks, bsaConflict, bsaNeed, buildNurseRecord, firstMetrics, firstState, nextAction, nextStepText, nowDoing, nurseProgress, previousPoints, regionState, scoreReview, type Task } from "@/lib/bioscore/nurse";
import { EASI_BANDS, EASI_BAND_SOURCE, ScoreBar } from "@/components/bioscore/ScoreBar";
import { FirstGuide, firstGuideSeen } from "@/components/bioscore/FirstGuide";
import { DECISION_RULES, RULES_NOTE } from "@/data/bioscore/rules";
import { ScoreSheet } from "@/components/bioscore/ScoreSheet";
import { CopyBox, FactLine, NumberField, Section, TextField, btn } from "@/components/bioscore/ui";
import type { DiseaseId } from "@/lib/bioscore/engine";

type Up = (f: (c: CaseState) => CaseState) => void;
const STEPS = ["疾患・薬剤を選ぶ", "観察して採点する", "看護記録をコピー"];

const DISEASES: { id: DiseaseId; name: string; hint: string }[] = [
  { id: "ad", name: "アトピー性皮膚炎", hint: "IGA・EASI・BSA（ミチーガはかゆみの3日間の記録も）" },
  { id: "pn", name: "結節性痒疹", hint: "結節の数・かゆみNRS・かゆみスコア" },
  { id: "pso", name: "尋常性乾癬", hint: "PASI・BSA・PGA" },
];

/** 入力欄へ移動し、最初の入力できる部品にフォーカスする */
function focusField(key: string) {
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      const el = document.querySelector<HTMLElement>(`[data-field="${key}"]`);
      if (!el) return;
      const target = el.querySelector<HTMLElement>("input:not([disabled]), button[data-value]:not([disabled])");
      // 入力欄そのものを画面の中央へ（説明の長い欄でも入力欄が見えるように）
      (target ?? el).scrollIntoView({ block: "center" });
      target?.focus({ preventScroll: true });
      el.classList.add("ring-4", "ring-amber-300");
      setTimeout(() => el.classList.remove("ring-4", "ring-amber-300"), 1600);
    }),
  );
}

function StepBar({ at, go }: { at: number; go: (i: number) => void }) {
  return (
    <ol className="flex flex-wrap gap-1.5" aria-label="進み具合">
      {STEPS.map((s, i) => (
        <li key={s}>
          <button
            type="button"
            onClick={() => go(i)}
            aria-current={i === at ? "step" : undefined}
            className={`rounded-full px-4 py-1.5 text-sm font-bold ${i === at ? "bg-teal-700 text-white" : i < at ? "bg-teal-100 text-teal-900" : "bg-slate-100 text-slate-600"}`}
          >
            {i + 1}. {s}
            {i === at && " ← いまここ"}
          </button>
        </li>
      ))}
    </ol>
  );
}

function SelectStep({ c, up }: { c: CaseState; up: Up }) {
  const drugs = ALL_DRUGS.filter((d) => c.disease && d.indications.some((i) => i.disease === c.disease));
  const needDates = metricsFor(c).some((m) => m.endsWith("3d"));
  return (
    <div className="space-y-4">
      <Section title="疾患を選ぶ" sub="患者さんの名前・IDは入力しません。">
        <div className="grid gap-2 sm:grid-cols-3">
          {DISEASES.map((d) => (
            <button
              key={d.id}
              type="button"
              data-testid={`disease-${d.id}`}
              aria-pressed={c.disease === d.id}
              onClick={() => up((s) => ({ ...s, disease: d.id, plan: s.disease === d.id ? s.plan : { ...s.plan, drugId: null, spec: "" } }))}
              className={`rounded-xl border-2 px-4 py-3 text-left ${c.disease === d.id ? "border-teal-700 bg-teal-50" : "border-slate-200 bg-white hover:border-teal-400"}`}
            >
              <span className="block text-base font-bold">
                {c.disease === d.id ? "✔ " : ""}
                {d.name}
              </span>
              <span className="text-xs text-slate-600">{d.hint}</span>
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-end gap-4">
          <NumberField label="年齢" unit="歳" min={0} max={120} value={c.age} onChange={(n) => up((s) => ({ ...s, age: n }))} testId="age" width="w-20" />
          <NumberField label="体重" unit="kg" min={1} max={200} value={c.weight} onChange={(n) => up((s) => ({ ...s, weight: n }))} testId="weight" width="w-20" />
          <span className="text-xs text-slate-600">7歳以下はEASIの部位の係数が変わります。</span>
        </div>
      </Section>
      {c.disease && (
        <Section title="予定の薬剤を選ぶ" sub="薬剤によって採点する項目が変わります。分からないときは選ばずに進めます（疾患ごとの基本の項目で採点します）。">
          <div className="grid gap-2 sm:grid-cols-2">
            {drugs.map((d) => {
              const i = d.indications.find((x) => x.disease === c.disease)!;
              const el = eligibility(i, c.age, c.weight);
              const on = c.plan.drugId === d.id;
              return (
                <button
                  key={d.id}
                  type="button"
                  data-testid={`drug-${d.id}`}
                  aria-pressed={on}
                  onClick={() => up((s) => ({ ...s, plan: { ...s.plan, drugId: on ? null : d.id, spec: "" } }))}
                  className={`rounded-xl border-2 px-3 py-2 text-left ${on ? "border-teal-700 bg-teal-50" : "border-slate-200 bg-white hover:border-teal-400"}`}
                >
                  <span className="block font-bold">
                    {on ? "✔ " : ""}
                    {d.name}
                  </span>
                  <span className="block text-xs text-slate-600">{i.ageText}</span>
                  {!el.ok && c.age !== null && <span className="block text-xs text-amber-800">※ {el.reason}（投与するかは医師が判断）</span>}
                </button>
              );
            })}
          </div>
          <SpecPicker c={c} up={up} />
          {needDates && (
            <TextField label="投与開始予定日（かゆみを記録する3日間＝2日前・前日・当日を決めるため）" type="date" value={c.plan.plannedStart} onChange={(v) => up((s) => ({ ...s, plan: { ...s.plan, plannedStart: v } }))} testId="planned-start" />
          )}
        </Section>
      )}
      {c.entry === "switch" && c.disease && <FirstScores c={c} up={up} />}
    </div>
  );
}


/** 薬剤の規格（例：デュピクセント 300mg・200mg）を選ぶ。記録の「予定薬剤」に載る */
function SpecPicker({ c, up }: { c: CaseState; up: Up }) {
  const ind = indicationOf(c.plan.drugId, c.disease);
  if (!ind || ind.specs.length === 0) return null;
  const reg = regimenFor(ind, c.age, c.weight);
  const pick = (spec: string) => up((s) => ({ ...s, plan: { ...s.plan, spec: s.plan.spec === spec ? "" : spec } }));
  return (
    <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3" data-testid="spec-picker">
      <p className="font-bold">規格を選ぶ（医師の指示・処方のとおりに）</p>
      <div className="flex flex-wrap gap-2">
        {ind.specs.map((sp) => {
          const on = c.plan.spec === sp;
          return (
            <button key={sp} type="button" data-testid={`spec-${sp}`} aria-pressed={on} onClick={() => pick(sp)} className={`rounded-lg border-2 px-3 py-2 text-base font-bold ${on ? "border-teal-700 bg-teal-50" : "border-slate-200 bg-white hover:border-teal-400"}`}>
              {on ? "✔ " : ""}
              {sp}
            </button>
          );
        })}
      </div>
      {reg ? (
        <p className="text-sm text-slate-700" data-testid="spec-hint">
          用法の目安（{reg.label}）：{reg.spec}・{reg.text}{reg.status !== "確認済" ? `（${reg.status}）` : ""}。実際の規格・量は医師が決めます。
        </p>
      ) : (
        <p className="text-sm text-slate-600">年齢・体重を入れると、用法の目安が出ます。分からないときは選ばずに進めます（記録には薬剤名だけが載ります）。</p>
      )}
    </div>
  );
}

/** バイオスイッチ：初回導入時（1剤目の投与前）のスコアをカルテ・紹介状から写す。摘要欄にはこの値を記載する（院内運用） */
function FirstScores({ c, up }: { c: CaseState; up: Up }) {
  const course = c.courses[0];
  const f = firstAssessment(c);
  const ensure = (s: CaseState): { s: CaseState; course: Course; a: Assessment } => {
    let co = s.courses[0];
    let courses = s.courses;
    if (!co) {
      co = newCourse();
      courses = [co];
    }
    let a = s.assessments.find((x) => x.courseId === co.id && x.tag === "初回導入時");
    let assessments = s.assessments;
    if (!a) {
      a = { ...newAssessment("初回導入時", co.startDate), courseId: co.id };
      assessments = [...assessments, a];
    }
    return { s: { ...s, courses, assessments }, course: co, a };
  };
  const setCourse = (patch: Partial<Course>) =>
    up((s0) => {
      const { s, course: co, a } = ensure(s0);
      return {
        ...s,
        courses: s.courses.map((x, i) => (i === 0 ? { ...co, ...patch } : x)),
        assessments: patch.startDate !== undefined ? s.assessments.map((x) => (x.id === a.id ? { ...x, date: patch.startDate! } : x)) : s.assessments,
      };
    });
  const setA = (fn: (a: Assessment) => Assessment) =>
    up((s0) => {
      const { s, a } = ensure(s0);
      return { ...s, assessments: s.assessments.map((x) => (x.id === a.id ? fn(x) : x)) };
    });
  const drugs = ALL_DRUGS.filter((d) => !c.disease || d.indications.some((i) => i.disease === c.disease));
  const st = firstState(c);
  return (
    <Section title="初回導入時のスコア（カルテ・紹介状から写す）" sub="スイッチのときも、摘要欄には初回導入時（1剤目の投与前）のスコアを記載します（院内運用）。今回の採点はこのあと行います。">
      <div className="flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-slate-700">1剤目（はじめて使った生物学的製剤）</span>
          <select className="rounded-lg border border-slate-300 px-2 py-1.5 text-base" value={course?.drugId ?? ""} onChange={(e) => setCourse({ drugId: e.target.value })} data-testid="first-drug">
            <option value="">選んでください</option>
            {drugs.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        </label>
        <TextField label="初回導入日" type="date" value={course?.startDate ?? ""} onChange={(v) => setCourse({ startDate: v })} testId="first-date" />
        <label className="inline-flex items-center gap-2 text-sm">
          <input type="checkbox" checked={!!f?.scoreUnknown} onChange={(e) => setA((a) => ({ ...a, scoreUnknown: e.target.checked }))} data-testid="first-unknown" />
          記録がなく分からない
        </label>
      </div>
      {!f?.scoreUnknown && (
        <div className="flex flex-wrap gap-3">
          {firstMetrics(c).map((m) => (
            <NumberField
              key={m}
              label={METRIC_LABEL[m]}
              unit={METRIC_UNIT[m]}
              min={0}
              step={0.05}
              width="w-24"
              testId={`first-${m}`}
              value={f?.manual?.[m] ?? null}
              onChange={(n) =>
                setA((a) => {
                  const manual = { ...(a.manual ?? {}) };
                  if (n === null) delete manual[m];
                  else manual[m] = n;
                  return { ...a, manual };
                })
              }
            />
          ))}
        </div>
      )}
      <p className="text-xs text-slate-600">{st === "done" ? "入力済み。看護記録の「初回導入時のスコア」に載ります。" : st === "unknown" ? "看護記録には「不明」と書きます。" : "空欄は「未入力」として記録します（0点にはしません）。"}</p>
      <ul className="rounded-lg bg-sky-50 p-2">
        <FactLine f={SWITCH_MEMO} />
        {indicationOf(c.plan.drugId, c.disease) && <FactLine f={indicationOf(c.plan.drugId, c.disease)!.switchRule} />}
      </ul>
    </Section>
  );
}

/** 迷ったときの決まり（院内の統一ルール。中身は data/bioscore/rules.ts） */
export function DecisionRules({ compact }: { compact?: boolean }) {
  return (
    <div className="rounded-xl border-2 border-violet-300 bg-violet-50 p-3" data-testid="decision-rules">
      <p className="text-sm font-bold text-violet-950">🧭 迷ったときの決まり（院内ルール）</p>
      <ul className={`mt-1 grid gap-x-4 gap-y-1 ${compact ? "text-xs" : "text-sm"} md:grid-cols-2`}>
        {DECISION_RULES.map((r) => (
          <li key={r.id} className="text-slate-800" data-testid={`rule-${r.id}`}>
            <b>{r.when}</b>：{r.rule}
            {r.status === "案" && <span className="ml-1 rounded bg-violet-200 px-1 text-[10px] font-bold text-violet-900">案</span>}
          </li>
        ))}
      </ul>
      <p className="mt-1 text-[11px] text-slate-500">{RULES_NOTE}「案」は院内で決まるまでの仮の決まりです。</p>
    </div>
  );
}

/** 採点画面の上に出す案内（前の版と同じ：次にすること・未入力の一覧） */
function TopGuide({ c, onJump, active }: { c: CaseState; onJump: (t: Task) => void; active: string | null }) {
  const p = nurseProgress(c);
  const n = nextStepText(p);
  return (
    <div className={`space-y-2 rounded-xl border-2 p-3 ${p.complete && !p.warnings.length ? "border-emerald-500 bg-emerald-50" : "border-amber-400 bg-amber-50"}`} data-testid="guide-top">
      <p className="text-sm text-slate-800" data-testid="now-doing-top">
        <span className="mr-1 rounded bg-sky-700 px-1.5 py-0.5 text-xs font-bold text-white">いま</span>
        {nowDoing(active)}
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <p className="text-base font-bold text-slate-900" data-testid="guide-top-text">
          {p.complete ? "✅ " : "👉 次にすること："}
          {p.warnings.length ? p.warnings.join("、") : n.headline}
        </p>
        {!p.complete && p.tasks[0] && n.button && (
          <button type="button" className={btn.primary} onClick={() => onJump(p.tasks[0])} data-testid="guide-top-jump">
            {n.button}
          </button>
        )}
      </div>
      {p.tasks.length > 0 && (
        <div>
          <p className="text-xs text-slate-700">まだ入っていない項目：{p.tasks.length}項目（押すとその欄へ移動）</p>
          <ul className="mt-1 flex max-h-24 flex-wrap gap-1.5 overflow-y-auto" data-testid="guide-top-missing">
            {p.tasks.map((t) => (
              <li key={t.key}>
                <button type="button" className={btn.small} onClick={() => onJump(t)}>
                  {t.label} へ
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

/** 画面下に固定する「次にすること」と大きな操作ボタン。部位ごとの進み具合も常に出す */
function BottomBar({ c, onJump, toRecord, active }: { c: CaseState; onJump: (t: Task) => void; toRecord: () => void; active: string | null }) {
  const p = nurseProgress(c);
  const n = nextAction(c);
  const m = current(c).marks;
  const tone = n.warn ? "border-rose-500 bg-rose-50" : p.complete ? "border-emerald-500 bg-emerald-50" : "border-amber-400 bg-amber-50";
  const main = n.warn ? "bg-rose-700 hover:bg-rose-800" : p.complete ? "bg-emerald-700 hover:bg-emerald-800" : "bg-teal-700 hover:bg-teal-800";
  return (
    <FixedBottom>
    <div className={`space-y-2 rounded-t-xl border-2 p-3 shadow-[0_-4px_12px_rgba(0,0,0,0.12)] ${tone}`} data-testid="guide">
      <p className="rounded-lg bg-white/80 px-2 py-1 text-sm text-slate-800" data-testid="now-doing">
        <span className="mr-1 rounded bg-sky-700 px-1.5 py-0.5 text-xs font-bold text-white">いま</span>
        {nowDoing(active)}
      </p>
      {p.index && (
        <ol className="flex flex-wrap gap-1.5 text-xs" aria-label="部位ごとの進み具合" data-testid="region-progress">
          {REGION_IDS.map((r) => {
            const st = regionState(p.index!, m, r);
            return (
              <li key={r} className={`rounded-full px-2.5 py-1 font-bold ${st === "完了" ? "bg-emerald-600 text-white" : st === "入力中" ? "bg-amber-400 text-amber-950" : "bg-white text-slate-600 ring-1 ring-slate-300"}`} data-testid={`progress-${r}`}>
                {REGION_LABEL[r]} {st}
              </li>
            );
          })}
        </ol>
      )}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="min-w-0 flex-1 text-base font-bold text-slate-900" data-testid="guide-text">
          {n.warn ? "⚠ " : p.complete ? "✅ " : "👉 "}
          {n.text}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          {!p.complete && (
            <button type="button" className={btn.small} onClick={toRecord} data-testid="to-record">
              途中でも記録を見る
            </button>
          )}
          <button
            type="button"
            className={`rounded-xl px-6 py-3 text-base font-bold text-white shadow ${main}`}
            onClick={() => (n.target === "record" ? toRecord() : onJump(n.target))}
            data-testid={n.target === "record" ? "to-record-main" : "guide-jump"}
          >
            {n.button} →
          </button>
        </div>
      </div>
      {!p.complete && p.tasks.length > 0 && (
        <details>
          <summary className="cursor-pointer text-xs text-slate-700" data-testid="guide-missing-count">
            まだ入っていない項目：{p.tasks.length}項目（押すと一覧・その欄へ移動）
          </summary>
          <ul className="mt-1 flex max-h-28 flex-wrap gap-1.5 overflow-y-auto" data-testid="guide-missing">
            {p.tasks.map((t) => (
              <li key={t.key}>
                <button type="button" className={btn.small} onClick={() => onJump(t)}>
                  {t.label} へ
                </button>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
    </FixedBottom>
  );
}

/** 画面の下に固定する。ポータルの中（横にメニューがある画面）でも、採点画面と同じ幅・位置に合わせる。
 *  同じ高さの空きを本文の最後に置くので、いちばん下の説明や入力欄が隠れない。 */
function FixedBottom({ children }: { children: ReactNode }) {
  const holder = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState<{ left: number; width: number; h: number }>({ left: 0, width: 0, h: 0 });
  useLayoutEffect(() => {
    const measure = () => {
      const r = holder.current?.getBoundingClientRect();
      const h = bar.current?.offsetHeight ?? 0;
      if (r) setBox((b) => (b.left === r.left && b.width === r.width && b.h === h ? b : { left: r.left, width: r.width, h }));
    };
    measure();
    const ro = new ResizeObserver(measure);
    if (holder.current) ro.observe(holder.current);
    if (bar.current) ro.observe(bar.current);
    window.addEventListener("resize", measure);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, []);
  return (
    <div ref={holder} style={{ height: box.h }} data-testid="bottom-space">
      <div ref={bar} className="fixed bottom-0 z-40" style={box.width ? { left: box.left, width: box.width } : { left: 0, right: 0 }}>
        {children}
      </div>
    </div>
  );
}

type Miss = { key: string; label: string; region?: RegionId; index?: "easi" | "pasi" };

/** 指数（EASI/PASI）の未入力項目（部位を指定するとその部位だけ） */
function indexMissing(prefix: "easi" | "pasi", m: Marks, region?: RegionId): Miss[] {
  const signs = prefix === "easi" ? ["erythema", "papule", "excoriation", "lichen"] : ["erythema", "induration", "scale"];
  const out: Miss[] = [];
  for (const r of region ? [region] : REGION_IDS) {
    const ak = `${prefix}.${r}.area`;
    if (typeof m[ak] !== "number") out.push({ key: ak, label: `${REGION_LABEL[r]}の面積`, region: r, index: prefix });
    if (m[ak] !== 0)
      for (const sg of signs)
        if (typeof m[`${prefix}.${r}.${sg}`] !== "number") out.push({ key: `${prefix}.${r}.${sg}`, label: `${REGION_LABEL[r]}の${SIGN_NAME[sg].replace(/（.*/, "")}`, region: r, index: prefix });
  }
  return out;
}

/** 採点結果の横棒（今回・前回）。未評価があれば位置を出さない */
function ResultBars({ c, up, onJump }: { c: CaseState; up?: Up; onJump: (t: Task) => void }) {
  const ms = metricsFor(c);
  const a = current(c);
  const val = (m: MetricId) => {
    const v = metricFor(m, a, c.age);
    return v.status === "value" ? v.value : null;
  };
  const jumper = (list: Miss[]) => (key: string) => {
    const x = list.find((l) => l.key === key);
    onJump({ key, label: x?.label ?? key, message: "", region: x?.region, index: x?.index });
  };
  const bars: ReactNode[] = [];
  if (c.disease === "ad" && ms.includes("easi")) {
    const miss = indexMissing("easi", a.marks);
    bars.push(<ScoreBar key="easi" testId="bar-easi" title="EASI（全身合計 0〜72点）" max={72} ticks={[0, 7, 21, 50, 72]} value={val("easi")} bands={EASI_BANDS} bandSource={EASI_BAND_SOURCE} prev={previousPoints(c, "easi")} missing={miss} onJump={jumper(miss)} />);
  }
  if (c.disease === "ad" && ms.includes("headEasi")) {
    const miss = indexMissing("easi", a.marks, "head");
    const max = c.age !== null && c.age <= 7 ? 14.4 : 7.2;
    bars.push(<ScoreBar key="head" testId="bar-headEasi" title={`頭頸部EASI（0〜${max}点）`} max={max} ticks={max > 10 ? [0, 4.8, 9.6, 14.4] : [0, 2.4, 4.8, 7.2]} value={val("headEasi")} prev={previousPoints(c, "headEasi")} missing={miss} onJump={jumper(miss)} />);
  }
  if (c.disease === "ad" && ms.includes("iga")) {
    const miss: Miss[] = [{ key: "ad.iga", label: "IGA" }];
    bars.push(<ScoreBar key="iga" testId="bar-iga" title="IGA（0〜4）" max={4} ticks={[0, 1, 2, 3, 4]} tickLabels={{ 0: "0 消失", 1: "1 ほぼ消失", 2: "2 軽症", 3: "3 中等症", 4: "4 重症" }} value={val("iga")} prev={previousPoints(c, "iga")} missing={miss} onJump={jumper(miss)} />);
  }
  if (c.disease === "pso") {
    const miss = indexMissing("pasi", a.marks);
    bars.push(<ScoreBar key="pasi" testId="bar-pasi" title="PASI（全身合計 0〜72点）" max={72} ticks={[0, 12, 24, 36, 48, 60, 72]} value={val("pasi")} prev={previousPoints(c, "pasi")} missing={miss} onJump={jumper(miss)} />);
  }
  const bsa = bsaNeed(c);
  if (bsa && (c.disease === "pso" || ms.includes("bsa"))) {
    const metric: MetricId = c.disease === "ad" ? "bsa" : "psoBsa";
    const miss: Miss[] = [{ key: bsa.key, label: "BSA" }];
    bars.push(<ScoreBar key="bsa" testId="bar-bsa" title="BSA（全身を100％とした割合・％）" unit="%" max={100} ticks={[0, 10, 25, 50, 75, 100]} value={val(metric)} prev={previousPoints(c, metric)} missing={miss} onJump={jumper(miss)} />);
  }
  if (!bars.length) return null;
  return (
    <Section title="採点結果（横棒で位置を確認）" sub="入力欄・部位スコア・合計・看護記録と同じ値です。評価が正しいかは、見本・所見の説明・計算の内訳を見て確かめてください（画面は正しさを判定しません）。">
      <div className="space-y-3" data-testid="result-bars">
        {bars}
      </div>
      {up && <PrevValues c={c} up={up} />}
    </Section>
  );
}

/** 前回の値（カルテから写す・任意）。横棒と記録に評価日とともに出す */
function PrevValues({ c, up }: { c: CaseState; up: Up }) {
  const prev = c.assessments.find((x) => x.tag === "経過評価");
  const ms = metricsFor(c).filter((m) => ["easi", "headEasi", "iga", "bsa", "pasi", "psoBsa"].includes(m));
  const setPrev = (fn: (a: Assessment) => Assessment) =>
    up((s) => {
      const has = s.assessments.find((x) => x.tag === "経過評価");
      if (has) return { ...s, assessments: s.assessments.map((x) => (x.id === has.id ? fn(x) : x)) };
      return { ...s, assessments: [...s.assessments, fn(newAssessment("経過評価"))] };
    });
  return (
    <details className="rounded-lg bg-slate-50 p-2" data-testid="prev-values">
      <summary className="cursor-pointer text-sm font-bold text-slate-800">前回の値を登録する（カルテから写す・任意）</summary>
      <div className="mt-2 flex flex-wrap items-end gap-3">
        <TextField label="前回の評価日" type="date" value={prev?.date ?? ""} onChange={(v) => setPrev((x) => ({ ...x, date: v }))} testId="prev-date" />
        {ms.map((m) => (
          <NumberField
            key={m}
            label={METRIC_LABEL[m]}
            unit={METRIC_UNIT[m]}
            min={0}
            step={0.05}
            width="w-24"
            testId={`prev-${m}`}
            value={prev?.manual?.[m] ?? null}
            onChange={(n) =>
              setPrev((x) => {
                const manual = { ...(x.manual ?? {}) };
                if (n === null) delete manual[m];
                else manual[m] = n;
                return { ...x, manual };
              })
            }
          />
        ))}
      </div>
      <p className="mt-1 text-xs text-slate-600">入れた値は横棒に「前回」として評価日とともに出し、看護記録にも載せます。空欄は表示しません。</p>
    </details>
  );
}

/** 部位を切り替えたあと、その部位の見出しと最初の入力欄が見える位置へ移動する */
function focusRegion(prefix: string, region: RegionId, key: string) {
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      const head = document.querySelector<HTMLElement>(`[data-region-head="${prefix}-${region}"]`);
      const el = document.querySelector<HTMLElement>(`[data-field="${key}"]`);
      head?.scrollIntoView({ block: "start" });
      if (!el) return;
      const target = el.querySelector<HTMLElement>("input:not([disabled]), button[data-value]:not([disabled])");
      target?.focus({ preventScroll: true });
      el.classList.add("ring-4", "ring-amber-300");
      setTimeout(() => el.classList.remove("ring-4", "ring-amber-300"), 1600);
      // 入力欄が画面下の固定ボタンに隠れるときは、見える位置まで動かす
      const bar = document.querySelector<HTMLElement>("[data-testid=guide]");
      const r = el.getBoundingClientRect();
      const limit = window.innerHeight - (bar?.offsetHeight ?? 0) - 8;
      if (r.top + Math.min(r.height, 120) > limit) el.scrollIntoView({ block: "center" });
    }),
  );
}

function ScoreStep({ c, up, go }: { c: CaseState; up: Up; go: (i: number) => void }) {
  const a = current(c);
  const [region, setRegion] = useState<RegionId>("head");
  const [active, setActive] = useState<string | null>(null);
  const track = (e: { target: EventTarget }) => {
    const f = (e.target as HTMLElement).closest?.("[data-field]") as HTMLElement | null;
    if (f?.dataset.field) setActive(f.dataset.field);
  };
  const setMark = (key: string, v: Mark | undefined) =>
    up((s) => ({
      ...s,
      assessments: s.assessments.map((x) => {
        if (x.tag !== "今回") return x;
        const marks = { ...x.marks };
        if (v === undefined) delete marks[key];
        else marks[key] = v;
        return { ...x, marks };
      }),
    }));
  const setA = (patch: Partial<typeof a>) => up((s) => ({ ...s, assessments: s.assessments.map((x) => (x.tag === "今回" ? { ...x, ...patch } : x)) }));
  const jump = (t: Task) => {
    setActive(t.key);
    if (t.region) {
      setRegion(t.region);
      focusRegion(t.index ?? "easi", t.region, t.key);
    } else focusField(t.key);
  };
  if (!c.disease) return <p className="rounded-lg bg-amber-50 p-3">先に「1. 疾患・薬剤を選ぶ」で疾患を選んでください。</p>;
  return (
    <div className="space-y-4" onFocusCapture={track} onClickCapture={track}>
      <TopGuide c={c} onJump={jump} active={active} />
      <DecisionRules />
      <div className="flex flex-wrap items-end gap-3 rounded-lg bg-slate-50 p-3">
        <TextField label="評価日" type="date" value={a.date} onChange={(v) => setA({ date: v })} testId="eval-date" />
        <TextField label="評価者（職種など）" value={a.evaluator ?? ""} onChange={(v) => setA({ evaluator: v })} placeholder="例：看護師" />
        <p className="text-xs text-slate-600">入力はこのPCのブラウザ内に自動保存されます（外部には送りません）。</p>
      </div>
      <ScoreSheet disease={c.disease} metrics={metricsFor(c)} marks={a.marks} setMark={setMark} age={c.age} plannedStart={c.plan.plannedStart} region={region} setRegion={setRegion} bsa={bsaNeed(c)} bsaConflict={bsaConflict(c)} />
      <ResultBars c={c} up={up} onJump={jump} />
      <BottomBar c={c} onJump={jump} toRecord={() => go(2)} active={active} />
    </div>
  );
}

/** 採点後の「自分で確認するチェックリスト」。入力から分かる項目は自動、それ以外は看護師がチェックする */
function SelfCheck({ c, up, go }: { c: CaseState; up: Up; go: (i: number) => void }) {
  const items = selfChecks(c);
  const auto = items.filter((x) => x.auto);
  const manual = items.filter((x) => !x.auto);
  const toggle = (id: string, v: boolean) =>
    up((s) => ({ ...s, assessments: s.assessments.map((x) => (x.tag === "今回" ? { ...x, selfCheck: { ...(x.selfCheck ?? {}), [id]: v } } : x)) }));
  const done = items.filter((x) => x.ok).length;
  return (
    <Section title={`自分で確認するチェックリスト（${items.length}項目中 ${done}項目OK）`} sub="上は入力から画面が確かめる項目、下は自分で振り返ってチェックする項目です。チェックはこのPCにだけ保存され、看護記録に件数が載ります。">
      <ul className="space-y-1" data-testid="selfcheck-auto">
        {auto.map((x) => (
          <li key={x.id} className="flex flex-wrap items-center gap-2 text-sm" data-testid={`sc-${x.id}`} data-ok={x.ok}>
            <span className={`inline-flex h-5 w-5 items-center justify-center rounded-full text-xs font-bold text-white ${x.ok ? "bg-emerald-600" : "bg-amber-500"}`}>{x.ok ? "✓" : "!"}</span>
            <span>{x.text}</span>
            {x.detail && <span className="text-xs text-amber-900">（{x.detail}）</span>}
            {!x.ok && x.jump && (
              <button type="button" className={btn.small} onClick={() => go(1)}>
                採点に戻って直す
              </button>
            )}
          </li>
        ))}
      </ul>
      <ul className="space-y-1 rounded-lg bg-slate-50 p-2" data-testid="selfcheck-manual">
        {manual.map((x) => (
          <li key={x.id}>
            <label className="inline-flex items-start gap-2 text-sm">
              <input type="checkbox" className="mt-0.5 h-4 w-4" checked={x.ok} onChange={(e) => toggle(x.id, e.target.checked)} data-testid={`sc-${x.id}`} />
              {x.text}
            </label>
          </li>
        ))}
      </ul>
      <p className="text-xs text-slate-600">チェックがそろわなくても記録はコピーできます。残った項目は記録に「未チェック」として載ります（{MANUAL_CHECKS.length}項目）。</p>
    </Section>
  );
}

/** 採点の見直し：入力どうしの食い違いを知らせる（点数が正しいかの判定はしない） */
function ScoreReviewBox({ c, go }: { c: CaseState; go: (i: number) => void }) {
  const rv = scoreReview(c);
  if (!rv.ready || !nurseProgress(c).index) return null;
  const ok = rv.items.length === 0;
  return (
    <Section title={ok ? "採点の見直し：食い違いは見つかりませんでした" : `採点の見直し：見直すところが ${rv.items.length} 件あります`} sub="入力した点数どうしを比べて、ありえにくい組み合わせがないかを確かめます。">
      <div data-testid="score-review" data-ok={ok} className={`space-y-2 rounded-xl border-2 p-3 ${ok ? "border-emerald-300 bg-emerald-50" : "border-amber-400 bg-amber-50"}`}>
        {ok ? (
          <p className="font-bold text-emerald-900">✔ IGAとEASIの重さ、面積と症状、BSAと部位ごとの面積{previousPointsExist(c) ? "、前回との差" : ""}に、大きな食い違いはありません。</p>
        ) : (
          rv.items.map((x) => (
            <div key={x.id} data-testid={`review-${x.id}`} className="rounded-lg bg-white p-2">
              <p className="font-bold text-amber-900">⚠ {x.title}</p>
              <p className="text-sm text-slate-700">{x.detail}</p>
              {x.jump && (
                <button type="button" className={`${btn.small} mt-1`} onClick={() => go(1)}>
                  採点に戻って見直す
                </button>
              )}
            </div>
          ))
        )}
        <p className="text-xs text-slate-600">見直して、そのままでよいと判断したら、そのまま記録できます。この確認は点数が正しいことを保証するものではありません。迷うときは先輩看護師や医師に相談してください。</p>
      </div>
    </Section>
  );
}
const previousPointsExist = (c: CaseState) => previousPoints(c, nurseProgress(c).index === "pasi" ? "pasi" : "easi").length > 0;

function RecordStep({ c, up, go }: { c: CaseState; up: Up; go: (i: number) => void }) {
  const p = nurseProgress(c);
  const text = buildNurseRecord(c);
  return (
    <div className="space-y-3">
      {p.tasks.length > 0 && (
        <div className="space-y-2 rounded-xl border-2 border-amber-400 bg-amber-50 p-3 text-sm" data-testid="record-incomplete">
          <p className="font-bold">未評価の項目が {p.tasks.length} 項目あります（{p.tasks.slice(0, 4).map((t) => t.label).join("、")}{p.tasks.length > 4 ? " ほか" : ""}）。未評価がある合計は確定値として記録していません。</p>
          <button type="button" className={btn.secondary} onClick={() => go(1)}>
            採点に戻る
          </button>
        </div>
      )}
      {c.entry === "switch" && firstState(c) === "missing" && (
        <p className="rounded-lg bg-amber-50 p-2 text-sm text-amber-900" data-testid="first-missing">
          初回導入時のスコアが未入力です（摘要欄に記載する値）。「1. 疾患・薬剤を選ぶ」で、カルテ・紹介状から写してください。
        </p>
      )}
      {p.warnings.length > 0 && (
        <p className="rounded-lg bg-rose-50 p-2 text-sm font-bold text-rose-900" data-testid="record-conflict">
          ⚠ {p.warnings.join("、")}
        </p>
      )}
      <ScoreReviewBox c={c} go={go} />
      <SelfCheck c={c} up={up} go={go} />
      <CopyBox title="看護師の観察・評価記録" who="内容を確認してから、看護記録に貼り付けます" text={text} testId="out-nurse" />
      <ResultBars c={c} onJump={() => go(1)} />
    </div>
  );
}

export function NurseFlow({ c, up, step, setStep }: { c: CaseState; up: Up; step: number; setStep: (n: number) => void }) {
  const [guideOpen, setGuideOpen] = useState(false);
  useEffect(() => {
    // 初めてのときだけ自動で開く（見たかどうかはこのPCのブラウザ内に記録）
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (!firstGuideSeen()) setGuideOpen(true);
  }, []);
  const at = Math.max(0, Math.min(step, STEPS.length - 1));
  const go = (i: number) => {
    setStep(Math.max(0, Math.min(STEPS.length - 1, i)));
    window.scrollTo({ top: 0 });
  };
  return (
    <div className="space-y-4" data-testid={`nstep-${at}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <StepBar at={at} go={go} />
        <button type="button" className={btn.small} onClick={() => setGuideOpen(true)} data-testid="open-first-guide">
          📖 はじめてガイド
        </button>
      </div>
      <FirstGuide open={guideOpen} onClose={() => setGuideOpen(false)} />
      {at !== 1 && (
        <p className="rounded-lg bg-sky-50 px-3 py-2 text-sm text-slate-800" data-testid="now-step">
          <span className="mr-1 rounded bg-sky-700 px-1.5 py-0.5 text-xs font-bold text-white">いま</span>
          {at === 0 ? "患者さんの疾患と、予定の薬剤を選んでいます（採点する項目がここで決まります）" : "看護記録の内容を確認して、コピーします"}
        </p>
      )}
      {at === 0 && <SelectStep c={c} up={up} />}
      {at === 1 && <ScoreStep c={c} up={up} go={go} />}
      {at === 2 && <RecordStep c={c} up={up} go={go} />}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-4">
        {at > 0 ? (
          <button type="button" className={btn.secondary} onClick={() => go(at - 1)}>
            ← 戻る
          </button>
        ) : (
          <span />
        )}
        {at === 0 && (
          <span className="flex items-center gap-2">
            {!c.disease && <span className="text-xs text-amber-800">疾患を選んでください</span>}
            <button type="button" className={btn.primary} disabled={!c.disease} onClick={() => go(1)} data-testid="next">
              次へ：観察して採点する →
            </button>
          </span>
        )}
      </div>
    </div>
  );
}
