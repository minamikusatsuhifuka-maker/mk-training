"use client";

// バイオスコア採点（看護師用）
// 流れ：最初の画面 →（採点）疾患 → 条件・薬剤 →（切替なら）切替の記録 → 項目を1つずつ採点 → 採血 → まとめ・コピー
//                  →（練習）架空症例の模式図で採点 → 解説
// 患者名・IDは扱わない。入力はこの画面の中だけに保持し、サーバーには送らない。
// 空欄（null）は「未評価」で、0点とは区別する。

import { useEffect, useMemo, useState } from "react";
import {
  DISEASES,
  DRUGS,
  EASI_SIGNS,
  GUIDES,
  PASI_MULTIPLIER,
  PASI_SIGNS,
  PREV_DRUG_OPTIONS,
  RECEIPT_NOTES,
  REGIONS,
  SCORING_SOURCES,
  START_CRITERIA,
  SWITCH_REASONS,
  easiMultiplier,
  igaPnS,
  type Basis,
  type BioDrug,
  type DiseaseId,
  type DrugId,
  type PhotoTopic,
  type RegionId,
} from "@/data/bioscore";
import { PRACTICE_CASES } from "@/data/bioscore-practice";
import { SkinIllustration, topicSamples } from "@/components/bioscore/SkinIllustration";

// ------------------------------------------------------------------
// 型
// ------------------------------------------------------------------
type Mode = "home" | "score" | "practice";
type Step = "disease" | "condition" | "switch" | "items" | "labs" | "summary";
type Values = Record<string, number | null>;

type Conditions = {
  kind: "new" | "switch" | null;
  age: number | null;
  ageMonths: number | null;
  weight: number | null;
  route: "out" | "in" | null;
  drug: DrugId | null;
};

type SwitchInfo = {
  prevDrug: string;
  prevDrugOther: string;
  reasons: string[];
  reasonText: string;
  prevLastDate: string;
  newStartDate: string;
};

type Field = {
  key: string;
  label: string;
  guide: string;
  kind: "choice" | "number";
  choices?: { value: number; text: string }[];
  min?: number;
  max?: number;
  unit?: string;
  /** この値が入っていれば採点不要（例：面積0の部位の症状） */
  skipWhen?: (v: Values) => boolean;
};

type Card = { id: string; title: string; subtitle?: string; fields: Field[] };

// ------------------------------------------------------------------
// 小さな部品
// ------------------------------------------------------------------
function Confirm({ basis }: { basis: Basis }) {
  return (
    <span className="inline-flex flex-wrap items-center gap-1 text-[11px] text-slate-500">
      {basis.confirmed ? (
        <span className="rounded bg-emerald-100 px-1.5 py-0.5 font-medium text-emerald-800">資料で確認済</span>
      ) : (
        <span className="rounded bg-amber-200 px-1.5 py-0.5 font-bold text-amber-900">院長確認</span>
      )}
      {basis.url ? (
        <a href={basis.url} target="_blank" rel="noreferrer" className="underline">
          {basis.source ?? "出典"}
        </a>
      ) : (
        basis.source && <span>{basis.source}</span>
      )}
    </span>
  );
}

function StepBar({ steps, current }: { steps: { id: Step; label: string }[]; current: Step }) {
  const idx = steps.findIndex((s) => s.id === current);
  return (
    <ol className="flex flex-wrap gap-1.5" aria-label="進み具合">
      {steps.map((s, i) => (
        <li
          key={s.id}
          className={`rounded-full px-3 py-1 text-xs font-medium ${
            i === idx ? "bg-teal-700 text-white" : i < idx ? "bg-teal-100 text-teal-900" : "bg-slate-100 text-slate-500"
          }`}
          aria-current={i === idx ? "step" : undefined}
        >
          {i + 1}. {s.label}
          {i === idx && " ← いまここ"}
        </li>
      ))}
    </ol>
  );
}

function BigChoice({
  selected,
  onClick,
  title,
  hint,
  testId,
}: {
  selected: boolean;
  onClick: () => void;
  title: string;
  hint?: string;
  testId?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      data-testid={testId}
      aria-pressed={selected}
      className={`w-full rounded-xl border-2 px-4 py-3 text-left transition-colors ${
        selected ? "border-teal-700 bg-teal-50" : "border-slate-200 bg-white hover:border-teal-400"
      }`}
    >
      <span className="block text-base font-bold text-slate-900">
        {selected ? "✔ " : ""}
        {title}
      </span>
      {hint && <span className="mt-0.5 block text-xs text-slate-600">{hint}</span>}
    </button>
  );
}

function NavButtons({
  onBack,
  onNext,
  nextLabel = "次へ",
  nextDisabled,
  nextHint,
}: {
  onBack?: () => void;
  onNext?: () => void;
  nextLabel?: string;
  nextDisabled?: boolean;
  nextHint?: string;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-4">
      {onBack ? (
        <button type="button" onClick={onBack} className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50">
          ← 戻る
        </button>
      ) : (
        <span />
      )}
      <div className="flex items-center gap-2">
        {nextHint && <span className="text-xs text-amber-800">{nextHint}</span>}
        {onNext && (
          <button
            type="button"
            onClick={onNext}
            disabled={nextDisabled}
            className="rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-bold text-white hover:bg-teal-800 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-600"
          >
            {nextLabel} →
          </button>
        )}
      </div>
    </div>
  );
}

/** 押すと「はい／いいえ」を出してから実行するボタン（ブラウザの確認ダイアログを使わない） */
function ConfirmButton({ label, question, onConfirm, skip, className }: { label: string; question: string; onConfirm: () => void; skip?: boolean; className?: string }) {
  const [asking, setAsking] = useState(false);
  if (!asking)
    return (
      <button type="button" onClick={() => (skip ? onConfirm() : setAsking(true))} className={className}>
        {label}
      </button>
    );
  return (
    <span className="inline-flex flex-wrap items-center gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs text-amber-900" role="group">
      {question}
      <button type="button" onClick={onConfirm} className="rounded bg-amber-700 px-2.5 py-1 font-bold text-white">
        はい
      </button>
      <button type="button" onClick={() => setAsking(false)} className="rounded border border-slate-300 bg-white px-2.5 py-1 text-slate-700">
        いいえ
      </button>
    </span>
  );
}

// ------------------------------------------------------------------
// 計算
// ------------------------------------------------------------------
const fmt = (n: number) => (Math.round(n * 10) / 10).toFixed(1);

function ageYears(c: Conditions): number | null {
  if (c.age === null) return null;
  if (c.age === 0 && c.ageMonths !== null) return c.ageMonths / 12;
  return c.age;
}

function drugEligibility(drug: BioDrug, disease: DiseaseId, c: Conditions): { ok: boolean; reason?: string; note?: string } {
  const ind = drug.indications.find((i) => i.disease === disease);
  if (!ind) return { ok: false, reason: "この疾患の適応なし" };
  const age = ageYears(c);
  if (age === null) return { ok: false, reason: "年齢を入力すると表示" };
  if (age < ind.minAge) return { ok: false, reason: `対象は ${ind.note}` };
  if (ind.maxAgeExclusive !== undefined && age >= ind.maxAgeExclusive) return { ok: false, reason: `対象は ${ind.note}` };
  if (ind.minWeight !== undefined && age < 18) {
    if (c.weight === null) return { ok: true, note: `体重${ind.minWeight}kg以上が条件。体重を入力してください` };
    if (c.weight < ind.minWeight) return { ok: false, reason: `18歳未満は体重${ind.minWeight}kg以上が条件` };
  }
  return { ok: true };
}

