"use client";

// バイオスコア：BSA（全身を100％とした病変の割合）を見積もる道具。クリックしなくても常に表示する。
// ① 体の図（前・後ろ）：部位を押すと「なし → 少し（1/4）→ 半分 → ほぼ全部」と切り替わり、9の法則で概算する。
// ② 手のひら法：散らばった小さな病変は、患者さん本人の手のひら（指を含む）何枚分かで足す。
// ③ 入力例：よくある分布を押すと、図に同じ状態を入れて見せる（練習用の目安）。
// 値は看護師が「この値をBSAに入れる」を押したときだけ BSA 欄に入る。
//
// 根拠：
// - 9の法則（成人）：頭頸部9％、片腕9％、体幹前面18％、体幹後面18％、片脚18％、陰部1％（Wallace AB. Lancet 1951;1:501-4）。熱傷の面積推定で使われる成人の比率。
//   子どもは頭が大きく脚が短いため比率が違う（10歳ごろまで）。子どもは手のひら法を中心にする。
// - 手のひら法：本人の手のひら（指を含む）≒全身の約1％の概算。実測では成人0.8〜0.9％前後の報告が多い
//   （Agarwal P, Sahu S. Indian J Plast Surg 2010;43:49-53 ほか）。
import { useState } from "react";
import { NumberField, btn } from "@/components/bioscore/ui";
import { fmt } from "@/lib/bioscore/engine";

type PartId = "fHead" | "fArmR" | "fArmL" | "fTrunk" | "genital" | "fLegR" | "fLegL" | "bHead" | "bArmL" | "bArmR" | "bTrunk" | "bLegL" | "bLegR";
type Part = { id: PartId; side: "前" | "後ろ"; name: string; pct: number; d: string; lx: number; ly: number };

// 1体分（幅120・高さ300）の形。9の法則の各部位を前・後ろに分ける（頭・腕・脚は前後で半分ずつ）
const PARTS: Part[] = [
  { id: "fHead", side: "前", name: "頭・顔・首（前）", pct: 4.5, d: "M60 8 a22 24 0 1 1 -0.1 0 Z M52 52 h16 v12 h-16 Z", lx: 60, ly: 34 },
  { id: "fArmR", side: "前", name: "右腕・手（前）", pct: 4.5, d: "M33 66 q-10 2 -12 12 l-10 74 q-2 10 2 22 l4 18 h9 l-1 -22 l10 -64 Z", lx: 21, ly: 150 },
  { id: "fArmL", side: "前", name: "左腕・手（前）", pct: 4.5, d: "M87 66 q10 2 12 12 l10 74 q2 10 -2 22 l-4 18 h-9 l1 -22 l-10 -64 Z", lx: 99, ly: 150 },
  { id: "fTrunk", side: "前", name: "胸・おなか", pct: 18, d: "M34 64 h52 q6 0 7 8 l3 62 q1 10 -6 14 l0 12 h-60 v-12 q-7 -4 -6 -14 l3 -62 q1 -8 7 -8 Z", lx: 60, ly: 112 },
  { id: "genital", side: "前", name: "陰部", pct: 1, d: "M52 160 h16 v8 h-16 Z", lx: 60, ly: 166 },
  { id: "fLegR", side: "前", name: "右脚・足（前）", pct: 9, d: "M30 168 h22 l-1 78 l-2 40 h-14 l-4 -40 Z", lx: 42, ly: 226 },
  { id: "fLegL", side: "前", name: "左脚・足（前）", pct: 9, d: "M68 168 h22 l-5 78 l-4 40 h-14 l-1 -40 Z", lx: 78, ly: 226 },
  { id: "bHead", side: "後ろ", name: "頭・首（後ろ）", pct: 4.5, d: "M60 8 a22 24 0 1 1 -0.1 0 Z M52 52 h16 v12 h-16 Z", lx: 60, ly: 34 },
  { id: "bArmL", side: "後ろ", name: "左腕・手（後ろ）", pct: 4.5, d: "M33 66 q-10 2 -12 12 l-10 74 q-2 10 2 22 l4 18 h9 l-1 -22 l10 -64 Z", lx: 21, ly: 150 },
  { id: "bArmR", side: "後ろ", name: "右腕・手（後ろ）", pct: 4.5, d: "M87 66 q10 2 12 12 l10 74 q2 10 -2 22 l-4 18 h-9 l1 -22 l-10 -64 Z", lx: 99, ly: 150 },
  { id: "bTrunk", side: "後ろ", name: "背中・腰・お尻", pct: 18, d: "M34 64 h52 q6 0 7 8 l3 62 q1 10 -6 14 l0 20 h-60 v-20 q-7 -4 -6 -14 l3 -62 q1 -8 7 -8 Z", lx: 60, ly: 112 },
  { id: "bLegL", side: "後ろ", name: "左脚・足（後ろ）", pct: 9, d: "M30 168 h22 l-1 78 l-2 40 h-14 l-4 -40 Z", lx: 42, ly: 226 },
  { id: "bLegR", side: "後ろ", name: "右脚・足（後ろ）", pct: 9, d: "M68 168 h22 l-5 78 l-4 40 h-14 l-1 -40 Z", lx: 78, ly: 226 },
];

