"use client";

// バイオスコア：採点シート（EASI / PASI / IGA / BSA / かゆみ / 結節 / PGA）
// 参考画像（0〜3点の横並び）と入力欄を同じ画面に置く。拡大しても入力は消えない。
// 空欄＝未評価。0点（観察して所見なし）とは区別し、未評価は0点として計算しない。
import { useState } from "react";
import { SkinIllustration, topicSamples } from "@/components/bioscore/SkinIllustration";
import { BodyMap, REGION_COLOR, RegionLegend } from "@/components/bioscore/BodyMap";
import { MarkBadge, MarkPicker, NumberField, TermHelp, TermWord, Zoom, btn } from "@/components/bioscore/ui";
import {
  AREA_BANDS,
  EASI_SEVERITY_VALUES,
  PASI_SEVERITY_VALUES,
  REGION_IDS,
  REGION_LABEL,
  areaScoreFromPct,
  calcIndex,
  easiMultiplier,
  fmt,
  igaPnS,
  isNum,
  PASI_MULTIPLIER,
  type DiseaseId,
  type Mark,
  type Marks,
  type MetricId,
  type RegionId,
} from "@/lib/bioscore/engine";
import { TERM_BY_ID } from "@/data/bioscore/terms";
import { approvedFor, type ImageTopic } from "@/data/bioscore/photos";
import { DECISION_RULES } from "@/data/bioscore/rules";
import { REGION_SCOPE, BSA_CONFLICT_TEXT, regionState, type BsaNeed } from "@/lib/bioscore/nurse";
import { BsaCounter } from "@/components/bioscore/BsaCounter";

type SetMark = (key: string, v: Mark | undefined) => void;

const SIGN_INFO: Record<string, { term: string; label: string; topic: ImageTopic }> = {
  erythema: { term: "erythema", label: "紅斑（赤み）", topic: "erythema" },
  papule: { term: "papule", label: "浮腫・丘疹（腫れ・盛り上がり）", topic: "papule" },
  excoriation: { term: "excoriation", label: "掻破痕（かき傷）", topic: "excoriation" },
  lichen: { term: "lichen", label: "苔癬化（皮膚の厚み・ごわごわ）", topic: "lichen" },
  induration: { term: "induration", label: "浸潤（厚み・硬さ）", topic: "induration" },
  scale: { term: "scale", label: "鱗屑（皮膚の粉・かさぶた状のはがれ）", topic: "scale" },
};

const DEG_EASI: Record<number, string> = { 0: "なし", 1: "軽度", 1.5: "軽度〜中等度", 2: "中等度", 2.5: "中等度〜高度", 3: "高度" };
const DEG_PASI: Record<number, string> = { 0: "なし", 1: "軽度", 2: "中等度", 3: "高度", 4: "極めて高度" };

/** 点数の選択肢に並べる「程度」と「短い判断の目安」 */
function signHints(termId: string, values: number[], deg: Record<number, string>): Record<number, { deg: string; hint?: string }> {
  const lv = TERM_BY_ID[termId]?.levels ?? [];
  const txt = (n: number) => lv.find((l) => l.score === String(n))?.text;
  return Object.fromEntries(
    values.map((n) => [n, { deg: deg[n] ?? "", hint: Number.isInteger(n) ? txt(n) : `${Math.floor(n)}と${Math.ceil(n)}の間で迷うとき` }]),
  );
}

/** IGA の程度と目安（validated IGA for AD〔vIGA-AD〕の定義を短くしたもの） */
const IGA_HINTS: Record<number, { deg: string; hint: string }> = {
  0: { deg: "消失", hint: "炎症の所見なし" },
  1: { deg: "ほぼ消失", hint: "赤み・盛り上がりがかろうじて分かる" },
  2: { deg: "軽症", hint: "赤み・盛り上がりは軽いが、はっきりある" },
  3: { deg: "中等症", hint: "赤み・盛り上がりがはっきり分かる" },
  4: { deg: "重症", hint: "赤み・盛り上がりが強い。じくじく・かさぶたのことも" },
};

