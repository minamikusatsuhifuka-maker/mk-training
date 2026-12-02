"use client";

// バイオスコア：点数の位置が分かる横棒（目盛り付き）
// - 今回の値を大きく示す。前回の値が登録されていれば、評価日とともに同じ横棒に出す。
// - 未評価が残るときは位置を出さず、残っている項目と移動ボタンを出す。
// - 「適正」「合格」などの判定は出さない。区切りは根拠資料の目安として名前だけ示す。
import { fmt } from "@/lib/bioscore/engine";

export type Band = { upTo: number; label: string; range: string; color: string };
export type BarPoint = { value: number; label: string; date?: string };

/** EASI の重症度の区切り（Leshem YA ほか Br J Dermatol 2015;172:1353-7）。
 *  論文の区切り：0＝消失、0.1〜1.0＝ほぼ消失、1.1〜7.0＝軽症、7.1〜21.0＝中等症、21.1〜50.0＝重症、50.1〜72＝最重症。
 *  EASI は 1.05 のような値もとるため、「上の区切りの値を超えたら次の段階」として判定漏れを作らない。 */
export const EASI_BANDS: Band[] = [
  { upTo: 0, label: "消失", range: "0", color: "#e2e8f0" },
  { upTo: 1, label: "ほぼ消失", range: "0超〜1.0", color: "#d1fae5" },
  { upTo: 7, label: "軽症", range: "1.0超〜7.0", color: "#bbf7d0" },
  { upTo: 21, label: "中等症", range: "7.0超〜21.0", color: "#fde68a" },
  { upTo: 50, label: "重症", range: "21.0超〜50.0", color: "#fdba74" },
  { upTo: 72, label: "最重症", range: "50.0超〜72", color: "#fca5a5" },
];
export const EASI_BAND_SOURCE =
  "区切りの目安：Leshem YA, Hajar T, Hanifin JM, Simpson EL. Br J Dermatol 2015;172(5):1353-7（Hanifin JM ほか「The Eczema Area and Severity Index—A Practical Guide」Dermatitis 2022;33:187-92 でも同じ区切りを紹介）。研究で使う重症度の目安で、薬剤の投与基準ではありません。";

export function bandOf(bands: Band[], v: number): Band {
  if (v <= 0) return bands[0];
  return bands.find((b, i) => i > 0 && v <= b.upTo) ?? bands[bands.length - 1];
}

export type MissingItem = { key: string; label: string };