/** 部位の中で病変が占める割合（押すたびに切り替わる） */
const STEPS = [0, 0.25, 0.5, 1] as const;
const STEP_LABEL: Record<number, string> = { 0: "なし", 0.25: "少し（1/4）", 0.5: "半分", 1: "ほぼ全部" };
const STEP_FILL: Record<number, string> = { 0: "#f1f5f9", 0.25: "#fecaca", 0.5: "#f87171", 1: "#b91c1c" };

type Fill = Partial<Record<PartId, number>>;

/** よくある分布の例（押すと図に同じ状態を入れて見せる） */
const EXAMPLES: { label: string; fill: Fill; palms?: number; note: string }[] = [
  { label: "両ひじの内側から前腕に湿疹", fill: { fArmR: 0.25, fArmL: 0.25 }, note: "腕の前側の1/4ずつ → 4.5×1/4×2 ≒ 約2％" },
  { label: "背中・腰がほぼ一面", fill: { bTrunk: 1 }, note: "背中・腰・お尻 18％ → 約18％" },
  { label: "両すねの前側が半分くらい", fill: { fLegR: 0.5, fLegL: 0.5 }, note: "脚の前側9％の半分×2 → 約9％" },
  { label: "顔（ほほ・口のまわり）だけ", fill: {}, palms: 1.5, note: "狭いので手のひら法：1.5枚分 → 約1.5％" },
  { label: "小さな湿疹が全身に点々（手のひら3枚分）", fill: {}, palms: 3, note: "寄せ集めて手のひら3枚分 → 約3％" },
  { label: "上半身の前と後ろが半分ずつ＋両腕全部", fill: { fTrunk: 0.5, bTrunk: 0.5, fArmR: 1, fArmL: 1, bArmL: 1, bArmR: 1 }, note: "9＋9＋18 → 約36％" },
];

function HandFigure() {
  return (
    <svg viewBox="0 0 120 150" className="h-32 w-24 shrink-0" role="img" aria-label="患者さん本人の手のひら（指を含む）＝全身の約1％">
      <g stroke="#b45309" strokeWidth="1.5">
        <rect x="30" y="70" width="60" height="62" rx="14" fill="#fca5a5" />
        <rect x="31" y="18" width="12" height="58" rx="6" fill="#fca5a5" />
        <rect x="46" y="8" width="12" height="66" rx="6" fill="#fca5a5" />
        <rect x="61" y="10" width="12" height="64" rx="6" fill="#fca5a5" />
        <rect x="76" y="22" width="11" height="54" rx="5.5" fill="#fca5a5" />
        <rect x="6" y="74" width="12" height="40" rx="6" transform="rotate(-35 12 94)" fill="#fca5a5" />
        <rect x="38" y="132" width="44" height="16" rx="4" fill="#fcd9c4" />
      </g>
      <line x1="34" y1="132" x2="86" y2="132" stroke="#7c2d12" strokeWidth="1.5" strokeDasharray="3 2" />
      <text x="60" y="145" fontSize="8" textAnchor="middle" fill="#7c2d12">手首のしわ</text>
      <text x="60" y="104" fontSize="11" textAnchor="middle" fill="#7f1d1d" fontWeight="bold">約1％</text>
    </svg>
  );
}

