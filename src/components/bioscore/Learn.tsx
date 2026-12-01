"use client";

// バイオスコア：④ 基礎から学ぶ（用語・面積とBSA・点数の見本・EASIの計算）
import { useState } from "react";
import { TERMS } from "@/data/bioscore/terms";
import { AREA_BANDS, REGION_IDS, REGION_LABEL, areaScoreFromPct, type RegionId } from "@/lib/bioscore/engine";
import { BodyMap, REGION_COLOR, RegionLegend } from "@/components/bioscore/BodyMap";
import { ReferenceStrip, CalcTable } from "@/components/bioscore/ScoreSheet";
import { NumberField, Section, TermDetail } from "@/components/bioscore/ui";
import type { ImageTopic } from "@/data/bioscore/photos";

type Tab = "terms" | "area" | "levels" | "calc";
const TABS: { id: Tab; label: string }[] = [
  { id: "terms", label: "用語（ふりがな付き）" },
  { id: "area", label: "面積とBSA" },
  { id: "levels", label: "点数の見本（0〜3）" },
  { id: "calc", label: "EASIの計算" },
];

function Terms() {
  const [open, setOpen] = useState<string>("erythema");
  const groups = ["所見", "指標", "面積"] as const;
  return (
    <div className="grid gap-4 md:grid-cols-[220px_minmax(0,1fr)]">
      <nav className="space-y-3" aria-label="用語の一覧">
        {groups.map((g) => (
          <div key={g}>
            <p className="mb-1 text-xs font-bold text-slate-500">{g === "所見" ? "皮膚の所見" : g === "指標" ? "スコア・指標" : "面積"}</p>
            <ul className="space-y-1">
              {TERMS.filter((t) => t.group === g).map((t) => (
                <li key={t.id}>
                  <button type="button" onClick={() => setOpen(t.id)} data-testid={`term-${t.id}`} className={`w-full rounded-lg px-2 py-1.5 text-left text-sm ${open === t.id ? "bg-teal-700 text-white" : "bg-white hover:bg-teal-50"}`}>
                    <ruby>
                      {t.word}
                      <rt className="text-[10px]">{t.kana}</rt>
                    </ruby>
                    <span className="ml-1 text-xs opacity-80">{t.plain}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>
      {TERMS.filter((t) => t.id === open).map((t) => (
        <article key={t.id} className="space-y-3 rounded-xl border border-slate-200 bg-white p-4" data-testid="term-detail">
          <h3 className="text-2xl font-bold">
            <ruby>
              {t.word}
              <rt className="text-xs font-normal text-slate-500">{t.kana}</rt>
            </ruby>
            <span className="ml-3 text-base font-normal text-slate-700">＝ {t.plain}</span>
          </h3>
          <TermDetail t={t} />
          {t.levels && (
            <div>
              <p className="mb-1 text-sm font-bold">点数ごとの違い</p>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {t.levels.map((l) => (
                  <div key={l.score} className="rounded-lg bg-slate-50 p-2 text-sm">
                    <b className="text-lg">{l.score}</b>
                    <p className="text-xs">{l.text}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
          {["erythema", "papule", "excoriation", "lichen", "induration", "scale", "nodule"].includes(t.id) && (
            <ReferenceStrip topic={t.id as ImageTopic} max={["induration", "scale"].includes(t.id) ? 4 : 3} title={t.word} />
          )}
        </article>
      ))}
    </div>
  );
}

const EXAMPLES = [10, 30, 40, 50, 80];

function Area() {
  const [region, setRegion] = useState<RegionId>("upper");
  const [pct, setPct] = useState<number | null>(40);
  const [palms, setPalms] = useState<number | null>(12);
  return (
    <div className="space-y-4" data-testid="learn-area">
      <Section title="4つの部位（前面・背面）" sub="EASI・PASIは体を4つに分けて採点します。押すとその部位が目立ちます。">
        <div className="grid gap-4 md:grid-cols-[auto_minmax(0,1fr)]">
          <BodyMap highlight={region} size={120} />
          <div className="space-y-3">
            <div className="flex flex-wrap gap-1.5">
              {REGION_IDS.map((r) => (
                <button key={r} type="button" aria-pressed={region === r} onClick={() => setRegion(r)} className={`rounded-lg border-2 px-3 py-1.5 text-sm font-bold ${region === r ? "border-teal-700" : "border-slate-200"}`} style={{ background: region === r ? REGION_COLOR[r].fill : undefined }}>
                  {REGION_LABEL[r]}
                </button>
              ))}
            </div>
            <RegionLegend age={20} />
          </div>
        </div>
      </Section>
      <Section title="EASIの「面積」と BSA はちがう" tone="sky">
        <div className="grid gap-3 md:grid-cols-2">
          <div className="rounded-lg bg-white p-3">
            <p className="font-bold">EASI・PASIの面積スコア</p>
            <p className="text-sm">
              <b>その部位を100%</b>として、病変が何%あるか。たとえば「上肢の40%」なら上肢の面積スコアは3。
            </p>
          </div>
          <div className="rounded-lg bg-white p-3">
            <p className="font-bold">BSA（体表面積）</p>
            <p className="text-sm">
              <b>全身を100%</b>として、病変が何%あるか。上肢の40%に湿疹があっても、上肢は全身の約2割なので BSA では約8%。
            </p>
          </div>
        </div>
      </Section>
      <Section title="病変の割合の例（部位を100%として）">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          {EXAMPLES.map((p) => (
            <div key={p} className="flex flex-col items-center rounded-lg bg-slate-50 p-2">
              <BodyMap highlight={region} lesion={{ [region]: p }} size={44} />
              <p className="text-sm font-bold">
                {REGION_LABEL[region]}の{p}%
              </p>
              <p className="text-xs">面積スコア {areaScoreFromPct(p)}</p>
            </div>
          ))}
        </div>
        <p className="text-xs text-slate-500">斜線が病変の目安です（模式図）。実際には散らばった病変を寄せ集めて考えます。</p>
      </Section>
      <Section title="％を入れると面積スコアに変わる">
        <div className="flex flex-wrap items-center gap-3">
          <NumberField label="病変の割合" unit="%" min={0} max={100} value={pct} onChange={setPct} testId="learn-pct" />
          <span className="text-lg">
            → 面積スコア <b data-testid="learn-area-score">{pct === null ? "—" : areaScoreFromPct(pct)}</b>
          </span>
        </div>
        <table className="w-full max-w-md text-sm">
          <tbody>
            {AREA_BANDS.map((b) => (
              <tr key={b.score} className={`border-t ${pct !== null && areaScoreFromPct(pct) === b.score ? "bg-teal-50 font-bold" : ""}`}>
                <td className="py-1">{b.label}</td>
                <td>→ {b.score}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Section>
      <Section title="手掌法（しゅしょうほう）：BSAの目安" sub="患者さん本人の手のひら（指を含む）1枚＝全身の約1%。">
        <div className="flex flex-wrap items-center gap-4">
          <svg viewBox="0 0 60 80" width="60" height="80" aria-label="手のひら（指を含む）">
            <path d="M15 75 q-8 -20 -6 -38 l2 -18 q1 -5 5 -4 l1 20 l2 -30 q1 -5 5 -4 l1 30 l2 -32 q1 -5 5 -4 l1 32 l2 -28 q1 -5 5 -4 l0 34 l6 -10 q4 -5 7 0 l-8 22 q-4 12 -10 24 Z" fill="#f2c9a8" stroke="#b07a55" />
          </svg>
          <NumberField label="手のひら何枚分？" unit="枚" min={0} max={100} value={palms} onChange={setPalms} testId="palms" />
          <span className="text-lg">→ BSA 約 <b>{palms ?? "—"}</b>%</span>
        </div>
        <p className="text-xs text-slate-600">看護師の手ではなく、患者さんの手で考えます（子どもは子どもの手）。</p>
      </Section>
      <Section title="年齢による部位係数（EASI）">
        <table className="w-full max-w-lg text-sm">
          <thead>
            <tr className="text-left text-xs text-slate-600">
              <th>部位</th>
              <th>8歳以上</th>
              <th>7歳以下</th>
            </tr>
          </thead>
          <tbody>
            {[
              ["頭頸部", "0.1", "0.2"],
              ["上肢", "0.2", "0.2"],
              ["体幹", "0.3", "0.3"],
              ["下肢", "0.4", "0.3"],
            ].map(([a, b, c]) => (
              <tr key={a} className="border-t">
                <td className="py-1 font-bold">{a}</td>
                <td>{b}</td>
                <td className={b !== c ? "font-bold text-teal-800" : ""}>{c}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Section>
    </div>
  );
}

function Levels() {
  const items: { topic: ImageTopic; title: string; max: number }[] = [
    { topic: "erythema", title: "紅斑（赤み）", max: 3 },
    { topic: "papule", title: "浮腫・丘疹（盛り上がり）", max: 3 },
    { topic: "excoriation", title: "掻破痕（かき傷）", max: 3 },
    { topic: "lichen", title: "苔癬化（厚み）", max: 3 },
  ];
  return (
    <div className="space-y-3">
      <p className="rounded-lg bg-sky-50 p-3 text-sm">
        EASIの症状は 0〜3 で、迷ったときは <b>1.5・2.5</b> の中間点を使えます（0.5は使いません。少しでもあれば1以上）。PASIは 0〜4 の整数です。図は模式図で、実際の写真ではありません。
      </p>
      {items.map((x) => (
        <Section key={x.topic} title={x.title}>
          <ReferenceStrip topic={x.topic} max={x.max} title={x.title} />
        </Section>
      ))}
    </div>
  );
}

const DEMO = {
  "easi.head.erythema": 1, "easi.head.papule": 1, "easi.head.excoriation": 1, "easi.head.lichen": 1, "easi.head.area": 3,
  "easi.trunk.erythema": 1.5, "easi.trunk.papule": 1.5, "easi.trunk.excoriation": 2, "easi.trunk.lichen": 1.5, "easi.trunk.area": 3,
  "easi.upper.erythema": 1.5, "easi.upper.papule": 1.5, "easi.upper.excoriation": 2, "easi.upper.lichen": 1.5, "easi.upper.area": 3,
  "easi.lower.erythema": 1.5, "easi.lower.papule": 1.5, "easi.lower.excoriation": 2, "easi.lower.lichen": 1.5, "easi.lower.area": 3,
};

function Calc() {
  return (
    <div className="space-y-3">
      <Section title="EASIの計算の例（8歳以上）" sub="部位スコア ＝（紅斑＋浮腫・丘疹＋掻破痕＋苔癬化）× 面積スコア × 部位係数。4部位の合計がEASI（0〜72）。">
        <CalcTable prefix="easi" marks={DEMO} age={30} />
        <ul className="ml-5 list-disc text-sm text-slate-700">
          <li>どこか1項目でも「未評価」や「医師確認」があると、合計は出しません（0点として足さない）。</li>
          <li>面積が0の部位は、症状の点数に関係なく0点です。</li>
          <li>7歳以下は頭頸部×0.2・下肢×0.3 になります。</li>
        </ul>
      </Section>
    </div>
  );
}

export function Learn({ tab, setTab }: { tab: Tab; setTab: (t: Tab) => void }) {
  return (
    <div className="space-y-4" data-testid="learn">
      <div className="flex flex-wrap gap-1.5" role="tablist">
        {TABS.map((t) => (
          <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)} data-testid={`learn-tab-${t.id}`} className={`rounded-lg border-2 px-3 py-2 text-sm font-bold ${tab === t.id ? "border-teal-700 bg-teal-700 text-white" : "border-slate-200 bg-white"}`}>
            {t.label}
          </button>
        ))}
      </div>
      {tab === "terms" && <Terms />}
      {tab === "area" && <Area />}
      {tab === "levels" && <Levels />}
      {tab === "calc" && <Calc />}
    </div>
  );
}
export type LearnTab = Tab;
