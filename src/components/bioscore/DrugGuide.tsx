"use client";

// バイオスコア：⑥ 薬剤別 投与要件・保険算定ガイド
// 添付文書／最適使用推進GL／留意事項通知／適正使用ガイド／臨床試験／院内ルールを混ぜずに、記載ごとに区分と出典を出す。
import { useState } from "react";
import { ALL_DRUGS, CHECKED_DATE, SOURCES, type Fact, type Indication } from "@/data/bioscore/drugs";
import { METRIC_LABEL } from "@/lib/bioscore/engine";
import { FactLine, Section, StatusChip } from "@/components/bioscore/ui";

const DZ = { ad: "アトピー性皮膚炎", pn: "結節性痒疹", pso: "尋常性乾癬" } as const;

function Facts({ title, list }: { title: string; list: Fact[] }) {
  if (!list.length) return null;
  return (
    <div>
      <p className="text-sm font-bold text-slate-900">{title}</p>
      <ul className="ml-4 list-disc space-y-1">
        {list.map((f, i) => (
          <FactLine key={i} f={f} />
        ))}
      </ul>
    </div>
  );
}

function IndicationView({ ind }: { ind: Indication }) {
  return (
    <div className="space-y-3" data-testid={`ind-${ind.disease}`}>
      <div className="flex flex-wrap items-center gap-2">
        <span className="rounded bg-teal-100 px-2 py-0.5 text-sm font-bold text-teal-900">{DZ[ind.disease]}</span>
        <span className="text-sm">{ind.label}</span>
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        <div className="space-y-3 rounded-lg bg-slate-50 p-3">
          <p className="text-sm">
            <b>年齢・体重：</b>
            {ind.ageText} <StatusChip status={ind.ageStatus} />
          </p>
          <p className="text-sm">
            <b>規格：</b>
            {ind.specs.join("・")}
          </p>
          <div>
            <p className="text-sm font-bold">投与量・間隔</p>
            <ul className="ml-4 list-disc space-y-1">
              {ind.regimens.map((r) => (
                <FactLine key={r.label} f={{ text: `${r.label}：${r.text}`, src: r.src, status: r.status }} />
              ))}
            </ul>
          </div>
          <p className="text-sm">
            <b>採点する項目：</b>
            {ind.requiredMetrics.map((m) => METRIC_LABEL[m]).join("、")}
          </p>
        </div>
        <div className="space-y-3 rounded-lg bg-slate-50 p-3">
          <Facts title="必要なスコアと基準値" list={ind.criteriaFacts} />
          <Facts title="例外規定" list={ind.exceptions} />
          <Facts title="前治療の要件" list={ind.priorTx} />
        </div>
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        <div className="space-y-3">
          <Facts title="施設要件" list={ind.facility} />
          <Facts title="医師要件" list={[ind.doctorReq.fact, ...ind.doctorReq.options.map((o) => ({ text: `区分：${o}`, src: ind.doctorReq.fact.src, status: ind.doctorReq.fact.status }))]} />
          <Facts title="継続・中止の判断" list={ind.continuation} />
        </div>
        <div className="space-y-3">
          {ind.labs.length > 0 && (
            <div>
              <p className="text-sm font-bold">採血・検査</p>
              <ul className="ml-4 list-disc space-y-1">
                {ind.labs.map((l) => (
                  <FactLine key={l.name} f={{ text: `${l.name}（${l.when}）：${l.why}`, src: l.src, status: l.status }} />
                ))}
              </ul>
            </div>
          )}
          <Facts title="投与前の確認" list={ind.preChecks} />
          <div>
            <p className="text-sm font-bold">カルテに書くこと</p>
            <ul className="ml-4 list-disc text-sm">
              {ind.karte.map((k) => (
                <li key={k}>{k}</li>
              ))}
            </ul>
          </div>
        </div>
      </div>
      <div className="rounded-lg border border-violet-200 bg-violet-50 p-3">
        <Facts title="レセプト摘要欄に書くこと" list={ind.receipt} />
        <ul className="mt-1">
          <FactLine f={ind.commentCode} />
        </ul>
      </div>
      <ul>
        <FactLine f={ind.switchRule} />
      </ul>
    </div>
  );
}

export function DrugGuide() {
  const [drugId, setDrugId] = useState(ALL_DRUGS[0].id);
  const d = ALL_DRUGS.find((x) => x.id === drugId)!;
  const used = new Set(d.indications.flatMap((i) => [i.ageSrc, ...i.receipt.map((r) => r.src), ...i.criteriaFacts.map((r) => r.src), ...i.regimens.map((r) => r.src), ...i.labs.map((r) => r.src)]).values());
  return (
    <div className="space-y-4" data-testid="drug-guide">
      <div className="rounded-lg border border-slate-300 bg-white p-3 text-xs text-slate-700">
        記載ごとに<b>区分</b>（添付文書・最適使用推進GL・留意事項通知・適正使用ガイド・臨床試験・院内ルール）と確認状況を出しています。
        <StatusChip status="確認済" /> は公式資料で確かめた内容、<StatusChip status="院内運用" /> は院内で決めた運用、<StatusChip status="医事確認" /> <StatusChip status="公式資料確認" /> は確かめられていない内容です。最終確認日：{CHECKED_DATE}
      </div>
      <div className="flex flex-wrap gap-1.5">
        {ALL_DRUGS.map((x) => (
          <button key={x.id} type="button" aria-pressed={drugId === x.id} data-testid={`guide-${x.id}`} onClick={() => setDrugId(x.id)} className={`rounded-lg border px-3 py-1.5 text-sm ${drugId === x.id ? "border-teal-700 bg-teal-700 font-bold text-white" : x.legacy ? "border-dashed border-slate-300 bg-slate-50 text-slate-600" : "border-slate-300 bg-white"}`}>
            {x.name}
          </button>
        ))}
      </div>
      <Section title={`${d.name}（${d.generic}）`} sub={d.legacy ? "既存の「生物学的製剤」ページに登録されている内容です。バイオスコア用の公式資料確認はまだです。" : undefined}>
        <ul>
          <FactLine f={{ ...d.selfInjection, text: `自己注射：${d.selfInjection.text}` }} />
        </ul>
        {d.indications.map((i) => (
          <IndicationView key={i.disease} ind={i} />
        ))}
      </Section>
      <Section title="出典（この薬剤）" sub="改訂されたら、資料の日付と内容を更新します。">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm" data-testid="sources">
            <thead>
              <tr className="text-left text-xs text-slate-600">
                <th className="py-1">区分</th>
                <th>資料名</th>
                <th>改訂日</th>
                <th>適用開始日</th>
                <th>確認日</th>
              </tr>
            </thead>
            <tbody>
              {Object.values(SOURCES)
                .filter((s) => used.has(s.id))
                .map((s) => (
                  <tr key={s.id} className="border-t align-top">
                    <td className="py-1.5">
                      <span className="rounded bg-slate-100 px-1.5 text-xs">{s.kind}</span>
                    </td>
                    <td>
                      {s.url ? (
                        <a href={s.url} target="_blank" rel="noreferrer" className="text-teal-800 underline">
                          {s.title}
                        </a>
                      ) : (
                        s.title
                      )}
                    </td>
                    <td className="text-xs">{s.revised ?? "—"}</td>
                    <td className="text-xs">{s.effective ?? "公式資料確認"}</td>
                    <td className="text-xs">{s.checked}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </Section>
    </div>
  );
}