/** 0〜3（PASIは0〜4）の参考画像を横並びに表示。選んだ点数と同じ点数の見本だけを枠で囲む */
export function ReferenceStrip({ topic, max, title, selected }: { topic: ImageTopic; max: number; title: string; selected?: Mark }) {
  const [zoom, setZoom] = useState(false);
  const samples = topicSamples(topic).filter((s) => s.score === undefined || s.score <= max);
  const approved = approvedFor(topic);
  const termLevels = TERM_BY_ID[topic]?.levels;
  const isSel = (score?: number) => typeof selected === "number" && score !== undefined && score === selected;
  const noSample = typeof selected === "number" && !samples.some((s) => s.score === selected);
  const levelOf = (score?: number) => (score === undefined ? undefined : (termLevels?.find((l) => l.score === String(score))?.text ?? (topic === "iga" ? IGA_HINTS[score]?.hint : undefined)));
  return (
    <div className="space-y-1" data-testid={`ref-${topic}`}>
      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] text-slate-600">
          <span className="rounded bg-slate-200 px-1 font-bold">模式図</span> 実際の患者写真ではありません
          {approved.length > 0 && <span className="ml-1 rounded bg-emerald-200 px-1 font-bold">院内承認済み写真 {approved.length}枚</span>}
        </p>
        <button type="button" className={btn.small} onClick={() => setZoom(true)} data-testid={`zoom-${topic}`}>
          🔍 見本を拡大
        </button>
      </div>
      <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${samples.length}, minmax(0, 1fr))` }}>
        {samples.map((s, i) => (
          <button
            key={i}
            type="button"
            onClick={() => setZoom(true)}
            data-sample-score={s.score}
            data-selected={isSel(s.score) ? "true" : undefined}
            className={`rounded-lg border-2 p-0.5 text-left ${isSel(s.score) ? "border-teal-600 bg-teal-50" : "border-transparent"}`}
          >
            <span className="relative block">
              <span className="absolute left-1 top-1 z-10 rounded bg-white/85 px-1 text-[9px] font-bold text-slate-700">模式図</span>
              <SkinIllustration f={s.f} label={`${s.label}${isSel(s.score) ? "（選択中）" : ""}`} className="[&_figcaption]:text-[10px]" />
            </span>
            {levelOf(s.score) && <span className="block text-[10px] leading-snug text-slate-600">{levelOf(s.score)}</span>}
          </button>
        ))}
      </div>
      {approved.length > 0 && (
        <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${Math.min(approved.length, 5)}, minmax(0, 1fr))` }} data-testid={`photos-${topic}`}>
          {approved.map((a) => (
            <figure key={a.id} className={`rounded-lg border-2 p-0.5 text-[10px] ${isSel(a.score) ? "border-teal-600 bg-teal-50" : "border-transparent"}`} data-sample-score={a.score} data-selected={isSel(a.score) ? "true" : undefined}>
              <span className="relative block">
                <span className="absolute left-1 top-1 z-10 rounded bg-emerald-200 px-1 text-[9px] font-bold text-emerald-900">参考写真</span>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={a.path} alt={`${title} ${a.score}点（参考写真）`} className="aspect-[3/2] w-full rounded object-cover" />
              </span>
              <figcaption>
                {title.replace(/（.*/, "")} {a.score}点{isSel(a.score) ? "（選択中）" : ""}・評価日 {a.evalDate}
              </figcaption>
            </figure>
          ))}
        </div>
      )}
      {noSample && <p className="text-[11px] text-slate-600">選んだ {String(selected)} 点にちょうど対応する見本はありません（中間点は前後の見本の間です）。</p>}
      {zoom && (
        <Zoom title={`見本：${title}`} onClose={() => setZoom(false)}>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4" data-testid="zoom-samples">
            {samples.map((s, i) => (
              <div key={i} className={`space-y-1 rounded-lg border-2 p-1 ${isSel(s.score) ? "border-teal-600 bg-teal-50" : "border-transparent"}`} data-sample-score={s.score} data-selected={isSel(s.score) ? "true" : undefined}>
                <span className="relative block">
                  <span className="absolute left-1 top-1 z-10 rounded bg-white/85 px-1.5 text-[11px] font-bold text-slate-700">模式図</span>
                  <SkinIllustration f={s.f} label={`${s.label}${isSel(s.score) ? "（選択中）" : ""}`} />
                </span>
                {termLevels?.find((l) => s.score !== undefined && l.score === String(s.score)) && <p className="text-xs text-slate-700">{termLevels.find((l) => l.score === String(s.score))!.text}</p>}
              </div>
            ))}
          </div>
          {max === 3 && (
            <p className="mt-3 rounded-lg bg-sky-50 p-2 text-sm text-sky-900">
              迷ったら中間点が使えます：1と2の間＝<b>1.5</b>、2と3の間＝<b>2.5</b>（0.5は使わない。少しでもあれば1以上）。見本を見るだけでは点数は変わりません。
            </p>
          )}
          {approved.length > 0 && (
            <div className="mt-3 grid grid-cols-2 gap-2 md:grid-cols-4">
              {approved.map((a) => (
                <figure key={a.id} className="text-xs">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={a.path} alt={`${title} ${a.score}点（参考写真）`} className="rounded" />
                  <figcaption>
                    <span className="mr-1 rounded bg-emerald-200 px-1 font-bold">参考写真</span>
                    {title} {a.score}点・点数を決めた人 {a.approvedBy} {a.approvedDate}・評価日 {a.evalDate}
                  </figcaption>
                </figure>
              ))}
            </div>
          )}
        </Zoom>
      )}
    </div>
  );
}

