"use client";

// バイオスコア：基準値との比較（採点の確定後だけ表示）と、治療歴の比較・時系列グラフ
import { COMPARE_LABEL, METRIC_LABEL, change, compare, fmt, type CompareRow, type CompareStatus, type MetricId, type MetricValue } from "@/lib/bioscore/engine";
import { DRUG_BY_ID, SWITCH_MEMO, indicationOf } from "@/data/bioscore/drugs";
import { current, firstAssessment, lastSwitchAssessment, metricFor, showMetric, type Assessment, type CaseState } from "@/lib/bioscore/case";
import { FactLine, StatusChip } from "@/components/bioscore/ui";

const STATUS_UI: Record<CompareStatus, { icon: string; cls: string; bar: string }> = {
  meets: { icon: "●", cls: "bg-emerald-100 text-emerald-900", bar: "#3a7d5c" },
  below: { icon: "▼", cls: "bg-slate-200 text-slate-900", bar: "#6b7280" },
  unrated: { icon: "－", cls: "bg-white text-slate-600 border border-slate-300", bar: "#cbd5e1" },
  doctor: { icon: "？", cls: "bg-violet-100 text-violet-900", bar: "#a78bfa" },
  exception: { icon: "！", cls: "bg-amber-100 text-amber-900", bar: "#d97706" },
  unknown: { icon: "？", cls: "bg-white text-slate-600 border border-slate-300", bar: "#cbd5e1" },
};

