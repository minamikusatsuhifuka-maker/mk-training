"use client";

// バイオスコア：①新規導入 ②バイオスイッチ ③継続投与・経過評価 の流れ
// いまどこにいるか・次に何をするかを常に表示する。基準値との比較は採点を「確定」した後だけ出す。
import { useState, type ReactNode } from "react";
import { DRUG_BY_ID, ALL_DRUGS, eligibility, indicationOf, regimenFor } from "@/data/bioscore/drugs";
import { EVENT_LABEL, METRIC_LABEL, calcIndex, type DiseaseId, type Mark, type MetricId } from "@/lib/bioscore/engine";
import { SWITCH_REASON_OPTIONS, buildChecks, buildOutputs, current, eventOf, metricsFor, type CaseState, type CheckItem, type LabState } from "@/lib/bioscore/case";
import { ScoreSheet } from "@/components/bioscore/ScoreSheet";
import { CriteriaCompare, HistoryCompare, TimeSeries } from "@/components/bioscore/Compare";
import { HistoryEditor } from "@/components/bioscore/History";
import { ConfirmButton, CopyBox, FactLine, NumberField, Section, StatusChip, TextField, btn } from "@/components/bioscore/ui";

type Up = (f: (c: CaseState) => CaseState) => void;
type StepId = "cond" | "history" | "plan" | "score" | "compare" | "checks" | "outputs";

const STEP_LABEL: Record<StepId, string> = {
  cond: "患者さんの条件",
  history: "治療歴",
  plan: "予定の薬剤",
  score: "採点",
  compare: "基準・経過との比較",
  checks: "投与前・請求前チェック",
  outputs: "記録のコピー",
};
const NEXT_HINT: Record<StepId, string> = {
  cond: "疾患・傷病名・年齢（小児は体重）を入れます。",
  history: "これまでの生物学的製剤を古い順に1行ずつ入れ、開始時のスコアを写します。",
  plan: "これから使う薬剤・規格・投与量・開始予定日を選びます。",
  score: "部位ごとに点数を入れ、最後に「採点を確定する」を押します。",
  compare: "確定したスコアと、薬剤の数値基準・これまでの経過を見比べます。",
  checks: "前治療・医師要件・検査などを入れ、⚠・□の項目をなくします。",
  outputs: "必要な文章をコピーして、カルテ・医師・医事に渡します。",
};

export function stepsFor(entry: CaseState["entry"]): StepId[] {
  return entry === "new" ? ["cond", "plan", "score", "compare", "checks", "outputs"] : ["cond", "history", "plan", "score", "compare", "checks", "outputs"];
}

const DISEASES: { id: DiseaseId; name: string; hint: string; diag: string }[] = [
  { id: "ad", name: "アトピー性皮膚炎", hint: "EASI・IGA・BSA、ミチーガはかゆみ（NRS/VAS・かゆみスコア）", diag: "アトピー性皮膚炎" },
  { id: "pn", name: "結節性痒疹", hint: "結節の数（IGA PN-S）・かゆみNRS・かゆみスコア", diag: "結節性痒疹" },
  { id: "pso", name: "尋常性乾癬", hint: "PASI・BSA・PGA", diag: "尋常性乾癬" },
];

function StepBar({ steps, at, go }: { steps: StepId[]; at: number; go: (i: number) => void }) {
  return (
    <nav aria-label="進み具合" className="space-y-2">
      <ol className="flex flex-wrap gap-1.5">
        {steps.map((s, i) => (
          <li key={s}>
            <button
              type="button"
              onClick={() => go(i)}
              aria-current={i === at ? "step" : undefined}
              className={`rounded-full px-3 py-1 text-xs font-medium ${i === at ? "bg-teal-700 text-white" : i < at ? "bg-teal-100 text-teal-900" : "bg-slate-100 text-slate-600"}`}
            >
              {i + 1}. {STEP_LABEL[s]}
              {i === at && " ← いまここ"}
            </button>
          </li>
        ))}
      </ol>
      <p className="rounded-lg bg-teal-50 px-3 py-2 text-sm text-teal-900" data-testid="now-hint">
        <b>いまここ：{STEP_LABEL[steps[at]]}</b>　{NEXT_HINT[steps[at]]}
      </p>
    </nav>
  );
}