function regionResult(prefix: "easi" | "pasi", region: RegionId, v: Values, age: number | null) {
  const signs = prefix === "easi" ? EASI_SIGNS : PASI_SIGNS;
  const area = v[`${prefix}.${region}.area`];
  const mult = prefix === "easi" ? easiMultiplier(region, age) : PASI_MULTIPLIER[region];
  if (area === null || area === undefined) return { done: false, score: null as number | null, missing: 1 + signs.filter((s) => v[`${prefix}.${region}.${s.key}`] == null).length };
  if (area === 0) return { done: true, score: 0, missing: 0 };
  const vals = signs.map((s) => v[`${prefix}.${region}.${s.key}`]);
  const missing = vals.filter((x) => x == null).length;
  if (missing > 0) return { done: false, score: null, missing };
  const sum = (vals as number[]).reduce((a, b) => a + b, 0);
  return { done: true, score: sum * area * mult, missing: 0 };
}

function totalResult(prefix: "easi" | "pasi", v: Values, age: number | null) {
  const regions = REGIONS.map((r) => ({ ...r, ...regionResult(prefix, r.id, v, age) }));
  const done = regions.every((r) => r.done);
  const total = done ? regions.reduce((a, r) => a + (r.score ?? 0), 0) : null;
  return { regions, done, total };
}

// ------------------------------------------------------------------
// 採点カード（選んだ条件で必要な項目だけ）
// ------------------------------------------------------------------
function choices(max: number, labels: string[]) {
  return Array.from({ length: max + 1 }, (_, i) => ({ value: i, text: `${i}${labels[i] ? `：${labels[i]}` : ""}` }));
}
const AREA_CHOICES = choices(6, ["なし", "1〜9%", "10〜29%", "30〜49%", "50〜69%", "70〜89%", "90〜100%"]);

function buildCards(disease: DiseaseId, c: Conditions): Card[] {
  const age = ageYears(c);
  const cards: Card[] = [];
  const regionCards = (prefix: "easi" | "pasi") =>
    REGIONS.map<Card>((r) => {
      const signs = prefix === "easi" ? EASI_SIGNS : PASI_SIGNS;
      const max = prefix === "easi" ? 3 : 4;
      const labels = prefix === "easi" ? ["なし", "軽度", "中等度", "高度"] : ["なし", "軽度", "中等度", "高度", "極めて高度"];
      const areaKey = `${prefix}.${r.id}.area`;
      return {
        id: `${prefix}-${r.id}`,
        title: `${prefix === "easi" ? "EASI" : "PASI"}：${r.label}`,
        subtitle: `${r.detail}。まず面積、次に症状を、この部位の平均的なところで採点`,
        fields: [
          { key: areaKey, label: "面積スコア", guide: `${prefix}.area`, kind: "choice", choices: AREA_CHOICES },
          ...signs.map<Field>((s) => ({
            key: `${prefix}.${r.id}.${s.key}`,
            label: s.label,
            guide: `${prefix}.${s.key}`,
            kind: "choice",
            choices: choices(max, labels),
            skipWhen: (v) => v[areaKey] === 0,
          })),
        ],
      };
    });

  if (disease === "ad") {
    const mitchga = c.drug === "mitchga60" || c.drug === "mitchga30";
    cards.push({
      id: "ad-iga",
      title: "IGA（全体の重症度）",
      subtitle: "全身をざっと見て、全体の印象で1つ選ぶ",
      fields: [{ key: "ad.iga", label: "IGA", guide: "ad.iga", kind: "choice", choices: choices(4, ["消失", "ほぼ消失", "軽症", "中等症", "重症"]) }],
    });
    cards.push(...regionCards("easi"));
    if (!mitchga) {
      cards.push({
        id: "ad-bsa",
        title: "体表面積（BSA）",
        subtitle: "湿疹がある面積の合計（%）",
        fields: [{ key: "ad.bsa", label: "体表面積", guide: "ad.bsa", kind: "number", min: 0, max: 100, unit: "%" }],
      });
    }
    if (mitchga) {
      if (age !== null && age >= 13) {
        cards.push({
          id: "ad-nrs",
          title: "そう痒 NRS／VAS（3日間）",
          subtitle: "投与2日前・前日・当日の3日間それぞれ。NRSかVASのどちらかでよい",
          fields: [
            ...[1, 2, 3].map<Field>((d) => ({ key: `nrs.d${d}`, label: `NRS ${["2日前", "前日", "当日"][d - 1]}`, guide: "nrs.itch", kind: "choice", choices: choices(10, ["なし"]) })),
            ...[1, 2, 3].map<Field>((d) => ({ key: `vas.d${d}`, label: `VAS ${["2日前", "前日", "当日"][d - 1]}`, guide: "nrs.vas", kind: "number", min: 0, max: 100, unit: "mm" })),
          ],
        });
      }
      cards.push({
        id: "ad-itch",
        title: "かゆみスコア（3日間）",
        subtitle: "投与2日前・前日・当日の3日間それぞれ",
        fields: [1, 2, 3].map<Field>((d) => ({
          key: `itch.d${d}`,
          label: `かゆみスコア ${["2日前", "前日", "当日"][d - 1]}`,
          guide: "itch.score",
          kind: "choice",
          choices: choices(4, ["なし", "軽微", "軽度", "中等度", "高度"]),
        })),
      });
    }
  }

  if (disease === "pn") {
    cards.push({
      id: "pn-count",
      title: "結節の数",
      subtitle: "全身の硬いぶつぶつを数える（IGA PN-S は自動で出ます）",
      fields: [{ key: "pn.count", label: "結節の数", guide: "pn.count", kind: "number", min: 0, max: 999, unit: "個" }],
    });
    cards.push({
      id: "pn-itch",
      title: "かゆみ（NRS・かゆみスコア）",
      subtitle: "本人に聞く",
      fields: [
        { key: "nrs.itch", label: "かゆみ NRS（いちばん強いとき）", guide: "nrs.itch", kind: "choice", choices: choices(10, ["なし"]) },
        { key: "itch.score", label: "かゆみスコア", guide: "itch.score", kind: "choice", choices: choices(4, ["なし", "軽微", "軽度", "中等度", "高度"]) },
      ],
    });
  }

  if (disease === "pso") {
    cards.push(...regionCards("pasi"));
    cards.push({
      id: "pso-bsa",
      title: "体表面積（BSA）・全体の重症度（PGA）",
      fields: [
        { key: "pso.bsa", label: "体表面積", guide: "pso.bsa", kind: "number", min: 0, max: 100, unit: "%" },
        { key: "pso.pga", label: "PGA", guide: "pso.pga", kind: "choice", choices: choices(4, ["消失", "ほぼ消失", "軽症", "中等症", "重症"]) },
      ],
    });
    cards.push({
      id: "pso-joint",
      title: "関節の症状（問診）",
      fields: [{ key: "pso.joint", label: "関節の痛み・腫れ・朝のこわばり", guide: "pso.joint", kind: "choice", choices: [{ value: 0, text: "なし" }, { value: 1, text: "あり" }] }],
    });
  }
  return cards;
}

