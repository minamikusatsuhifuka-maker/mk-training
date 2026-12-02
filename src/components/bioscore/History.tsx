"use client";

// バイオスコア：治療歴（生物学的製剤を何剤でも行で追加）と、各治療の開始時スコア・経過評価
// 初回導入時の記録は「確定」すると書きかえられない（訂正は医師確認のうえ）。
import { ALL_DRUGS, DRUG_BY_ID } from "@/data/bioscore/drugs";
import { EVENT_LABEL, METRIC_LABEL, METRIC_UNIT, type MetricId } from "@/lib/bioscore/engine";
import { SWITCH_REASON_OPTIONS, eventOf, newAssessment, newCourse, type Assessment, type CaseState, type Course } from "@/lib/bioscore/case";
import { ConfirmButton, NumberField, TextField, btn } from "@/components/bioscore/ui";

type Up = (f: (c: CaseState) => CaseState) => void;

function ManualScores({ a, metrics, onChange, locked }: { a: Assessment; metrics: MetricId[]; onChange: (a: Assessment) => void; locked: boolean }) {
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-end gap-3">
        <TextField label="評価日" type="date" value={a.date} disabled={locked} onChange={(v) => onChange({ ...a, date: v })} testId={`adate-${a.id}`} />
        <label className="inline-flex items-center gap-2 text-sm">
          <input type="checkbox" checked={!!a.scoreUnknown} disabled={locked} onChange={(e) => onChange({ ...a, scoreUnknown: e.target.checked })} data-testid={`unknown-${a.id}`} />
          スコアが分からない（カルテ・紹介状に記録がない）
        </label>
      </div>
      {!a.scoreUnknown && (
        <div className="flex flex-wrap gap-3">
          {metrics
            .filter((m) => !m.endsWith("3d") || m === "nrsMin3d" || m === "itchMin3d")
            .map((m) => (
              <NumberField
                key={m}
                label={METRIC_LABEL[m]}
                unit={METRIC_UNIT[m]}
                min={0}
                step={0.05}
                width="w-24"
                disabled={locked}
                testId={`manual-${a.id}-${m}`}
                value={a.manual?.[m] ?? null}
                onChange={(n) => {
                  const manual = { ...(a.manual ?? {}) };
                  if (n === null) delete manual[m];
                  else manual[m] = n;
                  onChange({ ...a, manual });
                }}
              />
            ))}
        </div>
      )}
      <p className="text-xs text-slate-500">過去の記録はカルテの合計値を写します。空欄は「未評価」として扱い、0点にはしません。</p>
    </div>
  );
}