function Nav({ at, last, go, nextLabel, nextDisabled, hint }: { at: number; last: number; go: (i: number) => void; nextLabel?: string; nextDisabled?: boolean; hint?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-4">
      {at > 0 ? (
        <button type="button" className={btn.secondary} onClick={() => go(at - 1)}>
          ← 戻る
        </button>
      ) : (
        <span />
      )}
      <div className="flex items-center gap-2">
        {hint && <span className="text-xs text-amber-800">{hint}</span>}
        {at < last && (
          <button type="button" className={btn.primary} onClick={() => go(at + 1)} disabled={nextDisabled} data-testid="next">
            {nextLabel ?? "次へ"} →
          </button>
        )}
      </div>
    </div>
  );
}

// ------------------------------------------------------------------
function CondStep({ c, up }: { c: CaseState; up: Up }) {
  return (
    <div className="space-y-4">
      <Section title="疾患を選ぶ">
        <div className="grid gap-2 sm:grid-cols-3">
          {DISEASES.map((d) => (
            <button
              key={d.id}
              type="button"
              data-testid={`disease-${d.id}`}
              aria-pressed={c.disease === d.id}
              onClick={() => up((s) => ({ ...s, disease: d.id, diagnosis: s.diagnosis || d.diag, plan: s.disease === d.id ? s.plan : { ...s.plan, drugId: null, spec: "" } }))}
              className={`rounded-xl border-2 px-4 py-3 text-left ${c.disease === d.id ? "border-teal-700 bg-teal-50" : "border-slate-200 bg-white hover:border-teal-400"}`}
            >
              <span className="block text-base font-bold">{c.disease === d.id ? "✔ " : ""}{d.name}</span>
              <span className="text-xs text-slate-600">{d.hint}</span>
            </button>
          ))}
        </div>
      </Section>
      <Section title="傷病名・年齢・体重" sub="患者さんの名前・IDは入力しません。">
        <div className="grid gap-3 sm:grid-cols-2">
          <TextField label="レセプトの傷病名（例：アトピー性皮膚炎）" value={c.diagnosis} onChange={(v) => up((s) => ({ ...s, diagnosis: v }))} testId="diagnosis" />
          <div className="flex flex-wrap items-end gap-4">
            <NumberField label="年齢" unit="歳" min={0} max={120} value={c.age} onChange={(n) => up((s) => ({ ...s, age: n }))} testId="age" width="w-20" />
            <NumberField label="体重" unit="kg" min={1} max={200} value={c.weight} onChange={(n) => up((s) => ({ ...s, weight: n }))} testId="weight" width="w-20" />
          </div>
        </div>
        <p className="text-xs text-slate-600">体重は小児の用量・対象の判定と、デュピクセントの小児の摘要欄に使います。7歳以下はEASIの部位係数が変わります。</p>
      </Section>
    </div>
  );
}