export function ScoreBar({
  title,
  unit = "",
  max,
  ticks,
  value,
  bands,
  bandSource,
  prev = [],
  missing = [],
  onJump,
  tickLabels,
  testId,
}: {
  title: string;
  unit?: string;
  max: number;
  ticks: number[];
  value: number | null;
  bands?: Band[];
  bandSource?: string;
  prev?: BarPoint[];
  missing?: MissingItem[];
  onJump?: (key: string) => void;
  tickLabels?: Record<number, string>;
  testId: string;
}) {
  const pos = (v: number) => `${Math.max(0, Math.min(100, (v / max) * 100))}%`;
  const band = value !== null && bands ? bandOf(bands, value) : null;
  // 区切りの帯（0 の帯は幅を持たないので、0 の位置に細い線として出す）
  const segs = bands
    ? bands.slice(1).map((b, i) => ({ ...b, from: bands[i].upTo, to: b.upTo }))
    : [];
  return (
    <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-3" data-testid={testId} data-value={value ?? ""}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-sm font-bold text-slate-900">{title}</p>
        {value !== null ? (
          <p className="text-sm">
            今回 <b className="text-2xl text-teal-800" data-testid={`${testId}-value`}>{fmt(value)}</b>
            {unit}
            {band && (
              <span className="ml-2 text-xs text-slate-700" data-testid={`${testId}-band`}>
                区切りの目安では「{band.label}」の範囲（{band.range}）
              </span>
            )}
          </p>
        ) : (
          <p className="text-sm font-bold text-amber-900" data-testid={`${testId}-value`}>
            未確定（位置は表示しません）
          </p>
        )}
      </div>
      <div className="relative mx-2 pb-10 pt-9">
        <div className="relative h-5 overflow-hidden rounded-full bg-slate-100 ring-1 ring-slate-300">
          {segs.map((s) => (
            <div key={s.label} className="absolute inset-y-0" style={{ left: pos(s.from), width: `calc(${pos(s.to)} - ${pos(s.from)})`, background: s.color }} title={`${s.label}（${s.range}）`} />
          ))}
        </div>
        {/* 区切りの名前（帯の上） */}
        {segs.map((s) => (
          <span key={s.label} className="absolute top-3 -translate-x-1/2 whitespace-nowrap text-[10px] text-slate-600" style={{ left: `calc((${pos(s.from)} + ${pos(s.to)}) / 2)` }}>
            {(s.to - s.from) / max > 0.06 ? s.label : ""}
          </span>
        ))}
        {/* 目盛り */}
        {ticks.map((t, i) => (
          <span
            key={t}
            className={`absolute top-[3.6rem] whitespace-nowrap text-[10px] text-slate-500 ${i === 0 ? "" : i === ticks.length - 1 ? "-translate-x-full text-right" : "-translate-x-1/2 text-center"}`}
            style={{ left: pos(t) }}
          >
            <span className={`mb-0.5 block h-1.5 w-px bg-slate-400 ${i === 0 ? "" : i === ticks.length - 1 ? "ml-auto" : "mx-auto"}`} />
            {tickLabels?.[t] ?? t}
          </span>
        ))}
        {/* 前回の値 */}
        {prev.map((p, i) => (
          <span key={i} className="absolute top-7 -translate-x-1/2" style={{ left: pos(p.value) }} data-testid={`${testId}-prev`} data-value={p.value}>
            <span className="mx-auto block h-7 w-1 rounded bg-slate-500" />
            <span className="absolute left-1/2 top-[2.4rem] -translate-x-1/2 whitespace-nowrap rounded bg-slate-600 px-1 text-[10px] text-white">
              {p.label} {fmt(p.value)}
              {p.date ? `（${p.date}）` : ""}
            </span>
          </span>
        ))}
        {/* 今回の値 */}
        {value !== null && (
          <span className="absolute top-0 -translate-x-1/2" style={{ left: pos(value) }} data-testid={`${testId}-marker`}>
            <span className="block whitespace-nowrap rounded bg-teal-700 px-1.5 text-xs font-bold text-white">今回 {fmt(value)}</span>
            <span className="mx-auto block h-9 w-1.5 rounded bg-teal-700" />
          </span>
        )}
      </div>
      {value === null && missing.length > 0 && (
        <div className="rounded-lg bg-amber-50 p-2 text-sm" data-testid={`${testId}-missing`}>
          <p className="font-bold text-amber-900">あと {missing.slice(0, 4).map((m) => m.label).join("、")}{missing.length > 4 ? ` ほか${missing.length - 4}項目` : ""}</p>
          {onJump && (
            <div className="mt-1 flex flex-wrap gap-1.5">
              {missing.slice(0, 6).map((m) => (
                <button key={m.key} type="button" className="rounded-md border border-amber-400 bg-white px-2.5 py-1 text-xs font-bold text-amber-900" onClick={() => onJump(m.key)}>
                  {m.label} へ
                </button>
              ))}
            </div>
          )}
        </div>
      )}
      {bands && (
        <ul className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-slate-700" data-testid={`${testId}-legend`}>
          {bands.map((b) => (
            <li key={b.label} className="inline-flex items-center gap-1">
              <span className="inline-block h-2.5 w-4 rounded-sm ring-1 ring-slate-300" style={{ background: b.color }} />
              {b.label}：{b.range}
            </li>
          ))}
        </ul>
      )}
      {bands && bandSource && <p className="text-[11px] leading-relaxed text-slate-500">{bandSource}</p>}
    </div>
  );
}