export function StatusTag({ s }: { s: CompareStatus }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-xs font-bold ${STATUS_UI[s].cls}`}>
      <span aria-hidden>{STATUS_UI[s].icon}</span>
      {COMPARE_LABEL[s]}
    </span>
  );
}

/** 1つの基準：値の棒と基準線（指標ごとに目盛りが違うので1つずつ描く） */
function ThresholdBar({ row }: { row: CompareRow }) {
  const W = 260;
  const H = 46;
  const min = row.criterion.orWith && row.note ? row.criterion.orWith.min : row.criterion.min;
  const v = row.value.status === "value" ? row.value.value : null;
  const top = Math.max(min * 2, (v ?? 0) * 1.15, 1);
  const x = (n: number) => 8 + (Math.min(n, top) / top) * (W - 16);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" height={H} role="img" aria-label={`${row.criterion.label}：${v === null ? COMPARE_LABEL[row.status] : fmt(v)}、基準 ${min}`}>
      <rect x={8} y={14} width={W - 16} height={14} rx={4} fill="#f1f5f9" />
      {v !== null && (
        <rect x={8} y={14} width={Math.max(2, x(v) - 8)} height={14} rx={4} fill={STATUS_UI[row.status].bar}>
          <title>{`${fmt(v)}（基準 ${min}以上）`}</title>
        </rect>
      )}
      <line x1={x(min)} x2={x(min)} y1={6} y2={36} stroke="#0f172a" strokeWidth={2} strokeDasharray="4 2" />
      <text x={x(min)} y={45} fontSize="10" textAnchor="middle" fill="#0f172a">
        基準 {min}
      </text>
      {v !== null && (
        <text x={Math.min(W - 30, x(v) + 4)} y={11} fontSize="10" fill="#334155">
          {fmt(v)}
        </text>
      )}
      {v === null && (
        <text x={14} y={25} fontSize="10" fill="#475569">
          {COMPARE_LABEL[row.status]}（棒は出しません）
        </text>
      )}
    </svg>
  );
}

/** 予定薬剤の数値基準と、確定した今回のスコアの比較 */
export function CriteriaCompare({ c, a, title = "今回のスコアと数値基準" }: { c: CaseState; a: Assessment; title?: string }) {
  const ind = indicationOf(c.plan.drugId, c.disease);
  if (!ind) return <p className="text-sm text-slate-600">予定薬剤と疾患を選ぶと比較できます。</p>;
  const rows = compare(ind.criteria, { marks: a.marks, manual: a.manual, scoreUnknown: a.scoreUnknown, age: c.age });
  return (
    <div className="space-y-3" data-testid="criteria-compare">
      <h4 className="text-sm font-bold">
        {title}（{DRUG_BY_ID[c.plan.drugId!]?.name}・{ind.label}）
      </h4>
      {rows.length === 0 ? (
        <div className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
          この薬剤・疾患には、確認できた数値基準がありません。
          <ul className="mt-1 space-y-1">
            {ind.criteriaFacts.map((f) => (
              <FactLine key={f.text} f={f} />
            ))}
          </ul>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead>
              <tr className="text-left text-xs text-slate-600">
                <th className="py-1">基準</th>
                <th>今回の値</th>
                <th>結果</th>
                <th className="w-[280px]">グラフ（点線＝基準値）</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.criterion.label} className="border-t align-top" data-status={r.status}>
                  <td className="py-2 pr-2 font-bold">{r.criterion.label}</td>
                  <td className="pr-2">
                    {showMetric(r.value, r.criterion.metric)}
                    {r.note && <p className="text-xs text-slate-600">{r.note}</p>}
                  </td>
                  <td className="pr-2">
                    <StatusTag s={r.status} />
                  </td>
                  <td>
                    <ThresholdBar row={r} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <ul className="space-y-1">
        {ind.criteriaFacts.map((f) => (
          <FactLine key={f.text} f={f} />
        ))}
        {ind.exceptions.map((f) => (
          <FactLine key={f.text} f={f} />
        ))}
      </ul>
      <p className="rounded-lg border border-slate-300 bg-slate-50 p-2 text-xs text-slate-700">
        ここに出るのは「数値が基準より上か下か」だけです。<b>「数値基準を満たす」ことと「投与・算定してよい」ことは別</b>で、前治療・医師要件・検査などを含めて医師・医事が判断します。基準に合わせて点数を直すことはしないでください。
      </p>
    </div>
  );
}

// ------------------------------------------------------------------
// 治療歴の比較
// ------------------------------------------------------------------
function rateText(base: MetricValue, now: MetricValue): string {
  const ch = change(base, now);
  if (ch.diff === null) return "比較できない";
  return `${ch.diff > 0 ? "+" : ""}${fmt(ch.diff)}${ch.rate !== null ? `（改善率 ${fmt(ch.rate)}%）` : ""}`;
}

/** ①初回導入時 ②前回切替時 ③現在 ④予定薬剤の要件 */
export function HistoryCompare({ c, metrics }: { c: CaseState; metrics: MetricId[] }) {
  const first = firstAssessment(c);
  const last = lastSwitchAssessment(c);
  const cur = current(c);
  const ind = indicationOf(c.plan.drugId, c.disease);
  const firstDrug = c.courses[0] ? DRUG_BY_ID[c.courses[0].drugId]?.name : null;
  const lastDrug = c.courses.length > 1 ? DRUG_BY_ID[c.courses[c.courses.length - 1].drugId]?.name : null;
  const req = (m: MetricId) => {
    const cr = ind?.criteria.find((x) => x.metric === m || x.orWith?.metric === m);
    if (!cr) return "—";
    return cr.metric === m ? `${cr.min}以上` : `${cr.orWith!.min}以上`;
  };
  return (
    <div className="space-y-2" data-testid="history-compare">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] text-sm">
          <thead>
            <tr className="text-left text-xs text-slate-600">
              <th className="py-1">指標</th>
              <th>① 初回導入時{firstDrug ? `（${firstDrug}）` : ""}</th>
              <th>② 前回切替時{lastDrug ? `（${lastDrug}）` : ""}</th>
              <th>③ 現在{cur.finalized ? "" : "（未確定）"}</th>
              <th>④ 予定薬剤の数値基準</th>
              <th>①→③ の変化</th>
            </tr>
          </thead>
          <tbody>
            {metrics.map((m) => {
              const f = metricFor(m, first, c.age);
              const l = metricFor(m, last, c.age);
              const n = metricFor(m, cur, c.age);
              return (
                <tr key={m} className="border-t">
                  <td className="py-1.5 font-bold">{METRIC_LABEL[m]}</td>
                  <td>{first ? showMetric(f, m) : "記録なし"}</td>
                  <td>{last ? showMetric(l, m) : c.courses.length < 2 ? "（切替なし）" : "記録なし"}</td>
                  <td>{showMetric(n, m)}</td>
                  <td>{cur.finalized ? req(m) : "採点確定後に表示"}</td>
                  <td className="text-xs">{rateText(f, n)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-slate-600">差と改善率は同じ指標どうしだけで計算します（改善率＝（初回−現在）÷初回×100）。「不明」「未評価」「医師確認」は計算しません。</p>
      {(c.courses.length > 0) && (
        <div className="rounded-lg bg-amber-50 p-2 text-xs text-amber-900">
          <ul>
            <FactLine f={SWITCH_MEMO} />
            {ind && <FactLine f={ind.switchRule} />}
          </ul>
          <p className="mt-1">「EASI 3〜7 程度でよい」は院内の目安です。この画面では自動判定しません。<StatusChip status="院内運用" /></p>
        </div>
      )}
    </div>
  );
}

/** 指標ごとの時系列グラフ（同じ指標だけを1本の線にする） */
export function TimeSeries({ c, metric }: { c: CaseState; metric: MetricId }) {
  const points = c.assessments
    .filter((a) => a.date)
    .map((a) => ({ a, v: metricFor(metric, a, c.age) }))
    .sort((x, y) => x.a.date.localeCompare(y.a.date));
  const vals = points.filter((p) => p.v.status === "value").map((p) => (p.v as { value: number }).value);
  const W = 560;
  const H = 200;
  const L = 40;
  const B = 34;
  if (points.length === 0) return <p className="text-sm text-slate-600">日付のある評価がまだありません。</p>;
  const t0 = Date.parse(points[0].a.date);
  const t1 = Date.parse(points[points.length - 1].a.date);
  const span = Math.max(1, t1 - t0);
  const top = Math.max(1, ...vals) * 1.15;
  const x = (d: string) => L + ((Date.parse(d) - t0) / span) * (W - L - 20);
  const y = (v: number) => H - B - (v / top) * (H - B - 12);
  const ind = indicationOf(c.plan.drugId, c.disease);
  const crit = ind?.criteria.find((cr) => cr.metric === metric);
  const valued = points.filter((p) => p.v.status === "value");
  const starts = c.courses.filter((x0) => x0.startDate);
  return (
    <figure className="space-y-1" data-testid="timeseries">
      <figcaption className="text-sm font-bold">{METRIC_LABEL[metric]}の推移</figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ maxWidth: W }} role="img" aria-label={`${METRIC_LABEL[metric]}の推移`}>
        {[0, 0.5, 1].map((f) => (
          <g key={f}>
            <line x1={L} x2={W - 10} y1={y(top * f)} y2={y(top * f)} stroke="#e2e8f0" />
            <text x={L - 4} y={y(top * f) + 3} fontSize="10" textAnchor="end" fill="#64748b">
              {fmt(top * f)}
            </text>
          </g>
        ))}
        {starts.map((s) => (
          <g key={s.id}>
            <line x1={x(s.startDate)} x2={x(s.startDate)} y1={8} y2={H - B} stroke="#94a3b8" strokeDasharray="2 3" />
            <text x={x(s.startDate) + 3} y={16} fontSize="10" fill="#475569">
              {DRUG_BY_ID[s.drugId]?.name.replace(/ .*/, "") ?? s.drugId}開始
            </text>
          </g>
        ))}
        {cur(c) && crit && c.assessments.find((a) => a.tag === "今回")?.finalized && (
          <g>
            <line x1={L} x2={W - 10} y1={y(crit.min)} y2={y(crit.min)} stroke="#0f172a" strokeDasharray="5 3" strokeWidth={1.5} />
            <text x={W - 12} y={y(crit.min) - 4} fontSize="10" textAnchor="end" fill="#0f172a">
              予定薬剤の基準 {crit.min}
            </text>
          </g>
        )}
        <polyline fill="none" stroke="#0f766e" strokeWidth={2} points={valued.map((p) => `${x(p.a.date)},${y((p.v as { value: number }).value)}`).join(" ")} />
        {points.map((p) => (
          <g key={p.a.id}>
            {p.v.status === "value" ? (
              <circle cx={x(p.a.date)} cy={y(p.v.value)} r={5} fill="#0f766e" stroke="#fff" strokeWidth={2}>
                <title>{`${p.a.date} ${p.a.tag}：${fmt(p.v.value)}`}</title>
              </circle>
            ) : (
              <g>
                <circle cx={x(p.a.date)} cy={H - B - 6} r={5} fill="#fff" stroke="#94a3b8" strokeWidth={2} />
                <title>{`${p.a.date} ${p.a.tag}：${showMetric(p.v)}`}</title>
              </g>
            )}
            <text x={x(p.a.date)} y={H - B + 14} fontSize="9" textAnchor="middle" fill="#475569">
              {p.a.date.slice(2)}
            </text>
            <text x={x(p.a.date)} y={H - B + 26} fontSize="9" textAnchor="middle" fill="#475569">
              {p.a.tag}
            </text>
          </g>
        ))}
      </svg>
      <p className="text-xs text-slate-500">●＝値あり、○＝スコア不明・未評価・医師確認（線に含めない）。縦の点線は各薬剤の開始日。</p>
    </figure>
  );
}

const cur = (c: CaseState) => current(c);