// ------------------------------------------------------------------
// 参考写真パネル
// ------------------------------------------------------------------
function PhotoPanel({ topic, title, max, onClose }: { topic: PhotoTopic; title: string; max?: number; onClose: () => void }) {
  // EASI は 0〜3、PASI は 0〜4。その項目にない段階の見本は出さない
  const samples = topicSamples(topic).filter((s) => max === undefined || !/ (\d)/.test(s.label) || Number(/ (\d)/.exec(s.label)![1]) <= max);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-0 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label={`参考写真：${title}`}>
      <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-t-2xl bg-white p-4 shadow-xl sm:rounded-2xl sm:p-6">
        <div className="mb-3 flex items-start justify-between gap-3">
          <div>
            <h3 className="text-lg font-bold text-slate-900">参考写真：{title}</h3>
            <p className="text-xs text-slate-600">
              模式図です（実際の患者写真ではありません）。入力した内容はそのまま残っています。
            </p>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-bold text-white">
            閉じて入力に戻る
          </button>
        </div>
        {samples.length > 0 ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {samples.map((s, i) => (
              <SkinIllustration key={i} f={s.f} label={s.label} />
            ))}
          </div>
        ) : (
          <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">この項目は写真では判断できません。本人に聞いて（問診）入力してください。</p>
        )}
        <p className="mt-3 text-xs text-slate-500">実際の院内参考写真の登録は院長確認。</p>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------
// 1項目の入力
// ------------------------------------------------------------------
function FieldInput({
  field,
  values,
  setValue,
  onPhoto,
}: {
  field: Field;
  values: Values;
  setValue: (k: string, v: number | null) => void;
  onPhoto: (topic: PhotoTopic, title: string, max?: number) => void;
}) {
  const g = GUIDES[field.guide];
  const v = values[field.key] ?? null;
  const skipped = field.skipWhen?.(values) ?? false;
  return (
    <div className="grid gap-3 rounded-xl border border-slate-200 bg-white p-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] md:p-4" data-field={field.key}>
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-base font-bold text-slate-900">{field.label}</span>
          {skipped ? (
            <span className="rounded bg-slate-100 px-2 py-0.5 text-xs text-slate-600">面積0のため採点不要</span>
          ) : v === null ? (
            <span className="rounded bg-slate-200 px-2 py-0.5 text-xs font-bold text-slate-700">未評価</span>
          ) : (
            <span className="rounded bg-teal-100 px-2 py-0.5 text-xs font-bold text-teal-900">
              入力済：{v}
              {field.unit ?? (field.kind === "choice" ? "点" : "")}
            </span>
          )}
        </div>
        {!skipped &&
          (field.kind === "choice" ? (
            <div className="flex flex-wrap gap-1.5">
              {field.choices!.map((c) => (
                <button
                  key={c.value}
                  type="button"
                  aria-pressed={v === c.value}
                  onClick={() => setValue(field.key, v === c.value ? null : c.value)}
                  className={`min-h-[40px] rounded-lg border px-3 py-1.5 text-sm ${
                    v === c.value ? "border-teal-700 bg-teal-700 font-bold text-white" : "border-slate-300 bg-white text-slate-800 hover:border-teal-500"
                  }`}
                >
                  {c.text}
                </button>
              ))}
            </div>
          ) : (
            <label className="flex items-center gap-2">
              <input
                type="number"
                inputMode="numeric"
                min={field.min}
                max={field.max}
                value={v ?? ""}
                placeholder="未評価"
                onChange={(e) => {
                  const t = e.target.value;
                  if (t === "") return setValue(field.key, null);
                  const n = Number(t);
                  if (Number.isNaN(n)) return;
                  setValue(field.key, Math.max(field.min ?? -Infinity, Math.min(field.max ?? Infinity, n)));
                }}
                className="w-32 rounded-lg border border-slate-300 px-3 py-2 text-base"
                aria-label={field.label}
              />
              <span className="text-sm text-slate-700">{field.unit}</span>
            </label>
          ))}
        {!skipped && v !== null && (
          <button type="button" onClick={() => setValue(field.key, null)} className="text-xs text-slate-500 underline">
            未評価に戻す
          </button>
        )}
      </div>
      {g && (
        <aside className="space-y-1.5 rounded-lg bg-sky-50 p-3 text-sm text-slate-800">
          <p>
            <span className="font-bold text-sky-900">👀 何を見るか：</span>
            {g.look}
          </p>
          <div>
            <span className="font-bold text-sky-900">📏 点数の目安：</span>
            <ul className="ml-4 list-disc text-xs leading-relaxed">
              {g.scale.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ul>
          </div>
          <p className="text-xs">
            <span className="font-bold text-sky-900">✏️ 採点例：</span>
            {g.example}
          </p>
          {g.touch && (
            <p className="rounded bg-amber-100 px-2 py-1 text-xs text-amber-900">
              <span className="font-bold">✋ 写真だけでは判断できない：</span>
              {g.touch}
            </p>
          )}
          {g.photo && g.photo !== "nrs" && (
            <button
              type="button"
              onClick={() => onPhoto(g.photo!, field.label, field.kind === "choice" && g.photo !== "area" && g.photo !== "iga" ? field.choices!.length - 1 : undefined)}
              className="mt-1 rounded-lg border border-sky-400 bg-white px-3 py-1.5 text-xs font-bold text-sky-900 hover:bg-sky-100"
            >
              📷 参考写真を見る
            </button>
          )}
        </aside>
      )}
    </div>
  );
}

// ------------------------------------------------------------------
// 記録文
// ------------------------------------------------------------------
function today() {
  const d = new Date();
  return `${d.getFullYear()}/${String(d.getMonth() + 1).padStart(2, "0")}/${String(d.getDate()).padStart(2, "0")}`;
}

function daysBetween(a: string, b: string): number | null {
  if (!a || !b) return null;
  const da = new Date(a);
  const db = new Date(b);
  if (Number.isNaN(da.getTime()) || Number.isNaN(db.getTime())) return null;
  return Math.round((db.getTime() - da.getTime()) / 86400000);
}

type Summary = { lines: { label: string; value: string }[]; missing: string[] };

function buildSummary(disease: DiseaseId, cards: Card[], v: Values, c: Conditions): Summary {
  const age = ageYears(c);
  const lines: Summary["lines"] = [];
  const missing: string[] = [];
  for (const card of cards) {
    for (const f of card.fields) {
      if (f.skipWhen?.(v)) continue;
      if (v[f.key] == null) {
        // VAS は NRS が入っていれば不要
        if (f.key.startsWith("vas.") && v[f.key.replace("vas.", "nrs.")] != null) continue;
        if (f.key.startsWith("nrs.d") && v[f.key.replace("nrs.", "vas.")] != null) continue;
        missing.push(card.title.startsWith("EASI") || card.title.startsWith("PASI") ? `${card.title}・${f.label}` : f.label);
      }
    }
  }
  const show = (k: string, unit = "") => (v[k] == null ? "未評価" : `${v[k]}${unit}`);
  if (disease === "ad") {
    lines.push({ label: "IGA", value: show("ad.iga") });
    const t = totalResult("easi", v, age);
    const head = t.regions.find((r) => r.id === "head")!;
    lines.push({
      label: "EASI",
      value: t.done
        ? `${fmt(t.total!)}（頭頸部 ${fmt(head.score!)}／${t.regions.filter((r) => r.id !== "head").map((r) => `${r.label} ${fmt(r.score!)}`).join("／")}）`
        : `未確定（未評価あり）${head.done ? `　頭頸部 ${fmt(head.score!)}` : ""}`,
    });
    if (c.drug !== "mitchga60" && c.drug !== "mitchga30") lines.push({ label: "体表面積", value: show("ad.bsa", "%") });
    if (c.drug === "mitchga60" || c.drug === "mitchga30") {
      if (age !== null && age >= 13) {
        lines.push({ label: "そう痒NRS（2日前/前日/当日）", value: [1, 2, 3].map((d) => show(`nrs.d${d}`)).join("／") });
        if ([1, 2, 3].some((d) => v[`vas.d${d}`] != null)) lines.push({ label: "そう痒VAS（2日前/前日/当日）", value: [1, 2, 3].map((d) => show(`vas.d${d}`, "mm")).join("／") });
      }
      lines.push({ label: "かゆみスコア（2日前/前日/当日）", value: [1, 2, 3].map((d) => show(`itch.d${d}`)).join("／") });
    }
  }
  if (disease === "pn") {
    const n = v["pn.count"];
    lines.push({ label: "結節の数", value: n == null ? "未評価" : `${n}個（IGA PN-S ${igaPnS(n)}）` });
    lines.push({ label: "かゆみNRS", value: show("nrs.itch") });
    lines.push({ label: "かゆみスコア", value: show("itch.score") });
  }
  if (disease === "pso") {
    const t = totalResult("pasi", v, age);
    lines.push({
      label: "PASI",
      value: t.done ? `${fmt(t.total!)}（${t.regions.map((r) => `${r.label} ${fmt(r.score!)}`).join("／")}）` : "未確定（未評価あり）",
    });
    lines.push({ label: "体表面積", value: show("pso.bsa", "%") });
    lines.push({ label: "PGA", value: show("pso.pga") });
    lines.push({ label: "関節症状", value: v["pso.joint"] == null ? "未評価" : v["pso.joint"] ? "あり（医師に報告）" : "なし" });
  }
  return { lines, missing };
}

function buildRecord(args: {
  disease: DiseaseId;
  c: Conditions;
  drug: BioDrug | null;
  sw: SwitchInfo;
  summary: Summary;
  labsChecked: string[];
}): string {
  const { disease, c, drug, sw, summary, labsChecked } = args;
  const dz = DISEASES.find((d) => d.id === disease)!;
  const age = c.age === null ? "未入力" : c.age === 0 && c.ageMonths !== null ? `${c.ageMonths}か月` : `${c.age}歳`;
  const out: string[] = [];
  out.push(`【バイオスコア評価】${today()}`);
  out.push(`疾患：${dz.label}`);
  out.push(
    `区分：${c.kind === "switch" ? "薬剤切替" : "新規導入"}／薬剤：${drug?.name ?? "未選択"}／${c.route === "in" ? "院内注射" : c.route === "out" ? "院外処方" : "投与方法未選択"}`,
  );
  out.push(`年齢：${age}${c.weight !== null ? `／体重：${c.weight}kg` : ""}`);
  out.push("＜スコア＞");
  for (const l of summary.lines) out.push(`${l.label}：${l.value}`);
  out.push(`＜未評価＞${summary.missing.length ? summary.missing.join("、") : "なし"}`);
  if (c.kind === "switch") {
    const prev = sw.prevDrug === "その他" || sw.prevDrug === "ほかの生物学的製剤" ? `${sw.prevDrug}（${sw.prevDrugOther || "名称未入力"}）` : sw.prevDrug || "未入力";
    const gap = daysBetween(sw.prevLastDate, sw.newStartDate);
    out.push("＜薬剤切替＞");
    out.push(`前薬：${prev} → 新薬：${drug?.name ?? "未選択"}`);
    out.push(`切替理由：${[...sw.reasons, sw.reasonText].filter(Boolean).join("、") || "未入力"}`);
    out.push(`前薬の最終投与日：${sw.prevLastDate || "未入力"}／新薬の開始予定日：${sw.newStartDate || "未入力"}${gap !== null ? `（間隔 ${gap}日）` : ""}`);
  }
  if (labsChecked.length) out.push(`＜採血・確認＞${labsChecked.join("、")}`);
  out.push("評価：看護師（　　　）／医師確認：（　　　）");
  return out.join("\n");
}

async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* 下の方法を試す */
  }
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