function SignRow({ prefix, region, sign, marks, setMark, disabled }: { prefix: "easi" | "pasi"; region: RegionId; sign: string; marks: Marks; setMark: SetMark; disabled?: boolean }) {
  const key = `${prefix}.${region}.${sign}`;
  const info = SIGN_INFO[sign];
  const max = prefix === "easi" ? 3 : 4;
  const v = marks[key];
  const t = TERM_BY_ID[info.term];
  return (
    <div className="grid gap-3 rounded-xl border border-slate-200 bg-white p-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]" data-field={key}>
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-base">
            <TermWord id={info.term} />
            <span className="ml-1 text-sm text-slate-600">{info.label.replace(/^[^（]*/, "")}</span>
          </span>
          <MarkBadge v={v} />
        </div>
        <MarkPicker
          value={v}
          values={prefix === "easi" ? EASI_SEVERITY_VALUES : PASI_SEVERITY_VALUES}
          hints={signHints(info.term, prefix === "easi" ? EASI_SEVERITY_VALUES : PASI_SEVERITY_VALUES, prefix === "easi" ? DEG_EASI : DEG_PASI)}
          onChange={(nv) => setMark(key, nv)}
          disabled={disabled}
          testId={`pick-${key}`}
        />
        <p className="text-xs text-violet-900" data-testid={`rule-hint-${key}`}>🧭 迷ったら：{DECISION_RULES.find((r) => r.id === "lower")?.rule}</p>
        {t?.levels && (
          <ul className="grid grid-cols-2 gap-x-3 text-xs text-slate-700 sm:grid-cols-4" data-testid={`levels-${key}`}>
            {t.levels.slice(0, max + 1).map((l) => (
              <li key={l.score}>
                <b>{l.score}</b>：{l.text}
              </li>
            ))}
          </ul>
        )}
        {t && t.touch.need !== "不要" && (
          <p className="rounded bg-amber-100 px-2 py-1 text-xs text-amber-900">
            ✋ 触診{t.touch.need}：{t.touch.text}
          </p>
        )}
        <TermHelp id={info.term} label="くわしい説明" />
      </div>
      <ReferenceStrip topic={info.topic} max={max} title={info.label} selected={v} />
    </div>
  );
}