function PlanStep({ c, up }: { c: CaseState; up: Up }) {
  const ev = eventOf(c);
  const drugs = ALL_DRUGS.filter((d) => c.disease && d.indications.some((i) => i.disease === c.disease));
  const ind = indicationOf(c.plan.drugId, c.disease);
  const reg = ind ? regimenFor(ind, c.age, c.weight) : null;
  const last = c.courses[c.courses.length - 1];
  const setPlan = (p: Partial<CaseState["plan"]>) => up((s) => ({ ...s, plan: { ...s.plan, ...p } }));
  return (
    <div className="space-y-4">
      {c.entry !== "new" && last && (
        <div className="flex flex-wrap items-center gap-2 rounded-lg bg-slate-50 p-3 text-sm">
          現在の薬剤：<b>{DRUG_BY_ID[last.drugId]?.name ?? "未選択"}</b>
          <button type="button" className={btn.small} data-testid="keep-current" onClick={() => setPlan({ drugId: last.drugId, spec: "", plannedStart: s0(c) })}>
            この薬剤を続ける（継続・再開）
          </button>
        </div>
      )}
      <Section title="薬剤を選ぶ" sub="選んだ疾患に使える薬剤だけを表示しています。年齢・体重で対象外のものは理由を表示します。">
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
                onClick={() => setPlan({ drugId: d.id, spec: i.specs.length === 1 ? i.specs[0] : "", initialMg: null, maintMg: null, intervalWeeks: null })}
                className={`rounded-xl border-2 px-3 py-2 text-left ${on ? "border-teal-700 bg-teal-50" : el.ok ? "border-slate-200 bg-white hover:border-teal-400" : "border-slate-200 bg-slate-100 text-slate-500"}`}
              >
                <span className="block font-bold">
                  {on ? "✔ " : ""}
                  {d.name}
                  {d.legacy && <span className="ml-1 text-[11px] font-normal">（既存登録・公式資料確認）</span>}
                </span>
                <span className="block text-xs">{i.ageText}</span>
                {!el.ok && <span className="block text-xs font-bold text-rose-800">⚠ {el.reason}</span>}
                {el.ok && el.warn && <span className="block text-xs text-amber-800">{el.warn}</span>}
              </button>
            );
          })}
        </div>
      </Section>
      {ind && (
        <Section title="規格・投与量・投与間隔・開始予定日">
          <div className="flex flex-wrap gap-1.5">
            {ind.specs.map((sp) => (
              <button key={sp} type="button" data-testid={`spec-${sp}`} aria-pressed={c.plan.spec === sp} onClick={() => setPlan({ spec: sp })} className={`rounded-lg border px-3 py-1.5 text-sm ${c.plan.spec === sp ? "border-teal-700 bg-teal-700 font-bold text-white" : "border-slate-300 bg-white"}`}>
                {sp}
              </button>
            ))}
          </div>
          <div className="rounded-lg bg-sky-50 p-2 text-sm">
            {reg ? (
              <>
                この年齢・体重の用法：<b>{reg.text}</b>（{reg.spec}） <StatusChip status={reg.status} />
                <button type="button" className={`${btn.small} ml-2`} data-testid="fill-regimen" onClick={() => setPlan({ initialMg: reg.initialMg, maintMg: reg.maintMg, intervalWeeks: reg.intervalWeeks })}>
                  この用法を下に入れる
                </button>
              </>
            ) : (
              <span className="text-amber-900">年齢・体重から用法を決められません（年齢・体重を入れるか、医師確認）。</span>
            )}
          </div>
          <div className="flex flex-wrap items-end gap-4">
            <NumberField label="初回量" unit="mg" min={0} value={c.plan.initialMg} onChange={(n) => setPlan({ initialMg: n })} testId="initial-mg" width="w-24" />
            <NumberField label="維持量" unit="mg" min={0} value={c.plan.maintMg} onChange={(n) => setPlan({ maintMg: n })} testId="maint-mg" width="w-24" />
            <NumberField label="間隔" unit="週ごと" min={1} max={52} value={c.plan.intervalWeeks} onChange={(n) => setPlan({ intervalWeeks: n })} testId="interval" width="w-20" />
            <TextField label="開始予定日" type="date" value={c.plan.plannedStart} onChange={(v) => setPlan({ plannedStart: v })} testId="planned-start" />
          </div>
          <div className="flex flex-wrap gap-2">
            {(["out", "in"] as const).map((r) => (
              <button key={r} type="button" aria-pressed={c.plan.route === r} onClick={() => setPlan({ route: r })} className={`rounded-lg border px-3 py-1.5 text-sm ${c.plan.route === r ? "border-teal-700 bg-teal-700 font-bold text-white" : "border-slate-300 bg-white"}`}>
                {r === "out" ? "院外処方（自己注射）" : "院内注射"}
              </button>
            ))}
          </div>
          <ul className="text-xs">
            <FactLine f={DRUG_BY_ID[c.plan.drugId!].selfInjection} />
          </ul>
        </Section>
      )}
      {ind && (
        <Section title="この薬剤で採点する項目" sub="基準の数値は、採点を確定した後に表示します（数値に合わせて採点しないため）。" tone="sky">
          <p className="text-sm">
            区分：<b data-testid="event">{ev ? EVENT_LABEL[ev] : "—"}</b>
          </p>
          <ul className="ml-5 list-disc text-sm">
            {ind.requiredMetrics.map((m) => (
              <li key={m}>{METRIC_LABEL[m]}</li>
            ))}
          </ul>
        </Section>
      )}
    </div>
  );
}
const s0 = (c: CaseState) => c.plan.plannedStart;

