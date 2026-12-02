"use client";

// バイオスコア：⑤ 写真で練習する（初級・中級）
// 自分で採点 → 模範スコアとの差 → 解説 → 間違えた項目を復習リストへ
import { useState } from "react";
import { SkinIllustration } from "@/components/bioscore/SkinIllustration";
import { BodyMap } from "@/components/bioscore/BodyMap";
import { MarkPicker, NumberField, Section, TermHelp, TermWord, Zoom, btn } from "@/components/bioscore/ui";
import { BASIC_CASES, MID_CASES, MODEL_STATUS, PRACTICE_NOTE, type MidCase, type SignKey } from "@/data/bioscore/practice";
import { REGISTRATION_RULES } from "@/data/bioscore/photos";
import { TERM_BY_ID } from "@/data/bioscore/terms";
import { EASI_SEVERITY_VALUES, REGION_LABEL, areaScoreFromPct, easiMultiplier, fmt, type Mark } from "@/lib/bioscore/engine";

export type ReviewItem = { caseId: string; caseTitle: string; item: string; mine: string; model: string; explain: string };
export type PracticeState = { level: "初級" | "中級"; caseId: string | null; answers: Record<string, Mark>; submitted: boolean; review: ReviewItem[] };
export const emptyPractice = (): PracticeState => ({ level: "初級", caseId: null, answers: {}, submitted: false, review: [] });

/** 初級の設問 id と用語 */
const Q_TERM: Record<string, string> = { er: "erythema", ex: "excoriation", pa: "papule", li: "lichen", sc: "scale", in: "induration" };

const SIGN_LABEL: Record<SignKey, string> = { erythema: "紅斑", papule: "浮腫・丘疹", excoriation: "掻破痕", lichen: "苔癬化" };

function Picture({ f, label, region }: { f: Parameters<typeof SkinIllustration>[0]["f"]; label: string; region: Parameters<typeof BodyMap>[0]["highlight"] }) {
  const [zoom, setZoom] = useState(false);
  return (
    <div className="space-y-2">
      <div className="flex items-start gap-2">
        <button type="button" onClick={() => setZoom(true)} className="flex-1 rounded-lg border border-slate-200 bg-white p-1" data-testid="practice-photo">
          <SkinIllustration f={f} label={`${label}（模式図・押すと拡大）`} />
        </button>
        <div className="rounded-lg border border-slate-200 bg-white p-1">
          <BodyMap highlight={region} size={46} />
        </div>
      </div>
      {zoom && (
        <Zoom title={`拡大：${label}`} onClose={() => setZoom(false)}>
          <SkinIllustration f={f} label={`${label}（模式図）`} className="mx-auto max-w-3xl" />
        </Zoom>
      )}
    </div>
  );
}