function AreaRow({ prefix, region, marks, setMark, disabled }: { prefix: "easi" | "pasi"; region: RegionId; marks: Marks; setMark: SetMark; disabled?: boolean }) {
  const key = `${prefix}.${region}.area`;
  const pctKey = `${prefix}.${region}.areaPct`;
  const v = marks[key];
  const pct = marks[pctKey];
  return (
    <div className="space-y-2 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 p-3" data-field={key}>
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-base font-bold">{REGION_LABEL[region]}の面積</span>
        <MarkBadge v={v} />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1 rounded-lg bg-white p-2">
          <p className="text-sm font-bold">① 部位内の病変の割合（単位：％）</p>
          <NumberField
            label=""
            unit="%"
            min={0}
            max={100}
            value={isNum(pct) ? pct : null}
            disabled={disabled}
            testId={`pct-${key}`}
            onChange={(n) => {
              setMark(pctKey, n === null ? undefined : n);
              setMark(key, n === null ? undefined : areaScoreFromPct(n));
            }}
          />
          <p className="text-xs text-slate-600" data-testid={`scope-${key}`}>
            {REGION_SCOPE[region]}
          </p>
        </div>
        <div className="space-y-1 rounded-lg bg-white p-2">
          <p className="text-sm font-bold">② 面積スコア（0〜6の点数・単位なし。①から自動換算）</p>
          <p className="text-2xl font-bold" data-testid={`areascore-${key}`}>
            {isNum(v) ? v : "未評価"}
          </p>
          <p className="text-xs text-slate-600">{isNum(pct) ? `${pct}% → ${AREA_BANDS.find((b) => b.score === v)?.label ?? ""} なので ${v}` : "％を入れると自動で決まります。下のボタンで直接選ぶこともできます。"}</p>
        </div>
      </div>
      <MarkPicker
        value={v}
        values={[0, 1, 2, 3, 4, 5, 6]}
        labels={Object.fromEntries(AREA_BANDS.map((b) => [b.score, b.label]))}
        onChange={(nv) => {
          setMark(key, nv);
          setMark(pctKey, undefined);
        }}
        disabled={disabled}
        testId={`pick-${key}`}
      />
      <ReferenceStrip topic="area" max={6} title="面積スコア（その部位の中で病変が占める割合）" selected={v} />
      <p className="text-xs text-slate-600">0は「観察して病変がなかった」ことです。見ていないときは空欄（未評価）のままにします。この％は{REGION_LABEL[region]}の中での割合で、全身のBSAとは別です（BSAはここから計算しません）。</p>
    </div>
  );
}

/** EASI または PASI の部位別入力と計算 */
export function IndexSheet({ prefix, marks, setMark, age, disabled, region: ctrlRegion, setRegion: ctrlSetRegion }: { prefix: "easi" | "pasi"; marks: Marks; setMark: SetMark; age: number | null; disabled?: boolean; region?: RegionId; setRegion?: (r: RegionId) => void }) {
  const [ownRegion, setOwnRegion] = useState<RegionId>("head");
  const region = ctrlRegion ?? ownRegion;
  const setRegion = ctrlSetRegion ?? setOwnRegion;
  const signs = prefix === "easi" ? ["erythema", "papule", "excoriation", "lichen"] : ["erythema", "induration", "scale"];
  const res = calcIndex(prefix, marks, age);
  return (
    <div className="space-y-3" data-testid={`${prefix}-sheet`}>
      <div className="grid gap-3 md:grid-cols-[auto_minmax(0,1fr)]">
        <div className="rounded-xl border border-slate-200 bg-white p-2">
          <BodyMap highlight={region} size={92} />
        </div>
        <div className="space-y-2">
          <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="部位">
            {REGION_IDS.map((r) => {
              const rr = res.regions.find((x) => x.region === r)!;
              return (
                <button
                  key={r}
                  type="button"
                  role="tab"
                  aria-selected={region === r}
                  data-testid={`region-${r}`}
                  onClick={() => setRegion(r)}
                  className={`rounded-lg border-2 px-3 py-2 text-sm font-bold ${region === r ? "border-teal-700 bg-teal-50" : "border-slate-200 bg-white"}`}
                >
                  <span className="mr-1 inline-block h-3 w-3 rounded" style={{ background: REGION_COLOR[r].fill }} />
                  {REGION_LABEL[r]}
                  <span className="ml-1 text-xs font-normal" data-testid={`region-state-${r}`}>
                    {regionState(prefix, marks, r)}
                    {rr.status === "done" ? ` ${fmt(rr.score!)}` : ""}
                  </span>
                </button>
              );
            })}
          </div>
          <RegionLegend age={prefix === "easi" ? age : 99} />
        </div>
      </div>
      <div className="space-y-2">
        <h4 className="scroll-mt-4 text-sm font-bold text-slate-900" data-region-head={`${prefix}-${region}`}>
          {REGION_LABEL[region]}の採点（係数 ×{prefix === "easi" ? easiMultiplier(region, age) : PASI_MULTIPLIER[region]}）
        </h4>
        <AreaRow prefix={prefix} region={region} marks={marks} setMark={setMark} disabled={disabled} />
        {marks[`${prefix}.${region}.area`] === 0 ? (
          <p className="rounded-lg bg-slate-100 p-3 text-sm text-slate-700">面積が0なので、この部位の症状は採点不要です（部位スコア0）。</p>
        ) : (
          signs.map((s) => <SignRow key={s} prefix={prefix} region={region} sign={s} marks={marks} setMark={setMark} disabled={disabled} />)
        )}
        <div className="flex justify-end">
          {REGION_IDS.indexOf(region) < 3 && (
            <button type="button" className={btn.secondary} onClick={() => setRegion(REGION_IDS[REGION_IDS.indexOf(region) + 1])}>
              次の部位（{REGION_LABEL[REGION_IDS[REGION_IDS.indexOf(region) + 1]]}）へ →
            </button>
          )}
        </div>
      </div>
      <CalcTable prefix={prefix} marks={marks} age={age} />
    </div>
  );
}