function ScoreStep({ c, up }: { c: CaseState; up: Up }) {
  const a = current(c);
  const ms: MetricId[] = metricsFor(c);
  const locked = !!a.finalized;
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
  if (!c.disease) return <p>先に疾患を選んでください。</p>;
  const missing = ms.filter((m) => {
    if (m === "vasMin3d") return false;
    const v = metricsValue(c, m);
    return v !== "value";
  });
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3 rounded-lg bg-slate-50 p-3">
        <TextField label="評価日" type="date" value={a.date} disabled={locked} onChange={(v) => setA({ date: v })} testId="eval-date" />
        <TextField label="評価者（職種など）" value={a.evaluator ?? ""} disabled={locked} onChange={(v) => setA({ evaluator: v })} placeholder="例：看護師" />
        <p className="text-xs text-slate-600">入力は自動でこのPCのブラウザ内に保存されます（外部には送りません）。</p>
      </div>
      {locked && (
        <div className="flex flex-wrap items-center gap-2 rounded-lg bg-slate-700 px-3 py-2 text-sm text-white">
          🔒 採点は確定済みです。
          <ConfirmButton label="確定を取り消して直す" question="確定を取り消して点数を直しますか？" className="rounded bg-white px-2 py-1 text-xs text-slate-800" onConfirm={() => setA({ finalized: false })} />
        </div>
      )}
      <ScoreSheet disease={c.disease} metrics={ms} marks={a.marks} setMark={setMark} age={c.age} disabled={locked} plannedStart={c.plan.plannedStart} />
      {!locked && (
        <div className="space-y-2 rounded-xl border-2 border-teal-600 bg-white p-3">
          <p className="text-sm">
            {missing.length ? (
              <>
                まだ値がない項目：<b>{missing.map((m) => METRIC_LABEL[m]).join("、")}</b>（未評価・医師確認のまま確定できます。0点にはなりません）
              </>
            ) : (
              "必要な項目はすべて入力されています。"
            )}
          </p>
          <ConfirmButton label="✅ 採点を確定する" question="この点数で確定しますか？確定後に基準との比較を表示します。" className={btn.primary} onConfirm={() => setA({ finalized: true })} testId="finalize" />
        </div>
      )}
    </div>
  );
}
function metricsValue(c: CaseState, m: MetricId) {
  const a = current(c);
  if (m === "easi" || m === "headEasi") return calcIndex("easi", a.marks, c.age).status === "done" ? "value" : "no";
  if (m === "pasi") return calcIndex("pasi", a.marks, c.age).status === "done" ? "value" : "no";
  const key: Partial<Record<MetricId, string[]>> = {
    iga: ["ad.iga"],
    bsa: ["ad.bsa"],
    psoBsa: ["pso.bsa"],
    pga: ["pso.pga"],
    nrs: ["nrs.itch"],
    itch: ["itch.score"],
    pnCount: ["pn.count"],
    igaPnS: ["pn.count"],
    nrsMin3d: ["nrs.d1", "nrs.d2", "nrs.d3"],
    itchMin3d: ["itch.d1", "itch.d2", "itch.d3"],
  };
  return (key[m] ?? []).every((k) => typeof a.marks[k] === "number") ? "value" : "no";
}

function CompareStep({ c, go, scoreIdx }: { c: CaseState; go: (i: number) => void; scoreIdx: number }) {
  const a = current(c);
  const ms = metricsFor(c);
  const [metric, setMetric] = useState<MetricId>(ms[0]);
  return (
    <div className="space-y-4">
      {!a.finalized ? (
        <div className="space-y-2 rounded-xl border-2 border-amber-300 bg-amber-50 p-4 text-sm text-amber-900" data-testid="not-finalized">
          <p className="font-bold">採点がまだ確定していません。</p>
          <p>基準に合わせて点数をつけることがないよう、比較は採点を「確定」した後に表示します。</p>
          <button type="button" className={btn.primary} onClick={() => go(scoreIdx)}>
            採点に戻る
          </button>
        </div>
      ) : (
        <Section title="数値基準との比較（採点確定済み）">
          <CriteriaCompare c={c} a={a} />
        </Section>
      )}
      {c.courses.length > 0 && (
        <Section title="初回導入時・前回切替時・現在・予定薬剤の比較" sub="治療歴の画面で入れたスコアと、今回のスコアを並べます。">
          <HistoryCompare c={c} metrics={ms.filter((m) => m !== "vasMin3d")} />
        </Section>
      )}
      {(c.courses.length > 0 || c.assessments.length > 1) && (
        <Section title="経過のグラフ">
          <div className="flex flex-wrap gap-1.5">
            {ms
              .filter((m) => m !== "vasMin3d")
              .map((m) => (
                <button key={m} type="button" aria-pressed={metric === m} onClick={() => setMetric(m)} className={`rounded-lg border px-2.5 py-1 text-xs ${metric === m ? "border-teal-700 bg-teal-700 text-white" : "border-slate-300 bg-white"}`}>
                  {METRIC_LABEL[m]}
                </button>
              ))}
          </div>
          <TimeSeries c={c} metric={metric} />
        </Section>
      )}
    </div>
  );
}