function Figure({ side, fill, onTap, disabled }: { side: "前" | "後ろ"; fill: Fill; onTap: (id: PartId) => void; disabled?: boolean }) {
  return (
    <figure className="flex flex-col items-center">
      <svg viewBox="0 0 120 300" className="h-72 w-28" role="group" aria-label={`体の図（${side}）`}>
        {PARTS.filter((p) => p.side === side).map((p) => {
          const f = fill[p.id] ?? 0;
          return (
            <path
              key={p.id}
              d={p.d}
              fill={STEP_FILL[f]}
              stroke={f ? "#7f1d1d" : "#94a3b8"}
              strokeWidth="1.5"
              className={disabled ? "" : "cursor-pointer hover:opacity-80"}
              onClick={() => !disabled && onTap(p.id)}
              data-testid={`bsa-part-${p.id}`}
              data-fill={f}
              role="button"
              aria-label={`${p.name}（${p.pct}％）：${STEP_LABEL[f]}`}
            >
              <title>{`${p.name}（全身の${p.pct}％）：${STEP_LABEL[f]}`}</title>
            </path>
          );
        })}
        {/* ％の文字は形の上に重ねる（ほかの部位に隠れないように） */}
        {PARTS.filter((p) => p.side === side).map((p) => (
          <text key={p.id} x={p.lx} y={p.ly} fontSize={p.pct === 4.5 && p.id.includes("Arm") ? 6.5 : 8} textAnchor="middle" fill={(fill[p.id] ?? 0) >= 0.5 ? "#ffffff" : "#334155"} pointerEvents="none">
            {p.pct}%
          </text>
        ))}
      </svg>
      <figcaption className="text-xs font-bold text-slate-700">{side === "前" ? "前（おなか側）" : "後ろ（背中側）"}</figcaption>
    </figure>
  );
}