/** 計算式・部位別スコア・合計 */
export function CalcTable({ prefix, marks, age }: { prefix: "easi" | "pasi"; marks: Marks; age: number | null }) {
  const res = calcIndex(prefix, marks, age);
  const name = prefix === "easi" ? "EASI" : "PASI";
  return (
    <div className="rounded-xl border border-teal-200 bg-teal-50 p-3" data-testid={`${prefix}-calc`}>
      <p className="text-sm font-bold text-teal-900">
        {name}の計算：部位スコア ＝（{prefix === "easi" ? "紅斑＋浮腫・丘疹＋掻破痕＋苔癬化" : "紅斑＋浸潤＋鱗屑"}）× 面積スコア × 部位係数
      </p>
      <table className="mt-2 w-full text-sm">
        <thead>
          <tr className="text-left text-xs text-slate-600">
            <th className="py-1">部位</th>
            <th>計算式</th>
            <th className="text-right">部位スコア</th>
          </tr>
        </thead>
        <tbody>
          {res.regions.map((r) => (
            <tr key={r.region} className="border-t border-teal-100">
              <td className="py-1.5 font-bold">{REGION_LABEL[r.region]}</td>
              <td className="font-mono text-xs">{r.formula}</td>
              <td className="text-right font-bold" data-testid={`${prefix}-region-${r.region}`}>
                {r.status === "done" ? fmt(r.score!) : <span className="text-slate-500">未評価あり</span>}
              </td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="border-t-2 border-teal-300">
            <td className="py-2 font-bold">合計</td>
            <td className="text-xs text-slate-600">{res.regions.map((r) => (r.status === "done" ? fmt(r.score!) : "？")).join(" ＋ ")}</td>
            <td className="text-right text-xl font-bold" data-testid={`${prefix}-total`}>
              {res.total !== null ? fmt(res.total) : "—"}
            </td>
          </tr>
        </tfoot>
      </table>
      {res.total === null && (
        <p className="mt-1 text-xs text-amber-900">
          未評価の項目があるため、全身合計は確定値として出しません（未評価を0点として計算しません）。
          {res.regions.flatMap((r) => r.missing).length > 0 && ` 未入力：${res.regions.flatMap((r) => r.missing).length}項目`}
        </p>
      )}
    </div>
  );
}

// ------------------------------------------------------------------
// そのほかの項目
// ------------------------------------------------------------------
const IGA_LABELS = ["0 消失", "1 ほぼ消失", "2 軽症", "3 中等症", "4 重症"];
const PGA_LABELS = ["0 消失", "1 ほぼ消失", "2 軽症", "3 中等症", "4 重症"];

function SingleItem({ k, title, term, values, labels, hints, marks, setMark, disabled, note, topic }: { k: string; title: string; term?: string; values: number[]; labels?: string[]; hints?: Record<number, { deg: string; hint?: string }>; marks: Marks; setMark: SetMark; disabled?: boolean; note?: string; topic?: ImageTopic }) {
  return (
    <div className="grid gap-3 rounded-xl border border-slate-200 bg-white p-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]" data-field={k}>
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-base">{term ? <TermWord id={term}>{title}</TermWord> : <b>{title}</b>}</span>
          <MarkBadge v={marks[k]} />
        </div>
        <MarkPicker value={marks[k]} values={values} onChange={(v) => setMark(k, v)} disabled={disabled} testId={`pick-${k}`} hints={hints} labels={labels ? Object.fromEntries(values.map((v, i) => [v, labels[i].replace(/^\d+ /, "")])) : undefined} />
        {note && <p className="text-xs text-slate-600">{note}</p>}
        {term && <TermHelp id={term} />}
      </div>
      {topic ? <ReferenceStrip topic={topic} max={4} title={title} selected={marks[k]} /> : <div />}
    </div>
  );
}

function NumberItem({ k, title, term, unit, max, marks, setMark, disabled, children }: { k: string; title: string; term?: string; unit: string; max: number; marks: Marks; setMark: SetMark; disabled?: boolean; children?: React.ReactNode }) {
  const v = marks[k];
  return (
    <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-3" data-field={k}>
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-base">{term ? <TermWord id={term}>{title}</TermWord> : <b>{title}</b>}</span>
        <MarkBadge v={v} unit={unit} />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <NumberField label="値" unit={unit} min={0} max={max} value={isNum(v) ? v : null} onChange={(n) => setMark(k, n === null ? undefined : n)} disabled={disabled} testId={`num-${k}`} />
      </div>
      {children}
      {term && <TermHelp id={term} />}
    </div>
  );
}

/** BSA：全身を100％とした割合。空欄＝未評価。必要な理由・手のひらで数える・矛盾の表示 */
function BsaItem({ k, what, marks, setMark, disabled, need, conflict, age }: { k: string; what: string; marks: Marks; setMark: SetMark; disabled?: boolean; need?: BsaNeed | null; conflict?: boolean; age: number | null }) {
  const v = marks[k];
  return (
    <div className={`space-y-2 rounded-xl border-2 bg-white p-3 ${conflict ? "border-rose-400" : "border-slate-200"}`} data-field={k}>
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-base">
          <TermWord id="bsa">BSA</TermWord>（全身を100％とした{what}の割合・単位：％）
        </span>
        <MarkBadge v={v} unit="%" />
        {need && (
          <span className={`rounded px-2 py-0.5 text-xs font-bold ${need.required ? "bg-amber-200 text-amber-900" : "bg-slate-100 text-slate-700"}`} data-testid="bsa-need">
            {need.required ? "この記録では必須" : "任意"}
          </span>
        )}
      </div>
      {need && (
        <p className="text-xs text-slate-700" data-testid="bsa-reason">
          {need.reason}
          {need.srcTitle && <span className="ml-1 text-slate-500">（出典：{need.srcTitle}）</span>}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <NumberField label="値" unit="%" min={0} max={100} value={isNum(v) ? v : null} onChange={(n) => setMark(k, n === null ? undefined : n)} disabled={disabled} testId={`num-${k}`} />
        <span className="text-xs text-slate-600">空欄＝未評価。観察して病変がなかったときだけ 0 を入れます。</span>
      </div>
      {conflict && (
        <p className="rounded-lg bg-rose-50 p-2 text-sm font-bold text-rose-900" data-testid="bsa-conflict">
          ⚠ {BSA_CONFLICT_TEXT}
        </p>
      )}
      <BsaCounter disabled={disabled} age={age} onUse={(n) => setMark(k, n)} />
      <p className="text-xs text-slate-600">EASI（PASI）の部位内％・面積スコアとは基準が違います。EASIの合計や面積スコアからBSAを計算することはしません。</p>
      <TermHelp id="bsa" />
    </div>
  );
}

/** 3日間（2日前・前日・当日）の入力 */
function ThreeDays({ prefix, title, term, max, unit, marks, setMark, disabled, dates }: { prefix: string; title: string; term: string; max: number; unit?: string; marks: Marks; setMark: SetMark; disabled?: boolean; dates: string[] }) {
  return (
    <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-3" data-field={prefix}>
      <span className="text-base">
        <TermWord id={term}>{title}</TermWord>
        <span className="ml-1 text-xs text-slate-600">（投与開始の2日前・前日・当日の3日間すべて）</span>
      </span>
      <div className="flex flex-wrap gap-3">
        {[1, 2, 3].map((d, i) => {
          const k = `${prefix}.d${d}`;
          const v = marks[k];
          return (
            <div key={d} className="space-y-1 rounded-lg bg-slate-50 p-2" data-field={k}>
              <p className="text-xs font-bold text-slate-700">{dates[i]}</p>
              <NumberField label="" unit={unit} min={0} max={max} width="w-20" value={isNum(v) ? v : null} onChange={(n) => setMark(k, n === null ? undefined : n)} disabled={disabled} testId={`num-${k}`} />
              <MarkBadge v={v} />
            </div>
          );
        })}
      </div>
      <TermHelp id={term} />
    </div>
  );
}

/** 疾患・必要な指標に合わせた採点シート */
export function ScoreSheet({ disease, metrics, marks, setMark, age, disabled, plannedStart, region, setRegion, bsa, bsaConflict }: { disease: DiseaseId; metrics: MetricId[]; marks: Marks; setMark: SetMark; age: number | null; disabled?: boolean; plannedStart?: string; region?: RegionId; setRegion?: (r: RegionId) => void; bsa?: BsaNeed | null; bsaConflict?: boolean }) {
  const has = (m: MetricId) => metrics.includes(m);
  const dates = plannedStart
    ? [-2, -1, 0].map((d) => {
        const x = new Date(Date.parse(plannedStart) + d * 86400000).toISOString().slice(5, 10).replace("-", "/");
        return `${x}（${["2日前", "前日", "当日"][d + 2]}）`;
      })
    : ["2日前", "前日", "当日（開始日）"];
  const count = marks["pn.count"];
  return (
    <div className="space-y-4">
      {disease === "ad" && (has("iga") || has("easi")) && (
        <SingleItem k="ad.iga" title="IGA（全体の重症度）" term="iga" values={[0, 1, 2, 3, 4]} labels={IGA_LABELS} hints={IGA_HINTS} marks={marks} setMark={setMark} disabled={disabled} topic="iga" note="全身をひと目見た全体の印象で1つ選ぶ（いちばん悪い部位ではない）。" />
      )}
      {disease === "ad" && has("easi") && (
        <div className="space-y-2">
          <h4 className="text-base font-bold">
            <TermWord id="easi" />（部位ごとに採点）
          </h4>
          <IndexSheet prefix="easi" marks={marks} setMark={setMark} age={age} disabled={disabled} region={region} setRegion={setRegion} />
        </div>
      )}
      {disease === "ad" && has("bsa") && <BsaItem k="ad.bsa" what="病変" marks={marks} setMark={setMark} disabled={disabled} need={bsa} conflict={bsaConflict} age={age} />}
      {disease === "ad" && (has("nrsMin3d") || has("itchMin3d")) && (
        <div className="space-y-2">
          {has("nrsMin3d") && <ThreeDays prefix="nrs" title="そう痒NRS（0〜10）" term="nrs" max={10} marks={marks} setMark={setMark} disabled={disabled} dates={dates} />}
          {has("vasMin3d") && <ThreeDays prefix="vas" title="そう痒VAS（0〜100mm）※NRSの代わりに使う場合" term="vas" max={100} unit="mm" marks={marks} setMark={setMark} disabled={disabled} dates={dates} />}
          {has("itchMin3d") && <ThreeDays prefix="itch" title="かゆみスコア（0〜4）" term="itch" max={4} marks={marks} setMark={setMark} disabled={disabled} dates={dates} />}
        </div>
      )}
      {disease === "pn" && (
        <>
          <NumberItem k="pn.count" title="痒疹結節の数（全身）" term="nodule" unit="個" max={500} marks={marks} setMark={setMark} disabled={disabled}>
            <p className="text-sm">
              → <TermWord id="igapns">IGA PN-S</TermWord>：<b>{isNum(count) ? igaPnS(count) : "（未評価）"}</b>
              <span className="ml-2 text-xs text-slate-600">0個＝0、1〜5＝1、6〜19＝2、20〜100＝3、101以上＝4（自動）</span>
            </p>
            <ReferenceStrip topic="nodule" max={4} title="痒疹結節の数" />
          </NumberItem>
          <NumberItem k="nrs.itch" title="かゆみNRS（最近24時間で最も強いかゆみ 0〜10）" term="nrs" unit="" max={10} marks={marks} setMark={setMark} disabled={disabled} />
          <NumberItem k="itch.score" title="かゆみスコア（0〜4）" term="itch" unit="" max={4} marks={marks} setMark={setMark} disabled={disabled} />
        </>
      )}
      {disease === "pso" && (
        <>
          <div className="space-y-2">
            <h4 className="text-base font-bold">
              <TermWord id="pasi" />（部位ごとに採点）
            </h4>
            <IndexSheet prefix="pasi" marks={marks} setMark={setMark} age={age} disabled={disabled} region={region} setRegion={setRegion} />
          </div>
          <BsaItem k="pso.bsa" what="皮疹" marks={marks} setMark={setMark} disabled={disabled} need={bsa} conflict={bsaConflict} age={age} />
          <SingleItem k="pso.pga" title="PGA（医師による全般評価）" values={[0, 1, 2, 3, 4]} labels={PGA_LABELS} marks={marks} setMark={setMark} disabled={disabled} note="段階の定義は院内で使う版に合わせる。判断できないときは空欄（未評価）のまま。" />
        </>
      )}
    </div>
  );
}