// ------------------------------------------------------------------
const CHECK_UI: Record<CheckItem["status"], { icon: string; cls: string; label: string }> = {
  ok: { icon: "✔", cls: "bg-emerald-50 border-emerald-200", label: "OK" },
  missing: { icon: "□", cls: "bg-white border-slate-300", label: "未入力" },
  mismatch: { icon: "⚠", cls: "bg-rose-50 border-rose-300", label: "不一致" },
  confirm: { icon: "？", cls: "bg-amber-50 border-amber-300", label: "要確認" },
};

export function CheckList({ items }: { items: CheckItem[] }) {
  const groups: CheckItem["group"][] = ["投与前", "請求前"];
  const count = (s: CheckItem["status"]) => items.filter((x) => x.status === s).length;
  return (
    <div className="space-y-3" data-testid="checklist">
      <div className="flex flex-wrap gap-2 text-sm">
        {(["mismatch", "missing", "confirm", "ok"] as const).map((s) => (
          <span key={s} className={`rounded-lg border px-2.5 py-1 ${CHECK_UI[s].cls}`} data-testid={`count-${s}`}>
            {CHECK_UI[s].icon} {CHECK_UI[s].label} {count(s)}
          </span>
        ))}
      </div>
      {groups.map((g) => (
        <div key={g} className="space-y-1">
          <h4 className="text-sm font-bold">{g}チェック</h4>
          <ul className="space-y-1">
            {items
              .filter((x) => x.group === g)
              .sort((a, b) => ["mismatch", "missing", "confirm", "ok"].indexOf(a.status) - ["mismatch", "missing", "confirm", "ok"].indexOf(b.status))
              .map((x) => (
                <li key={x.id} className={`flex flex-wrap items-start gap-2 rounded-lg border px-2.5 py-1.5 text-sm ${CHECK_UI[x.status].cls}`} data-status={x.status}>
                  <span className="w-20 shrink-0 whitespace-nowrap font-bold">
                    {CHECK_UI[x.status].icon} {CHECK_UI[x.status].label}
                  </span>
                  <span className="font-bold">{x.label}</span>
                  <span className="text-slate-700">{x.detail}</span>
                  {x.who && <span className="rounded bg-white px-1.5 text-xs font-bold text-slate-800 ring-1 ring-slate-300">{x.who}</span>}
                </li>
              ))}
          </ul>
        </div>
      ))}
      <p className="text-xs text-slate-600">このチェックは記載漏れ・日付や適応の不一致を見つけるための補助です。返戻・査定がないことを保証するものではありません。</p>
    </div>
  );
}