export function BsaCounter({ onUse, disabled, age }: { onUse: (pct: number) => void; disabled?: boolean; age?: number | null }) {
  const [fill, setFill] = useState<Fill>({});
  const [hands, setHands] = useState<number | null>(null);
  const [example, setExample] = useState<string | null>(null);
  const tap = (id: PartId) => {
    setExample(null);
    setFill((f) => ({ ...f, [id]: STEPS[(STEPS.indexOf((f[id] ?? 0) as (typeof STEPS)[number]) + 1) % STEPS.length] }));
  };
  const bodyPct = PARTS.reduce((a, p) => a + p.pct * (fill[p.id] ?? 0), 0);
  const total = Math.min(100, Math.round((bodyPct + (hands ?? 0)) * 2) / 2);
  const used = PARTS.filter((p) => (fill[p.id] ?? 0) > 0);
  const child = age !== null && age !== undefined && age < 10;
  const touched = used.length > 0 || hands !== null;
  return (
    <div className="space-y-3 rounded-xl border border-sky-200 bg-sky-50 p-3" data-testid="bsa-counter">
      <p className="text-sm font-bold text-sky-950">✋ 病変の広がりを数える（体の図と手のひら法で概算）</p>
      <ol className="ml-5 list-decimal text-sm text-slate-800">
        <li>体の図で、病変がある部位を押します。押すたびに「少し（1/4）→ 半分 → ほぼ全部 → なし」と変わります。</li>
        <li>図で表しにくい小さな病変は、患者さん本人の手のひら何枚分かを下に入れて足します。</li>
        <li>合計を確かめて［この値をBSAに入れる］を押します（押すまでBSAは変わりません）。</li>
      </ol>
      {child && (
        <p className="rounded bg-amber-100 p-2 text-xs text-amber-900" data-testid="bsa-child-note">
          10歳ごろまでの子どもは頭が大きく脚が短いため、図の％（大人の比率）とずれます。子どもは手のひら法を中心に数えてください。
        </p>
      )}
      <div className="grid gap-3 lg:grid-cols-[auto_minmax(0,1fr)]">
        <div className="flex items-start gap-2 rounded-lg bg-white p-2">
          <Figure side="前" fill={fill} onTap={tap} disabled={disabled} />
          <Figure side="後ろ" fill={fill} onTap={tap} disabled={disabled} />
          <ul className="space-y-1 self-center text-[11px] text-slate-700">
            {STEPS.map((s) => (
              <li key={s} className="flex items-center gap-1">
                <span className="inline-block h-3 w-4 rounded-sm ring-1 ring-slate-300" style={{ background: STEP_FILL[s] }} />
                {STEP_LABEL[s]}
              </li>
            ))}
          </ul>
        </div>
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-3 rounded-lg bg-white p-2">
            <HandFigure />
            <div className="space-y-1 text-sm">
              <p>
                <b>患者さん本人の手のひら（指を含む）1枚分＝全身の約1％</b>。手首のしわから指先まで、指はそろえた状態。看護師の手では数えません。半分なら0.5枚。
              </p>
              <NumberField label="小さな病変：手のひら" unit="枚分" min={0} max={100} step={0.5} value={hands} onChange={(n) => { setExample(null); setHands(n); }} testId="bsa-hands" width="w-24" />
            </div>
          </div>
          <div className="rounded-lg bg-white p-2 text-sm" data-testid="bsa-estimate">
            <p>
              体の図 <b>{fmt(bodyPct)}</b>％ ＋ 手のひら <b>{fmt(hands ?? 0)}</b>％ ＝ <b className="text-xl text-sky-900" data-testid="bsa-estimate-total">約 {touched ? fmt(total) : "—"} ％</b>
            </p>
            {used.length > 0 && (
              <p className="text-xs text-slate-600" data-testid="bsa-estimate-detail">
                内訳：{used.map((p) => `${p.name} ${p.pct}%×${STEP_LABEL[fill[p.id]!].replace(/（.*/, "")}`).join("、")}
              </p>
            )}
            <div className="mt-2 flex flex-wrap gap-2">
              <button type="button" className={btn.primary} disabled={!touched || disabled} onClick={() => onUse(total)} data-testid="bsa-use">
                この値をBSAに入れる
              </button>
              <button
                type="button"
                className={btn.secondary}
                onClick={() => {
                  setFill({});
                  setHands(null);
                  setExample(null);
                }}
                data-testid="bsa-reset"
              >
                図と手のひらを空にする
              </button>
            </div>
          </div>
        </div>
      </div>
      <div className="space-y-1">
        <p className="text-sm font-bold text-sky-950">入力の例（押すと図に同じ状態を入れて見せます。BSAには入りません）</p>
        <div className="grid gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
          {EXAMPLES.map((e, i) => (
            <button
              key={e.label}
              type="button"
              data-testid={`bsa-example-${i}`}
              aria-pressed={example === e.label}
              onClick={() => {
                setFill(e.fill);
                setHands(e.palms ?? null);
                setExample(e.label);
              }}
              className={`rounded-lg border px-2 py-1.5 text-left text-xs ${example === e.label ? "border-sky-700 bg-sky-100" : "border-slate-300 bg-white hover:border-sky-500"}`}
            >
              <b className="block text-sm">{e.label}</b>
              {e.note}
            </button>
          ))}
        </div>
      </div>
      <p className="text-[11px] leading-relaxed text-slate-500">
        根拠：体の図の％は「9の法則」（成人。頭頸部9％・片腕9％・体幹前18％・体幹後18％・片脚18％・陰部1％。Wallace AB. Lancet 1951）を前後に分けたもの。手のひら法は本人の手のひら（指を含む）≒約1％の概算で、実測では成人0.8〜0.9％前後という報告が多く、やや多めに出ます（Agarwal P, Sahu S. Indian J Plast Surg 2010;43:49-53 ほか）。どちらも目安です。入れた値はBSAの欄でいつでも直せます。
      </p>
    </div>
  );
}