function CourseCard({ c, x, i, up, metrics }: { c: CaseState; x: Course; i: number; up: Up; metrics: MetricId[] }) {
  const set = (patch: Partial<Course>) => up((s) => ({ ...s, courses: s.courses.map((y) => (y.id === x.id ? { ...y, ...patch } : y)) }));
  const a = c.assessments.find((s) => s.courseId === x.id);
  const isFirst = i === 0;
  const locked = !!a?.finalized;
  const drugs = ALL_DRUGS.filter((d) => !c.disease || d.indications.some((ind) => ind.disease === c.disease));
  const prevSame = c.courses.slice(0, i).some((y) => y.drugId === x.drugId);
  const setA = (na: Assessment) => up((s) => ({ ...s, assessments: s.assessments.map((y) => (y.id === na.id ? na : y)) }));
  return (
    <div className="space-y-3 rounded-xl border-2 border-slate-200 bg-white p-3" data-testid={`course-${i + 1}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-base font-bold">
          {i + 1}剤目{isFirst && <span className="ml-2 rounded bg-teal-100 px-2 py-0.5 text-xs text-teal-900">初回導入</span>}
          {!isFirst && <span className="ml-2 rounded bg-sky-100 px-2 py-0.5 text-xs text-sky-900">{prevSame ? "再切替" : "切替"}</span>}
          {x.paused && <span className="ml-2 rounded bg-amber-100 px-2 py-0.5 text-xs text-amber-900">一時中止中</span>}
        </p>
        {!locked && (
          <ConfirmButton
            label="この行を削除"
            question={`${i + 1}剤目の行を削除しますか？`}
            className={btn.small}
            onConfirm={() => up((s) => ({ ...s, courses: s.courses.filter((y) => y.id !== x.id), assessments: s.assessments.filter((y) => y.courseId !== x.id) }))}
          />
        )}
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-slate-700">薬剤</span>
          <select value={x.drugId} disabled={locked} onChange={(e) => set({ drugId: e.target.value })} className="rounded-lg border border-slate-300 px-2 py-1.5 text-base disabled:bg-slate-100" data-testid={`course-drug-${i + 1}`}>
            <option value="">選んでください</option>
            {drugs.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
                {d.legacy ? "（既存登録）" : ""}
              </option>
            ))}
          </select>
        </label>
        <TextField label="規格・投与量・間隔（例：300mg 2週ごと）" value={x.spec} disabled={locked} onChange={(v) => set({ spec: v })} testId={`course-spec-${i + 1}`} />
        <TextField label="開始日" type="date" value={x.startDate} disabled={locked} onChange={(v) => set({ startDate: v })} testId={`course-start-${i + 1}`} />
        <TextField label="最終投与日" type="date" value={x.lastDoseDate} onChange={(v) => set({ lastDoseDate: v })} testId={`course-last-${i + 1}`} />
      </div>
      <div className="flex flex-wrap items-center gap-4 text-sm">
        <label className="inline-flex items-center gap-2">
          <input type="checkbox" checked={x.paused} onChange={(e) => set({ paused: e.target.checked })} data-testid={`course-paused-${i + 1}`} />
          現在は一時中止している
        </label>
        <NumberField label="投与間隔" unit="週" min={1} max={52} width="w-20" disabled={locked} value={x.intervalWeeks} onChange={(n) => set({ intervalWeeks: n })} />
      </div>
      {!isFirst && (
        <div className="space-y-1">
          <p className="text-sm text-slate-700">この薬剤に変えた理由</p>
          <div className="flex flex-wrap gap-1.5">
            {SWITCH_REASON_OPTIONS.map((r) => (
              <button
                key={r}
                type="button"
                aria-pressed={x.reasons.includes(r)}
                onClick={() => set({ reasons: x.reasons.includes(r) ? x.reasons.filter((y) => y !== r) : [...x.reasons, r] })}
                className={`rounded-lg border px-2.5 py-1 text-xs ${x.reasons.includes(r) ? "border-teal-700 bg-teal-700 text-white" : "border-slate-300 bg-white"}`}
              >
                {r}
              </button>
            ))}
          </div>
        </div>
      )}
      <TextField label="医師の確認・メモ" value={x.doctorNote} onChange={(v) => set({ doctorNote: v })} wide />
      <div className={`space-y-2 rounded-lg p-3 ${isFirst ? "bg-teal-50" : "bg-sky-50"}`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-bold">{isFirst ? "初回導入時のスコア（1剤目の開始時）" : `${i + 1}剤目の開始時（切替時）のスコア`}</p>
          {!a && (
            <button
              type="button"
              className={btn.small}
              data-testid={`add-start-score-${i + 1}`}
              onClick={() => {
                const na = newAssessment(isFirst ? "初回導入時" : "切替時", x.startDate);
                na.courseId = x.id;
                up((s) => ({ ...s, assessments: [...s.assessments, na] }));
              }}
            >
              ＋ 開始時のスコアを記録する
            </button>
          )}
          {a && locked && (
            <span className="flex flex-wrap items-center gap-2 text-xs">
              <span className="rounded bg-slate-700 px-2 py-0.5 font-bold text-white">🔒 確定済み（上書きしません）</span>
              <ConfirmButton label="訂正する" question="医師の確認のうえで訂正しますか？" className={btn.small} onConfirm={() => setA({ ...a, finalized: false })} />
            </span>
          )}
        </div>
        {a && <ManualScores a={a} metrics={metrics} onChange={setA} locked={locked} />}
        {a && !locked && (
          <button type="button" className={btn.small} data-testid={`lock-start-${i + 1}`} onClick={() => setA({ ...a, finalized: true })}>
            🔒 この記録を確定する
          </button>
        )}
      </div>
    </div>
  );
}

export function HistoryEditor({ c, up, metrics }: { c: CaseState; up: Up; metrics: MetricId[] }) {
  const ev = eventOf(c);
  const progress = c.assessments.filter((a) => a.tag === "経過評価");
  return (
    <div className="space-y-3" data-testid="history-editor">
      <div className="flex flex-wrap items-end gap-3 rounded-lg bg-slate-50 p-3">
        <TextField label="生物学的製剤の初回導入日" type="date" value={c.firstBioDate} onChange={(v) => up((s) => ({ ...s, firstBioDate: v }))} testId="first-bio-date" />
        <p className="text-sm text-slate-700">
          登録 {c.courses.length}剤／今回の区分：<b>{ev ? EVENT_LABEL[ev] : "予定薬剤を選ぶと自動で決まります"}</b>
        </p>
      </div>
      {c.courses.length === 0 && <p className="rounded-lg bg-slate-100 p-3 text-sm">まだ治療歴がありません。これまでに使った生物学的製剤を、古い順に追加してください。</p>}
      {c.courses.map((x, i) => (
        <CourseCard key={x.id} c={c} x={x} i={i} up={up} metrics={metrics} />
      ))}
      <button
        type="button"
        className={btn.primary}
        data-testid="add-course"
        onClick={() => up((s) => ({ ...s, courses: [...s.courses, newCourse()] }))}
      >
        ＋ {c.courses.length + 1}剤目を追加
      </button>
      <details className="rounded-lg border border-slate-200 bg-white p-3">
        <summary className="cursor-pointer text-sm font-bold">経過評価（{progress.length}件）を追加・確認する（グラフに使います）</summary>
        <div className="mt-2 space-y-3">
          {progress.map((a) => (
            <div key={a.id} className="rounded-lg bg-slate-50 p-2">
              <ManualScores a={a} metrics={metrics} locked={!!a.finalized} onChange={(na) => up((s) => ({ ...s, assessments: s.assessments.map((y) => (y.id === na.id ? na : y)) }))} />
            </div>
          ))}
          <button type="button" className={btn.small} data-testid="add-progress" onClick={() => up((s) => ({ ...s, assessments: [...s.assessments, newAssessment("経過評価")] }))}>
            ＋ 経過評価を追加
          </button>
        </div>
      </details>
      <p className="text-xs text-slate-500">{c.courses.length > 0 && `1剤目：${DRUG_BY_ID[c.courses[0].drugId]?.name ?? "未選択"}`}　治療歴は何剤でも追加できます（4剤目・5剤目以降も同じ）。</p>
    </div>
  );
}