function ChecksStep({ c, up }: { c: CaseState; up: Up }) {
  const ind = indicationOf(c.plan.drugId, c.disease);
  const ev = eventOf(c);
  const P = (p: Partial<CaseState["prior"]>) => up((s) => ({ ...s, prior: { ...s.prior, ...p } }));
  const isNemo = c.plan.drugId?.startsWith("mitchga") && c.disease === "ad";
  const priorOptions = ind?.priorTx.filter((f) => /要件[アイウ]/.test(f.text)).map((f) => f.text.replace(/：.*/, "")) ?? [];
  return (
    <div className="space-y-4">
      <Section title="前治療と理由" sub="実際に行った内容だけを入れます。分からないものは空欄のまま（チェックで「未入力」と出ます）。">
        <div className="grid gap-3 sm:grid-cols-2">
          <TextField label="外用薬（例：ストロングステロイド外用）" value={c.prior.topical} onChange={(v) => P({ topical: v })} testId="prior-topical" />
          <NumberField label="外用の期間" unit="週" min={0} value={c.prior.topicalWeeks} onChange={(n) => P({ topicalWeeks: n })} testId="prior-topical-weeks" width="w-20" />
          {isNemo && <TextField label="内服薬（抗ヒスタミン薬・抗アレルギー薬）" value={c.prior.oral} onChange={(v) => P({ oral: v })} testId="prior-oral" />}
          {isNemo && <NumberField label="内服の期間" unit="週" min={0} value={c.prior.oralWeeks} onChange={(n) => P({ oralWeeks: n })} testId="prior-oral-weeks" width="w-20" />}
          <TextField label="期間が足りない・使えない理由（あれば）" value={c.prior.shortReason} onChange={(v) => P({ shortReason: v })} wide />
          {ev === "new" && <TextField label="既存治療で効果不十分の内容" value={c.inadequateReason} onChange={(v) => up((s) => ({ ...s, inadequateReason: v }))} testId="inadequate" wide />}
        </div>
        {(ev === "switch" || ev === "reswitch") && (
          <div className="space-y-2">
            <p className="text-sm text-slate-700">切替の理由</p>
            <div className="flex flex-wrap gap-1.5">
              {SWITCH_REASON_OPTIONS.map((r) => (
                <button
                  key={r}
                  type="button"
                  aria-pressed={c.switchReasons.includes(r)}
                  onClick={() => up((s) => ({ ...s, switchReasons: s.switchReasons.includes(r) ? s.switchReasons.filter((y) => y !== r) : [...s.switchReasons, r] }))}
                  className={`rounded-lg border px-2.5 py-1 text-xs ${c.switchReasons.includes(r) ? "border-teal-700 bg-teal-700 text-white" : "border-slate-300 bg-white"}`}
                  data-testid={`switch-reason-${r}`}
                >
                  {r}
                </button>
              ))}
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <TextField label="理由の補足" value={c.switchReasonText} onChange={(v) => up((s) => ({ ...s, switchReasonText: v }))} />
              <TextField label="残っている症状（かゆみ・顔面など）" value={c.residual} onChange={(v) => up((s) => ({ ...s, residual: v }))} />
            </div>
          </div>
        )}
      </Section>
      {ind && (
        <Section title="要件の区分（摘要欄に書くもの）" sub="区分は医師・医事が決めます。決まったものを選んでください。">
          {ind.doctorReq.options.length > 0 && (
            <label className="flex flex-col gap-1 text-sm">
              医師要件
              <select className="rounded-lg border border-slate-300 px-2 py-1.5" value={c.doctorReq} onChange={(e) => up((s) => ({ ...s, doctorReq: e.target.value }))} data-testid="doctor-req">
                <option value="">未選択</option>
                {ind.doctorReq.options.map((o) => (
                  <option key={o}>{o}</option>
                ))}
              </select>
            </label>
          )}
          {priorOptions.length > 0 && (
            <label className="flex flex-col gap-1 text-sm">
              前治療要件
              <select className="rounded-lg border border-slate-300 px-2 py-1.5" value={c.prior.priorReq} onChange={(e) => P({ priorReq: e.target.value })} data-testid="prior-req">
                <option value="">未選択</option>
                {priorOptions.map((o) => (
                  <option key={o}>{o}</option>
                ))}
              </select>
            </label>
          )}
          <label className="inline-flex items-center gap-2 text-sm">
            <input type="checkbox" checked={c.facilityChecked} onChange={(e) => up((s) => ({ ...s, facilityChecked: e.target.checked }))} data-testid="facility" />
            施設要件を医事で確認した
          </label>
        </Section>
      )}
      {ind && ind.labs.length > 0 && (
        <Section title="検査・安全性の確認" sub="実施・予定・対象外を選びます。自動では「実施済み」にしません。">
          <ul className="space-y-2">
            {ind.labs.map((l) => (
              <li key={l.name} className="rounded-lg border border-slate-200 p-2 text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <b>{l.name}</b>
                  <StatusChip status={l.status} />
                </div>
                <p className="text-xs text-slate-600">
                  何を見る：{l.what}／なぜ：{l.why}／いつ：{l.when}
                </p>
                {l.status === "確認済" && (
                  <div className="mt-1 flex flex-wrap items-center gap-2">
                    {(["done", "planned", "na"] as LabState[]).map((st) => (
                      <button
                        key={st}
                        type="button"
                        aria-pressed={c.labs[l.name] === st}
                        onClick={() => up((s) => ({ ...s, labs: { ...s.labs, [l.name]: s.labs[l.name] === st ? "" : st } }))}
                        className={`rounded border px-2 py-0.5 text-xs ${c.labs[l.name] === st ? "border-teal-700 bg-teal-700 text-white" : "border-slate-300 bg-white"}`}
                      >
                        {st === "done" ? "実施済み" : st === "planned" ? "予定" : "対象外"}
                      </button>
                    ))}
                    {c.labs[l.name] === "done" && (
                      <input type="date" className="rounded border border-slate-300 px-2 py-0.5 text-xs" value={c.labDates[l.name] ?? ""} onChange={(e) => up((s) => ({ ...s, labDates: { ...s.labDates, [l.name]: e.target.value } }))} aria-label={`${l.name}の実施日`} />
                    )}
                  </div>
                )}
              </li>
            ))}
          </ul>
          <TextField label="併用している薬（生物学的製剤・JAK阻害薬など）" value={c.concomitant} onChange={(v) => up((s) => ({ ...s, concomitant: v }))} wide />
        </Section>
      )}
      {ind && ind.karte.length > 0 && (
        <Section title="カルテに書いたか">
          <div className="space-y-1">
            {ind.karte.map((k) => (
              <label key={k} className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={!!c.karteDone[k]} onChange={(e) => up((s) => ({ ...s, karteDone: { ...s.karteDone, [k]: e.target.checked } }))} />
                {k}
              </label>
            ))}
          </div>
          <TextField label="医師が確認した内容" value={c.doctorConfirm} onChange={(v) => up((s) => ({ ...s, doctorConfirm: v }))} wide />
        </Section>
      )}
      <Section title="チェック結果" tone="sky">
        <CheckList items={buildChecks(c)} />
      </Section>
    </div>
  );
}