// ------------------------------------------------------------------
// 写真で練習する
// ------------------------------------------------------------------
function Practice({ onHome }: { onHome: () => void }) {
  const [idx, setIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [checked, setChecked] = useState(false);
  const cs = PRACTICE_CASES[idx];
  const allAnswered = cs.questions.every((q) => answers[q.id] !== undefined);
  const correct = cs.questions.filter((q) => answers[q.id] === q.answer).length;
  const go = (i: number) => {
    setIdx(i);
    setAnswers({});
    setChecked(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  return (
    <div className="space-y-4" data-testid="practice">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-medium text-slate-700">
          写真で練習する　{idx + 1} / {PRACTICE_CASES.length} 症例（すべて架空症例）
        </p>
        <button type="button" onClick={onHome} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700">
          最初の画面へ
        </button>
      </div>
      <div className="rounded-2xl border border-slate-200 bg-white p-4 md:p-6">
        <h2 className="text-lg font-bold text-slate-900">{cs.title}</h2>
        <p className="mt-1 text-sm text-slate-700">
          <span className="font-bold">部位：</span>
          {cs.site}
        </p>
        <p className="text-sm text-slate-700">{cs.story}</p>
        <div className="mt-3 grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <SkinIllustration f={cs.findings} label="参考写真（模式図・架空症例）" className="md:sticky md:top-4 md:self-start" />
          <div className="space-y-4">
            {cs.questions.map((q) => {
              const a = answers[q.id];
              const ok = a === q.answer;
              return (
                <div key={q.id} className="space-y-2" data-question={q.id}>
                  <p className="font-bold text-slate-900">
                    {q.label}
                    {q.needsTouch && <span className="ml-2 rounded bg-amber-200 px-1.5 py-0.5 text-[11px] text-amber-900">触診も必要</span>}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {q.options.map((o) => (
                      <button
                        key={o.value}
                        type="button"
                        disabled={checked}
                        aria-pressed={a === o.value}
                        onClick={() => setAnswers((p) => ({ ...p, [q.id]: o.value }))}
                        className={`min-h-[40px] rounded-lg border px-3 py-1.5 text-sm ${
                          checked && o.value === q.answer
                            ? "border-emerald-700 bg-emerald-600 font-bold text-white"
                            : a === o.value
                              ? checked
                                ? "border-rose-700 bg-rose-600 font-bold text-white"
                                : "border-teal-700 bg-teal-700 font-bold text-white"
                              : "border-slate-300 bg-white text-slate-800"
                        }`}
                      >
                        {o.text}
                      </button>
                    ))}
                  </div>
                  {checked && (
                    <div className={`rounded-lg p-3 text-sm ${ok ? "bg-emerald-50 text-emerald-900" : "bg-rose-50 text-rose-900"}`}>
                      <p className="font-bold">{ok ? "◯ 正解" : `✕ 正解は「${q.options.find((o) => o.value === q.answer)?.text}」`}</p>
                      <p className="mt-1">
                        <span className="font-bold">見る所見と理由：</span>
                        {q.explain}
                      </p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
        {checked && (
          <div className="mt-4 space-y-3">
            <p className="text-base font-bold text-slate-900" data-testid="practice-result">
              {cs.questions.length}問中 {correct}問 正解
            </p>
            <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
              <p className="font-bold">✋ 写真だけでは判断できない所見（触診・問診で確認）</p>
              <ul className="ml-5 mt-1 list-disc">
                {cs.cannotJudge.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
            </div>
          </div>
        )}
        <div className="mt-4 flex flex-wrap justify-between gap-2 border-t pt-4">
          <button type="button" disabled={idx === 0} onClick={() => go(idx - 1)} className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-700 disabled:opacity-40">
            ← 前の症例
          </button>
          {!checked ? (
            <button
              type="button"
              disabled={!allAnswered}
              onClick={() => setChecked(true)}
              className="rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-bold text-white disabled:bg-slate-300 disabled:text-slate-600"
            >
              {allAnswered ? "回答して解説を見る" : "すべての問いに答えてください"}
            </button>
          ) : idx < PRACTICE_CASES.length - 1 ? (
            <button type="button" onClick={() => go(idx + 1)} className="rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-bold text-white">
              次の症例へ →
            </button>
          ) : (
            <button type="button" onClick={onHome} className="rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-bold text-white">
              練習を終えて最初の画面へ
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------
// 本体
// ------------------------------------------------------------------
const EMPTY_COND: Conditions = { kind: null, age: null, ageMonths: null, weight: null, route: null, drug: null };
const EMPTY_SW: SwitchInfo = { prevDrug: "", prevDrugOther: "", reasons: [], reasonText: "", prevLastDate: "", newStartDate: "" };

export default function BioscoreApp() {
  const [mode, setMode] = useState<Mode>("home");
  const [step, setStep] = useState<Step>("disease");
  const [disease, setDisease] = useState<DiseaseId | null>(null);
  const [cond, setCond] = useState<Conditions>(EMPTY_COND);
  const [sw, setSw] = useState<SwitchInfo>(EMPTY_SW);
  const [values, setValues] = useState<Values>({});
  const [cardIdx, setCardIdx] = useState(0);
  const [photo, setPhoto] = useState<{ topic: PhotoTopic; title: string; max?: number } | null>(null);
  const [labsChecked, setLabsChecked] = useState<string[]>([]);
  const [record, setRecord] = useState("");
  const [recordEdited, setRecordEdited] = useState(false);
  const [copyState, setCopyState] = useState<"idle" | "ok" | "ng">("idle");

  const drug = DRUGS.find((d) => d.id === cond.drug) ?? null;
  const cards = useMemo(() => (disease ? buildCards(disease, cond) : []), [disease, cond]);
  const summary = useMemo(() => (disease ? buildSummary(disease, cards, values, cond) : { lines: [], missing: [] }), [disease, cards, values, cond]);
  const autoRecord = useMemo(
    () => (disease ? buildRecord({ disease, c: cond, drug, sw, summary, labsChecked }) : ""),
    [disease, cond, drug, sw, summary, labsChecked],
  );
  // 手で直していなければ、入力から作った記録文をそのまま出す
  const recordText = recordEdited ? record : autoRecord;

  // 入力途中で画面を閉じようとしたら確認
  const dirty = mode === "score" && (disease !== null || Object.keys(values).length > 0);
  useEffect(() => {
    if (!dirty) return;
    const h = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [dirty]);

  const steps: { id: Step; label: string }[] = [
    { id: "disease", label: "疾患" },
    { id: "condition", label: "条件・薬剤" },
    ...(cond.kind === "switch" ? [{ id: "switch" as Step, label: "切替の記録" }] : []),
    { id: "items", label: "採点" },
    { id: "labs", label: "採血" },
    { id: "summary", label: "まとめ・コピー" },
  ];
  const goStep = (s: Step) => {
    setStep(s);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const nextOf = (s: Step) => steps[Math.min(steps.length - 1, steps.findIndex((x) => x.id === s) + 1)].id;
  const prevOf = (s: Step) => steps[Math.max(0, steps.findIndex((x) => x.id === s) - 1)].id;

  const setValue = (k: string, v: number | null) =>
    setValues((p) => {
      const n = { ...p };
      if (v === null) delete n[k];
      else n[k] = v;
      return n;
    });

  const resetAll = () => {
    setDisease(null);
    setCond(EMPTY_COND);
    setSw(EMPTY_SW);
    setValues({});
    setCardIdx(0);
    setLabsChecked([]);
    setRecordEdited(false);
    setCopyState("idle");
    setStep("disease");
  };

  // ---------------- 最初の画面 ----------------
  if (mode === "home") {
    return (
      <div className="space-y-6" data-testid="home">
        <div className="grid gap-4 sm:grid-cols-2">
          <button
            type="button"
            data-testid="start-scoring"
            onClick={() => {
              resetAll();
              setMode("score");
            }}
            className="flex min-h-[140px] flex-col items-center justify-center gap-2 rounded-2xl bg-teal-700 px-6 py-6 text-white shadow-md hover:bg-teal-800 focus:outline-none focus:ring-4 focus:ring-teal-300"
          >
            <span className="text-4xl" aria-hidden>
              📝
            </span>
            <span className="text-2xl font-bold">採点をはじめる</span>
            <span className="text-sm text-teal-50">患者さんのスコアをつけて、カルテ用の記録を作る</span>
          </button>
          <button
            type="button"
            data-testid="start-practice"
            onClick={() => setMode("practice")}
            className="flex min-h-[140px] flex-col items-center justify-center gap-2 rounded-2xl bg-sky-700 px-6 py-6 text-white shadow-md hover:bg-sky-800 focus:outline-none focus:ring-4 focus:ring-sky-300"
          >
            <span className="text-4xl" aria-hidden>
              📷
            </span>
            <span className="text-2xl font-bold">写真で練習する</span>
            <span className="text-sm text-sky-50">架空症例で採点し、どこを見るかの解説を読む</span>
          </button>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-700">
          <p className="font-bold text-slate-900">はじめての方へ（使い方）</p>
          <ol className="ml-5 mt-1 list-decimal space-y-0.5">
            <li>「採点をはじめる」→ 疾患 → 新規／切替・年齢・投与方法・薬剤 を選ぶ</li>
            <li>出てきた項目を上から1つずつ入力（右側に「何を見るか・点数の目安・採点例」）</li>
            <li>最後のまとめで「カルテ用にコピー」→ 電子カルテに貼り付け</li>
          </ol>
          <p className="mt-2 text-xs text-slate-500">
            患者名・IDは入力しません。入力内容はこの画面の中だけにあり、保存・送信されません（画面を閉じると消えます）。
          </p>
        </div>
      </div>
    );
  }

  if (mode === "practice") return <Practice onHome={() => setMode("home")} />;

  // ---------------- 採点 ----------------
  const eligible = disease ? DRUGS.map((d) => ({ d, e: drugEligibility(d, disease, cond) })) : [];
  const shown = eligible.filter((x) => x.e.ok);
  const hidden = eligible.filter((x) => !x.e.ok && x.d.indications.some((i) => i.disease === disease));
  const ageY = ageYears(cond);
  const needWeight =
    disease !== null && ageY !== null && ageY < 18 && DRUGS.some((d) => d.indications.some((i) => i.disease === disease && i.minWeight !== undefined));

  const conditionOk = cond.kind !== null && cond.age !== null && (cond.age !== 0 || cond.ageMonths !== null) && cond.route !== null && cond.drug !== null;
  const card = cards[Math.min(cardIdx, Math.max(0, cards.length - 1))];
  const cardMissing = (c: Card) => c.fields.filter((f) => !f.skipWhen?.(values) && values[f.key] == null).length;

  return (
    <div className="space-y-4" data-testid="scoring">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <StepBar steps={steps} current={step} />
        <ConfirmButton
          label="最初の画面へ"
          question="入力した内容は消えます。戻りますか？"
          skip={!dirty}
          onConfirm={() => setMode("home")}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-700"
        />
      </div>

      {/* 1. 疾患 */}
      {step === "disease" && (
        <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 md:p-6">
          <h2 className="text-lg font-bold text-slate-900">疾患を選んでください</h2>
          <div className="grid gap-2 sm:grid-cols-3">
            {DISEASES.map((d) => (
              <BigChoice
                key={d.id}
                testId={`disease-${d.id}`}
                selected={disease === d.id}
                onClick={() => {
                  if (disease !== d.id) {
                    setDisease(d.id);
                    setCond((c) => ({ ...c, drug: null }));
                    setValues({});
                    setCardIdx(0);
                    setLabsChecked([]);
                  }
                }}
                title={d.label}
                hint={d.hint}
              />
            ))}
          </div>
          <NavButtons onNext={() => goStep("condition")} nextDisabled={!disease} nextHint={!disease ? "疾患を1つ選ぶと次へ進めます" : undefined} />
        </section>
      )}

      {/* 2. 条件・薬剤 */}
      {step === "condition" && disease && (
        <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-4 md:p-6">
          <h2 className="text-lg font-bold text-slate-900">
            条件と薬剤を選んでください <span className="text-sm font-normal text-slate-600">（{DISEASES.find((d) => d.id === disease)!.label}）</span>
          </h2>
          <div className="space-y-2">
            <p className="font-bold text-slate-800">① 新規導入／薬剤切替</p>
            <div className="grid gap-2 sm:grid-cols-2">
              <BigChoice testId="kind-new" selected={cond.kind === "new"} onClick={() => setCond({ ...cond, kind: "new" })} title="新規導入" hint="はじめてこの生物学的製剤を使う" />
              <BigChoice testId="kind-switch" selected={cond.kind === "switch"} onClick={() => setCond({ ...cond, kind: "switch" })} title="薬剤切替" hint="ほかの薬から切り替える（前薬・理由・日付を記録）" />
            </div>
          </div>
          <div className="space-y-2">
            <p className="font-bold text-slate-800">② 年齢{needWeight ? "・体重" : ""}</p>
            <div className="flex flex-wrap items-center gap-3">
              <label className="flex items-center gap-2">
                <input
                  type="number"
                  min={0}
                  max={120}
                  value={cond.age ?? ""}
                  placeholder="例：34"
                  data-testid="age"
                  onChange={(e) => setCond({ ...cond, age: e.target.value === "" ? null : Math.max(0, Math.floor(Number(e.target.value))), drug: null })}
                  className="w-24 rounded-lg border border-slate-300 px-3 py-2 text-base"
                  aria-label="年齢（歳）"
                />
                <span className="text-sm">歳</span>
              </label>
              {cond.age === 0 && (
                <label className="flex items-center gap-2">
                  <input
                    type="number"
                    min={0}
                    max={11}
                    value={cond.ageMonths ?? ""}
                    onChange={(e) => setCond({ ...cond, ageMonths: e.target.value === "" ? null : Number(e.target.value), drug: null })}
                    className="w-20 rounded-lg border border-slate-300 px-3 py-2 text-base"
                    aria-label="月齢"
                  />
                  <span className="text-sm">か月（1歳未満のとき）</span>
                </label>
              )}
              {needWeight && (
                <label className="flex items-center gap-2">
                  <input
                    type="number"
                    min={0}
                    max={200}
                    value={cond.weight ?? ""}
                    placeholder="例：42"
                    onChange={(e) => setCond({ ...cond, weight: e.target.value === "" ? null : Number(e.target.value) })}
                    className="w-24 rounded-lg border border-slate-300 px-3 py-2 text-base"
                    aria-label="体重（kg）"
                  />
                  <span className="text-sm">kg（18歳未満は体重で使える薬・量が変わる）</span>
                </label>
              )}
            </div>
          </div>
          <div className="space-y-2">
            <p className="font-bold text-slate-800">③ 院外処方／院内注射</p>
            <div className="grid gap-2 sm:grid-cols-2">
              <BigChoice testId="route-out" selected={cond.route === "out"} onClick={() => setCond({ ...cond, route: "out" })} title="院外処方" hint="薬局で受け取り、自己注射" />
              <BigChoice testId="route-in" selected={cond.route === "in"} onClick={() => setCond({ ...cond, route: "in" })} title="院内注射" hint="当院で注射する" />
            </div>
          </div>
          <div className="space-y-2">
            <p className="font-bold text-slate-800">④ 薬剤（この疾患・年齢で使えるものだけ表示）</p>
            {cond.age === null ? (
              <p className="rounded-lg bg-slate-100 p-3 text-sm text-slate-700">先に②の年齢を入力すると、使える薬剤が表示されます。</p>
            ) : shown.length === 0 ? (
              <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">この年齢で使える対象薬はありません。医師に確認してください。</p>
            ) : (
              <div className="grid gap-2 sm:grid-cols-2">
                {shown.map(({ d, e }) => {
                  const ind = d.indications.find((i) => i.disease === disease)!;
                  return (
                    <div key={d.id} className="space-y-1">
                      <BigChoice
                        testId={`drug-${d.id}`}
                        selected={cond.drug === d.id}
                        onClick={() => {
                          setCond({ ...cond, drug: d.id });
                          setCardIdx(0);
                        }}
                        title={d.name}
                        hint={`${d.generic}／${ind.note}`}
                      />
                      <Confirm basis={ind.basis} />
                      {e.note && <p className="text-xs font-bold text-amber-800">⚠ {e.note}</p>}
                    </div>
                  );
                })}
              </div>
            )}
            {hidden.length > 0 && cond.age !== null && (
              <details className="text-xs text-slate-600">
                <summary className="cursor-pointer">表示していない薬剤（{hidden.length}）と理由</summary>
                <ul className="ml-5 mt-1 list-disc">
                  {hidden.map(({ d, e }) => (
                    <li key={d.id}>
                      {d.name}：{e.reason}
                    </li>
                  ))}
                </ul>
              </details>
            )}
            {drug && cond.route === "out" && !drug.selfInjection.ok && (
              <p className="rounded-lg bg-amber-100 p-3 text-sm text-amber-900">
                ⚠ {drug.name}：{drug.selfInjection.text}。院外処方でよいか医師に確認してください。 <Confirm basis={drug.selfInjection} />
              </p>
            )}
            {drug && cond.route === "out" && drug.selfInjection.ok && (
              <p className="text-xs text-slate-600">
                自己注射：{drug.selfInjection.text} <Confirm basis={drug.selfInjection} />
              </p>
            )}
          </div>
          <NavButtons
            onBack={() => goStep("disease")}
            onNext={() => goStep(nextOf("condition"))}
            nextDisabled={!conditionOk}
            nextHint={!conditionOk ? "①〜④をすべて選ぶと次へ進めます" : undefined}
          />
        </section>
      )}

      {/* 3. 切替の記録 */}
      {step === "switch" && disease && (
        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 md:p-6">
          <h2 className="text-lg font-bold text-slate-900">薬剤切替の記録</h2>
          <div className="grid gap-4 md:grid-cols-2">
            <label className="space-y-1">
              <span className="block font-bold text-slate-800">前薬</span>
              <select
                data-testid="prev-drug"
                value={sw.prevDrug}
                onChange={(e) => setSw({ ...sw, prevDrug: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-base"
              >
                <option value="">選んでください</option>
                {PREV_DRUG_OPTIONS.filter((o) => o !== drug?.name).map((o) => (
                  <option key={o} value={o}>
                    {o}
                  </option>
                ))}
              </select>
              {(sw.prevDrug === "その他" || sw.prevDrug === "ほかの生物学的製剤" || sw.prevDrug === "JAK阻害薬（内服）") && (
                <input
                  value={sw.prevDrugOther}
                  onChange={(e) => setSw({ ...sw, prevDrugOther: e.target.value })}
                  placeholder="薬の名前"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-base"
                  aria-label="前薬の名前"
                />
              )}
            </label>
            <div className="space-y-1">
              <span className="block font-bold text-slate-800">新薬</span>
              <p className="rounded-lg bg-slate-100 px-3 py-2 text-base">{drug?.name}（前の画面で選んだ薬）</p>
            </div>
            <label className="space-y-1">
              <span className="block font-bold text-slate-800">前薬の最終投与日</span>
              <input
                type="date"
                data-testid="prev-last-date"
                value={sw.prevLastDate}
                onChange={(e) => setSw({ ...sw, prevLastDate: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-base"
              />
            </label>
            <label className="space-y-1">
              <span className="block font-bold text-slate-800">新薬の開始予定日</span>
              <input
                type="date"
                data-testid="new-start-date"
                value={sw.newStartDate}
                onChange={(e) => setSw({ ...sw, newStartDate: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-base"
              />
            </label>
          </div>
          {(() => {
            const g = daysBetween(sw.prevLastDate, sw.newStartDate);
            if (g === null) return null;
            return g < 0 ? (
              <p className="rounded-lg bg-rose-100 p-2 text-sm font-bold text-rose-900">⚠ 開始予定日が前薬の最終投与日より前です。日付を確認してください。</p>
            ) : (
              <p className="text-sm text-slate-700">
                前薬の最終投与から新薬開始まで <b>{g}日</b>。切替の間隔は医師の指示に従う（院長確認）。
              </p>
            );
          })()}
          <div className="space-y-2">
            <span className="block font-bold text-slate-800">切替理由（複数可）</span>
            <div className="flex flex-wrap gap-1.5">
              {SWITCH_REASONS.map((r) => {
                const on = sw.reasons.includes(r);
                return (
                  <button
                    key={r}
                    type="button"
                    aria-pressed={on}
                    onClick={() => setSw({ ...sw, reasons: on ? sw.reasons.filter((x) => x !== r) : [...sw.reasons, r] })}
                    className={`rounded-lg border px-3 py-1.5 text-sm ${on ? "border-teal-700 bg-teal-700 font-bold text-white" : "border-slate-300 bg-white text-slate-800"}`}
                  >
                    {r}
                  </button>
                );
              })}
            </div>
            <input
              value={sw.reasonText}
              onChange={(e) => setSw({ ...sw, reasonText: e.target.value })}
              placeholder="補足（例：16週でEASIの改善が乏しい）"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-base"
              aria-label="切替理由の補足"
            />
          </div>
          <NavButtons onBack={() => goStep("condition")} onNext={() => goStep("items")} nextHint={!sw.prevDrug || !sw.prevLastDate || !sw.newStartDate ? "空欄はまとめで「未入力」と表示されます" : undefined} />
        </section>
      )}

      {/* 4. 採点（1枚ずつ） */}
      {step === "items" && disease && card && (
        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 md:p-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-lg font-bold text-slate-900" data-testid="card-title">
              {card.title}
            </h2>
            <span className="text-sm text-slate-600">
              {cardIdx + 1} / {cards.length} 項目目
            </span>
          </div>
          {card.subtitle && <p className="text-sm text-slate-700">{card.subtitle}</p>}
          <div className="space-y-3">
            {card.fields.map((f) => (
              <FieldInput key={f.key} field={f} values={values} setValue={setValue} onPhoto={(topic, title, max) => setPhoto({ topic, title, max })} />
            ))}
          </div>
          {card.id.startsWith("easi-") || card.id.startsWith("pasi-") ? (
            (() => {
              const prefix = card.id.startsWith("easi") ? "easi" : "pasi";
              const region = card.id.split("-")[1] as RegionId;
              const r = regionResult(prefix, region, values, ageY);
              return (
                <p className="rounded-lg bg-slate-50 p-2 text-sm text-slate-700">
                  この部位のスコア：{r.done ? <b>{fmt(r.score!)}</b> : <span>未確定（未評価 {r.missing}）</span>}
                </p>
              );
            })()
          ) : null}
          {card.id === "pn-count" && values["pn.count"] != null && (
            <p className="rounded-lg bg-slate-50 p-2 text-sm text-slate-700">
              IGA PN-S：<b>{igaPnS(values["pn.count"]!)}</b>
            </p>
          )}
          <details className="text-xs text-slate-600">
            <summary className="cursor-pointer">項目の一覧（タップで移動）</summary>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {cards.map((c, i) => {
                const m = cardMissing(c);
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setCardIdx(i)}
                    className={`rounded border px-2 py-1 ${i === cardIdx ? "border-teal-700 bg-teal-50" : "border-slate-300 bg-white"}`}
                  >
                    {c.title}
                    {m > 0 ? `（未評価${m}）` : " ✔"}
                  </button>
                );
              })}
            </div>
          </details>
          <NavButtons
            onBack={() => (cardIdx > 0 ? setCardIdx(cardIdx - 1) : goStep(prevOf("items")))}
            onNext={() => {
              if (cardIdx < cards.length - 1) {
                setCardIdx(cardIdx + 1);
                window.scrollTo({ top: 0, behavior: "smooth" });
              } else goStep("labs");
            }}
            nextLabel={cardIdx < cards.length - 1 ? "次の項目へ" : "採血の確認へ"}
            nextHint={cardMissing(card) > 0 ? `未評価 ${cardMissing(card)}（空欄のままでも進めます）` : undefined}
          />
        </section>
      )}

      {/* 5. 採血 */}
      {step === "labs" && disease && drug && (
        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 md:p-6">
          <h2 className="text-lg font-bold text-slate-900">採血・確認すること（{drug.name}）</h2>
          <p className="text-sm text-slate-700">実施・説明したものにチェックすると記録文に入ります。採血の指示は医師に確認してください。</p>
          <div className="space-y-2">
            {drug.labs.map((l) => {
              const on = labsChecked.includes(l.name);
              return (
                <label key={l.name} className={`flex gap-3 rounded-xl border p-3 ${on ? "border-teal-600 bg-teal-50" : "border-slate-200 bg-white"}`}>
                  <input
                    type="checkbox"
                    checked={on}
                    onChange={() => setLabsChecked(on ? labsChecked.filter((x) => x !== l.name) : [...labsChecked, l.name])}
                    className="mt-1 h-5 w-5"
                  />
                  <span className="space-y-0.5 text-sm">
                    <span className="block font-bold text-slate-900">{l.name}</span>
                    <span className="block">
                      <b>何を調べる：</b>
                      {l.what}
                    </span>
                    <span className="block">
                      <b>なぜ：</b>
                      {l.why}
                    </span>
                    <span className="block text-slate-600">
                      <b>いつ：</b>
                      {l.timing}
                    </span>
                    <Confirm basis={l.basis} />
                  </span>
                </label>
              );
            })}
          </div>
          <NavButtons
            onBack={() => {
              setCardIdx(cards.length - 1);
              goStep("items");
            }}
            onNext={() => goStep("summary")}
            nextLabel="まとめへ"
          />
        </section>
      )}

      {/* 6. まとめ */}
      {step === "summary" && disease && (
        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 md:p-6" data-testid="summary">
          <h2 className="text-lg font-bold text-slate-900">まとめ</h2>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <h3 className="font-bold text-slate-800">点数</h3>
              <table className="w-full text-sm">
                <tbody>
                  {summary.lines.map((l) => (
                    <tr key={l.label} className="border-b">
                      <th className="w-40 py-1.5 pr-2 text-left align-top font-medium text-slate-600">{l.label}</th>
                      <td className={`py-1.5 ${l.value.includes("未") ? "font-bold text-amber-800" : "font-bold text-slate-900"}`}>{l.value}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <h3 className="pt-2 font-bold text-slate-800">未評価の項目（{summary.missing.length}）</h3>
              {summary.missing.length === 0 ? (
                <p className="text-sm text-emerald-800">なし（すべて入力済み）</p>
              ) : (
                <ul className="ml-5 list-disc text-sm text-amber-900" data-testid="missing-list">
                  {summary.missing.map((m) => (
                    <li key={m}>{m}</li>
                  ))}
                </ul>
              )}
              {summary.missing.length > 0 && (
                <button type="button" onClick={() => { setCardIdx(0); goStep("items"); }} className="text-sm text-teal-800 underline">
                  採点に戻って入力する
                </button>
              )}
            </div>
            <div className="space-y-2">
              <h3 className="font-bold text-slate-800">投与開始の目安（医師が判断）</h3>
              {START_CRITERIA.filter((c) => c.disease === disease && (c.drugs === "all" || (cond.drug && c.drugs.includes(cond.drug)))).map((c, i) => (
                <div key={i} className="space-y-1 rounded-lg bg-slate-50 p-3 text-sm">
                  <p>{c.text}</p>
                  <Confirm basis={c.basis} />
                </div>
              ))}
              {RECEIPT_NOTES.filter((r) => r.disease === disease && cond.drug && r.drugs.includes(cond.drug)).map((r, i) => (
                <div key={i} className="space-y-1 rounded-lg bg-slate-50 p-3 text-sm">
                  <p className="font-bold">レセプト摘要欄に書くこと（投与開始時）</p>
                  <ul className="ml-5 list-disc">
                    {r.items.map((t) => (
                      <li key={t}>{t}</li>
                    ))}
                  </ul>
                  <Confirm basis={r.basis} />
                </div>
              ))}
            </div>
          </div>
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-bold text-slate-800">カルテ用の記録文</h3>
              {recordEdited && (
                <button type="button" onClick={() => setRecordEdited(false)} className="text-xs text-slate-600 underline">
                  手で直した分を消して作り直す
                </button>
              )}
            </div>
            <textarea
              data-testid="record"
              value={recordText}
              onChange={(e) => {
                setRecord(e.target.value);
                setRecordEdited(true);
              }}
              rows={Math.min(24, recordText.split("\n").length + 1)}
              className="w-full rounded-lg border border-slate-300 p-3 font-mono text-sm leading-relaxed"
              aria-label="カルテ用の記録文"
            />
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                data-testid="copy"
                onClick={async () => {
                  const ok = await copyText(recordText);
                  setCopyState(ok ? "ok" : "ng");
                  setTimeout(() => setCopyState("idle"), 4000);
                }}
                className="rounded-xl bg-teal-700 px-6 py-3 text-base font-bold text-white hover:bg-teal-800"
              >
                📋 カルテ用にコピー
              </button>
              {copyState === "ok" && <span className="text-sm font-bold text-emerald-800" role="status">コピーしました。電子カルテに貼り付けてください。</span>}
              {copyState === "ng" && <span className="text-sm font-bold text-rose-800" role="status">コピーできませんでした。記録文を選んで Ctrl+C でコピーしてください。</span>}
            </div>
          </div>
          <NavButtons onBack={() => goStep("labs")} />
          <div className="flex flex-wrap gap-2">
            <ConfirmButton
              label="次の患者さんを採点する（入力を消す）"
              question="入力した内容を消して、次の患者さんの採点をはじめますか？"
              onConfirm={resetAll}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm text-slate-700"
            />
          </div>
        </section>
      )}

      {photo && <PhotoPanel topic={photo.topic} title={photo.title} max={photo.max} onClose={() => setPhoto(null)} />}

      <details className="text-xs text-slate-500">
        <summary className="cursor-pointer">採点法の出典</summary>
        <ul className="ml-5 mt-1 list-disc space-y-1">
          {SCORING_SOURCES.map((s) => (
            <li key={s.text}>
              {s.text} <Confirm basis={s} />
            </li>
          ))}
        </ul>
      </details>
    </div>
  );
}
