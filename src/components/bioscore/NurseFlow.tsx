"use client";

// バイオスコア：看護師が診察前にスコアをつけ、看護記録にコピーする流れ（3段階）
// 1. 疾患・薬剤を選ぶ → 2. 観察して採点する → 3. 看護記録をコピー
// 採点画面の上に「あと何が足りないか」「次にすること」を、実際の入力状況に合わせて出す。
import { useState } from "react";
import { ALL_DRUGS, eligibility } from "@/data/bioscore/drugs";
import { type Mark, type RegionId } from "@/lib/bioscore/engine";
import { current, metricsFor, type CaseState } from "@/lib/bioscore/case";
import { buildNurseRecord, nextStepText, nurseProgress, type Task } from "@/lib/bioscore/nurse";
import { ScoreSheet } from "@/components/bioscore/ScoreSheet";
import { CopyBox, NumberField, Section, TextField, btn } from "@/components/bioscore/ui";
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
      el.scrollIntoView({ block: "center" });
      const target = el.querySelector<HTMLElement>("input:not([disabled]), button[data-value]:not([disabled])");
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
                  onClick={() => up((s) => ({ ...s, plan: { ...s.plan, drugId: on ? null : d.id } }))}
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
          {needDates && (
            <TextField label="投与開始予定日（かゆみを記録する3日間＝2日前・前日・当日を決めるため）" type="date" value={c.plan.plannedStart} onChange={(v) => up((s) => ({ ...s, plan: { ...s.plan, plannedStart: v } }))} testId="planned-start" />
          )}
        </Section>
      )}
    </div>
  );
}

/** 採点画面の上に出す案内 */
function Guide({ c, onJump }: { c: CaseState; onJump: (t: Task) => void }) {
  const p = nurseProgress(c);
  const n = nextStepText(p);
  return (
    <div className={`sticky top-2 z-20 space-y-2 rounded-xl border-2 p-3 shadow-sm ${p.complete ? "border-emerald-500 bg-emerald-50" : "border-amber-400 bg-amber-50"}`} data-testid="guide">
      <div className="flex flex-wrap items-center gap-2">
        <p className="text-base font-bold text-slate-900" data-testid="guide-text">
          {p.complete ? "✅ " : "👉 次にすること："}
          {n.headline}
        </p>
        {n.button && (
          <button type="button" className={btn.primary} onClick={() => onJump(p.tasks[0])} data-testid="guide-jump">
            {n.button}
          </button>
        )}
      </div>
      {!p.complete && (
        <details>
          <summary className="cursor-pointer text-xs text-slate-700" data-testid="guide-missing-count">
            まだ入っていない項目：{p.tasks.length}項目（押すと一覧）
          </summary>
          <ul className="mt-1 flex flex-wrap gap-1.5" data-testid="guide-missing">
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
  );
}

function ScoreStep({ c, up, go }: { c: CaseState; up: Up; go: (i: number) => void }) {
  const a = current(c);
  const [region, setRegion] = useState<RegionId>("head");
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
    if (t.region) setRegion(t.region);
    focusField(t.key);
  };
  if (!c.disease) return <p className="rounded-lg bg-amber-50 p-3">先に「1. 疾患・薬剤を選ぶ」で疾患を選んでください。</p>;
  const p = nurseProgress(c);
  return (
    <div className="space-y-4">
      <Guide c={c} onJump={jump} />
      <div className="flex flex-wrap items-end gap-3 rounded-lg bg-slate-50 p-3">
        <TextField label="評価日" type="date" value={a.date} onChange={(v) => setA({ date: v })} testId="eval-date" />
        <TextField label="評価者（職種など）" value={a.evaluator ?? ""} onChange={(v) => setA({ evaluator: v })} placeholder="例：看護師" />
        <p className="text-xs text-slate-600">入力はこのPCのブラウザ内に自動保存されます（外部には送りません）。</p>
      </div>
      <ScoreSheet disease={c.disease} metrics={metricsFor(c)} marks={a.marks} setMark={setMark} age={c.age} plannedStart={c.plan.plannedStart} region={region} setRegion={setRegion} />
      <div className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border-2 p-3 ${p.complete ? "border-emerald-500 bg-emerald-50" : "border-slate-200 bg-white"}`}>
        <p className="text-sm font-bold">{p.complete ? "採点が完了しました。看護記録をコピーできます" : `まだ ${p.tasks.length} 項目が未評価です（未評価のままでも記録はコピーできます。0点にはなりません）`}</p>
        <button type="button" className={btn.primary} onClick={() => go(2)} data-testid="to-record">
          看護記録をコピーへ →
        </button>
      </div>
    </div>
  );
}

function RecordStep({ c, go }: { c: CaseState; go: (i: number) => void }) {
  const p = nurseProgress(c);
  const text = buildNurseRecord(c);
  return (
    <div className="space-y-3">
      {!p.complete && (
        <div className="space-y-2 rounded-xl border-2 border-amber-400 bg-amber-50 p-3 text-sm" data-testid="record-incomplete">
          <p className="font-bold">未評価の項目が {p.tasks.length} 項目あります。全身合計は確定値として記録していません。</p>
          <button type="button" className={btn.secondary} onClick={() => go(1)}>
            採点に戻る
          </button>
        </div>
      )}
      <CopyBox title="看護師の観察・評価記録" who="看護記録に貼り付けます" text={text} testId="out-nurse" />
    </div>
  );
}

export function NurseFlow({ c, up, step, setStep }: { c: CaseState; up: Up; step: number; setStep: (n: number) => void }) {
  const at = Math.max(0, Math.min(step, STEPS.length - 1));
  const go = (i: number) => {
    setStep(Math.max(0, Math.min(STEPS.length - 1, i)));
    window.scrollTo({ top: 0 });
  };
  return (
    <div className="space-y-4" data-testid={`nstep-${at}`}>
      <StepBar at={at} go={go} />
      {at === 0 && <SelectStep c={c} up={up} />}
      {at === 1 && <ScoreStep c={c} up={up} go={go} />}
      {at === 2 && <RecordStep c={c} go={go} />}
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