function OutputsStep({ c }: { c: CaseState }) {
  const o = buildOutputs(c);
  return (
    <div className="space-y-3" data-testid="outputs">
      {!current(c).finalized && <p className="rounded-lg bg-amber-50 p-2 text-sm text-amber-900">採点が確定していません。確定前の値は「未確定」として扱ってください。</p>}
      <p className="text-sm text-slate-700">5種類の文章は、初回導入時・切替時・現在の情報を分けて書いています。「未評価」「医師確認」「院長確認」「医事確認」の項目は自動で埋めていません。</p>
      <CopyBox title="① 看護師の観察・評価記録" who="看護記録に貼る" text={o.nurse} testId="out-nurse" />
      <CopyBox title="② 医師確認用まとめ" who="医師に渡す（比較結果と未確認事項つき）" text={o.doctor} testId="out-doctor" />
      <CopyBox title="③ カルテ記載用の文章" who="カルテに貼る（実施した検査だけを記載）" text={o.karte} testId="out-karte" />
      <CopyBox title="④ レセプト摘要欄用の文章（案）" who="医事が最終確認してから使う" text={o.receipt} testId="out-receipt" />
      <CopyBox title="⑤ 医事スタッフ向け確認事項" who="医事に渡す" text={o.office} testId="out-office" />
    </div>
  );
}

// ------------------------------------------------------------------
export function CaseFlow({ c, up, step, setStep }: { c: CaseState; up: Up; step: number; setStep: (n: number) => void }) {
  const steps = stepsFor(c.entry);
  const at = Math.min(step, steps.length - 1);
  const id = steps[at];
  const go = (i: number) => {
    setStep(Math.max(0, Math.min(steps.length - 1, i)));
    if (typeof window !== "undefined") window.scrollTo({ top: 0 });
  };
  const ms = metricsFor(c);
  const nextBlocked = id === "cond" ? !c.disease : id === "plan" ? !c.plan.drugId : false;
  return (
    <div className="space-y-4" data-testid={`step-${id}`}>
      <StepBar steps={steps} at={at} go={go} />
      {id === "cond" && <CondStep c={c} up={up} />}
      {id === "history" && (
        <Section title="治療歴（生物学的製剤）" sub="初回導入時の情報は「確定」すると上書きされません。切替のたびに行を追加します。">
          <HistoryEditor c={c} up={up} metrics={ms} />
        </Section>
      )}
      {id === "plan" && <PlanStep c={c} up={up} />}
      {id === "score" && <ScoreStep c={c} up={up} />}
      {id === "compare" && <CompareStep c={c} go={go} scoreIdx={steps.indexOf("score")} />}
      {id === "checks" && <ChecksStep c={c} up={up} />}
      {id === "outputs" && <OutputsStep c={c} />}
      <Nav at={at} last={steps.length - 1} go={go} nextDisabled={nextBlocked} hint={nextBlocked ? (id === "cond" ? "疾患を選んでください" : "薬剤を選んでください") : undefined} nextLabel={at + 1 < steps.length ? `次へ：${STEP_LABEL[steps[at + 1]]}` : undefined} />
    </div>
  );
}