function Basic({ s, set }: { s: PracticeState; set: (f: (p: PracticeState) => PracticeState) => void }) {
  const c = BASIC_CASES.find((x) => x.id === s.caseId)!;
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <div className="space-y-2">
        <Picture f={c.findings} label={c.site} region={c.region} />
        <p className="text-sm">
          <b>部位：</b>
          {c.site}（{REGION_LABEL[c.region]}）
        </p>
        <p className="rounded-lg bg-slate-50 p-2 text-sm">{c.story}</p>
      </div>
      <div className="space-y-3">
        {c.questions.map((q) => {
          const v = s.answers[q.id];
          return (
            <div key={q.id} className="space-y-2 rounded-xl border border-slate-200 bg-white p-3" data-q={q.id}>
              <p className="font-bold">{q.label}</p>
              <div className="flex flex-wrap gap-1.5">
                {q.options.map((o) => (
                  <button
                    key={o.value}
                    type="button"
                    disabled={s.submitted}
                    aria-pressed={v === o.value}
                    onClick={() => set((p) => ({ ...p, answers: { ...p.answers, [q.id]: o.value } }))}
                    className={`rounded-lg border px-3 py-1.5 text-sm ${v === o.value ? "border-teal-700 bg-teal-700 font-bold text-white" : "border-slate-300 bg-white"}`}
                  >
                    {o.text}
                  </button>
                ))}
              </div>
              {s.submitted && (
                <div className="space-y-1">
                  <Diff mine={v} model={q.answer} explain={q.explain} term={Q_TERM[q.id]} />
                  {q.needsTouch && <p className="text-xs text-amber-900">✋ 写真だけでは決めきれない項目です。実際は触診で確かめます。</p>}
                </div>
              )}
            </div>
          );
        })}
        {s.submitted && (
          <div className="rounded-lg bg-sky-50 p-3 text-sm">
            <p className="font-bold">写真だけでは判断できないこと</p>
            <ul className="ml-4 list-disc">
              {c.cannotJudge.map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}

function midResult(c: MidCase, a: Record<string, Mark>) {
  const signs = (Object.keys(SIGN_LABEL) as SignKey[]).map((k) => ({ k, mine: a[k], model: c.model[k] }));
  const pct = a.areaPct;
  const mineArea = typeof pct === "number" ? areaScoreFromPct(pct) : null;
  const modelArea = areaScoreFromPct(c.model.areaPct);
  const mult = easiMultiplier(c.region, c.age);
  const sumMine = signs.every((x) => typeof x.mine === "number") ? signs.reduce((t, x) => t + (x.mine as number), 0) : null;
  const sumModel = signs.reduce((t, x) => t + x.model, 0);
  return {
    signs,
    mineArea,
    modelArea,
    mult,
    mineScore: sumMine !== null && mineArea !== null ? Math.round(sumMine * mineArea * mult * 1000) / 1000 : null,
    modelScore: Math.round(sumModel * modelArea * mult * 1000) / 1000,
    sumModel,
  };
}

function Mid({ s, set }: { s: PracticeState; set: (f: (p: PracticeState) => PracticeState) => void }) {
  const c = MID_CASES.find((x) => x.id === s.caseId)!;
  const r = midResult(c, s.answers);
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <div className="space-y-2">
        <Picture f={c.findings} label={c.site} region={c.region} />
        <p className="text-sm">
          <b>部位：</b>
          {REGION_LABEL[c.region]}（{c.site}）／{c.age}歳／評価日 {c.evalDate}
        </p>
        <p className="rounded-lg bg-slate-50 p-2 text-sm">{c.story}</p>
      </div>
      <div className="space-y-3">
        {(Object.keys(SIGN_LABEL) as SignKey[]).map((k) => (
          <div key={k} className="space-y-1 rounded-xl border border-slate-200 bg-white p-3" data-q={k}>
            <p className="font-bold">
              <TermWord id={k} />
            </p>
            <MarkPicker value={s.answers[k]} values={EASI_SEVERITY_VALUES} disabled={s.submitted} onChange={(v) => set((p) => ({ ...p, answers: { ...p.answers, [k]: v ?? "unrated" } }))} testId={`mid-${k}`} />
            {s.submitted && <Diff mine={s.answers[k]} model={c.model[k]} explain={c.explain[k]} term={k} />}
          </div>
        ))}
        <div className="space-y-1 rounded-xl border border-slate-200 bg-white p-3" data-q="area">
          <p className="font-bold">
            <TermWord id="area" />（{REGION_LABEL[c.region]}を100%として）
          </p>
          <NumberField
            label="病変の割合"
            unit="%"
            min={0}
            max={100}
            disabled={s.submitted}
            value={typeof s.answers.areaPct === "number" ? s.answers.areaPct : null}
            onChange={(n) => set((p) => ({ ...p, answers: { ...p.answers, areaPct: n ?? "unrated" } }))}
            testId="mid-area"
          />
          <span className="ml-2 text-sm">→ 面積スコア {r.mineArea ?? "—"}</span>
          {s.submitted && <Diff mine={r.mineArea ?? undefined} model={r.modelArea} explain={`${c.explain.area}（模範 ${c.model.areaPct}%）`} />}
        </div>
        {s.submitted && (
          <div className="rounded-lg bg-teal-50 p-3 text-sm" data-testid="mid-score">
            <p className="font-bold">部位スコア（係数×{r.mult}）</p>
            <p>
              あなた：{r.mineScore !== null ? fmt(r.mineScore) : "未回答の項目あり"}　／　模範：({c.model.erythema}＋{c.model.papule}＋{c.model.excoriation}＋{c.model.lichen})×{r.modelArea}×{r.mult}＝<b>{fmt(r.modelScore)}</b>
              {r.mineScore !== null && `　差 ${fmt(r.mineScore - r.modelScore)}`}
            </p>
            <ul className="ml-4 mt-1 list-disc text-xs">
              {c.cannotJudge.map((x) => (
                <li key={x}>写真だけでは判断できない：{x}</li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}

/** 点数の目安（用語の「点数ごとの違い」）を1行で */
function levelText(term: string | undefined, score: number | undefined): string | null {
  if (!term || score === undefined) return null;
  const lv = TERM_BY_ID[term]?.levels;
  if (!lv) return null;
  if (Number.isInteger(score)) return lv.find((l) => l.score === String(score))?.text ?? null;
  const lo = lv.find((l) => l.score === String(Math.floor(score)))?.text;
  const hi = lv.find((l) => l.score === String(Math.ceil(score)))?.text;
  return lo && hi ? `「${lo}」と「${hi}」の間` : null;
}

function Diff({ mine, model, explain, term }: { mine: Mark | undefined; model: number; explain: string; term?: string }) {
  const ok = mine === model;
  const mineNum = typeof mine === "number" ? mine : undefined;
  const modelLv = levelText(term, model);
  const mineLv = levelText(term, mineNum);
  return (
    <div className={`space-y-1 rounded-lg p-2 text-sm ${ok ? "bg-emerald-50" : "bg-amber-50"}`}>
      <p className="font-bold">{ok ? `◎ 正解：模範スコアは ${model} 点` : `△ あなた ${mineNum ?? "未回答"} 点 → 模範 ${model} 点${mineNum !== undefined ? `（差 ${fmt(mineNum - model)}）` : ""}`}</p>
      {modelLv && (
        <p>
          <span className="mr-1 rounded bg-white px-1.5 text-xs font-bold">{model}点の目安</span>
          {modelLv}
        </p>
      )}
      {!ok && mineLv && (
        <p className="text-slate-700">
          <span className="mr-1 rounded bg-white px-1.5 text-xs font-bold">{mineNum}点の目安</span>
          {mineLv}
        </p>
      )}
      <p>
        <span className="mr-1 rounded bg-white px-1.5 text-xs font-bold">見るところ・理由</span>
        {explain}
      </p>
    </div>
  );
}

function collectReview(s: PracticeState): ReviewItem[] {
  if (s.level === "初級") {
    const c = BASIC_CASES.find((x) => x.id === s.caseId)!;
    return c.questions
      .filter((q) => s.answers[q.id] !== q.answer)
      .map((q) => ({ caseId: c.id, caseTitle: c.title, item: q.label, mine: String(s.answers[q.id] ?? "未回答"), model: String(q.answer), explain: q.explain }));
  }
  const c = MID_CASES.find((x) => x.id === s.caseId)!;
  const r = midResult(c, s.answers);
  const out: ReviewItem[] = r.signs.filter((x) => x.mine !== x.model).map((x) => ({ caseId: c.id, caseTitle: c.title, item: SIGN_LABEL[x.k], mine: String(x.mine ?? "未回答"), model: String(x.model), explain: c.explain[x.k] }));
  if (r.mineArea !== r.modelArea) out.push({ caseId: c.id, caseTitle: c.title, item: "面積", mine: String(r.mineArea ?? "未回答"), model: String(r.modelArea), explain: c.explain.area });
  return out;
}

export function Practice({ s, set }: { s: PracticeState; set: (f: (p: PracticeState) => PracticeState) => void }) {
  const list = s.level === "初級" ? BASIC_CASES : MID_CASES;
  return (
    <div className="space-y-4" data-testid="practice">
      <p className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900">
        {PRACTICE_NOTE} <b>{MODEL_STATUS}</b>
      </p>
      <div className="flex flex-wrap items-center gap-2">
        {(["初級", "中級"] as const).map((lv) => (
          <button key={lv} type="button" aria-pressed={s.level === lv} data-testid={`level-${lv}`} onClick={() => set((p) => ({ ...p, level: lv, caseId: null, answers: {}, submitted: false }))} className={`rounded-lg border-2 px-4 py-2 text-sm font-bold ${s.level === lv ? "border-teal-700 bg-teal-700 text-white" : "border-slate-200 bg-white"}`}>
            {lv}
            <span className="ml-1 text-xs font-normal">{lv === "初級" ? "1項目ずつ選ぶ" : "部位ごとに中間点込みで採点"}</span>
          </button>
        ))}
      </div>
      <div className="flex flex-wrap gap-1.5">
        {list.map((c) => (
          <button key={c.id} type="button" aria-pressed={s.caseId === c.id} data-testid={`case-${c.id}`} onClick={() => set((p) => ({ ...p, caseId: c.id, answers: {}, submitted: false }))} className={`rounded-lg border px-3 py-1.5 text-sm ${s.caseId === c.id ? "border-teal-700 bg-teal-50 font-bold" : "border-slate-300 bg-white"}`}>
            {c.title}
            <span className="ml-1 text-xs text-slate-500">（{REGION_LABEL[c.region]}）</span>
          </button>
        ))}
      </div>
      {s.caseId && (
        <Section title={list.find((c) => c.id === s.caseId)?.title}>
          {s.level === "初級" ? <Basic s={s} set={set} /> : <Mid s={s} set={set} />}
          <div className="flex flex-wrap gap-2 border-t pt-3">
            {!s.submitted ? (
              <button
                type="button"
                className={btn.primary}
                data-testid="practice-submit"
                onClick={() =>
                  set((p) => {
                    const wrong = collectReview(p);
                    const rest = p.review.filter((x) => x.caseId !== p.caseId);
                    return { ...p, submitted: true, review: [...rest, ...wrong] };
                  })
                }
              >
                答え合わせ（模範スコアと比べる）
              </button>
            ) : (
              <button type="button" className={btn.secondary} onClick={() => set((p) => ({ ...p, answers: {}, submitted: false }))}>
                もう一度採点する
              </button>
            )}
          </div>
        </Section>
      )}
      <Section title={`復習リスト（${s.review.length}件）`} sub="間違えた項目が残ります。もう一度正しく答えると消えます。" tone="sky">
        {s.review.length === 0 ? (
          <p className="text-sm text-slate-600">まだありません。</p>
        ) : (
          <ul className="space-y-2" data-testid="review-list">
            {s.review.map((r, i) => (
              <li key={i} className="rounded-lg bg-white p-2 text-sm">
                <p className="font-bold">
                  {r.caseTitle}：{r.item}（あなた {r.mine}／模範 {r.model}）
                </p>
                <p className="text-xs">{r.explain}</p>
                <button
                  type="button"
                  className={`${btn.small} mt-1`}
                  onClick={() => {
                    const lv = BASIC_CASES.some((c) => c.id === r.caseId) ? "初級" : "中級";
                    set((p) => ({ ...p, level: lv, caseId: r.caseId, answers: {}, submitted: false }));
                  }}
                >
                  この症例をもう一度
                </button>
              </li>
            ))}
          </ul>
        )}
      </Section>
      <details className="rounded-lg border border-slate-200 bg-white p-3 text-sm">
        <summary className="cursor-pointer font-bold">院内承認済み写真を登録するときの決まり（将来）</summary>
        <ul className="ml-4 mt-2 list-disc">
          {REGISTRATION_RULES.map((x) => (
            <li key={x}>{x}</li>
          ))}
        </ul>
        <p className="mt-2 text-xs text-slate-600">登録の手順は docs/bioscore-photos.md にあります。写真は public/bioscore/photos/ に置き、src/data/bioscore/photos.ts の APPROVED_IMAGES に1件ずつ足します。項目が1つでも欠けている写真は画面に出ません。</p>
        <TermHelp id="easi" />
      </details>
    </div>
  );
}
