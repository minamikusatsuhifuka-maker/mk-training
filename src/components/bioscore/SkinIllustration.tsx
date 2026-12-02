// バイオスコア：参考写真の代わりに使う模式図（SVG）
// 実際の患者写真は使わない（院内で使える参考写真が登録されるまでの練習用）。
// 所見の強さ（0〜3/4）を引数に、赤み・盛り上がり・掻き傷・厚み・鱗屑・結節を描く。

import type { PhotoTopic } from "@/data/bioscore";

export type SkinFindings = {
  erythema?: number; // 0-4
  papule?: number; // 0-3
  excoriation?: number; // 0-3
  lichen?: number; // 0-3
  scale?: number; // 0-4
  induration?: number; // 0-4（模式図では影の濃さで表すが、写真では判断しにくい）
  nodules?: number; // 個数
  areaPct?: number; // 0-100（画面の何割が病変か）
  plaque?: boolean; // 乾癬のような境界明瞭な局面
  seed?: number;
};

function rng(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

const RED = ["#f3c9b5", "#f0a79a", "#e07a6f", "#c24c48", "#8e2f3f"];

export function SkinIllustration({
  f,
  label,
  className,
}: {
  f: SkinFindings;
  label: string;
  className?: string;
}) {
  const r = rng(f.seed ?? 7);
  const W = 240;
  const H = 160;
  const er = Math.max(0, Math.min(4, f.erythema ?? 0));
  const area = f.areaPct ?? (er > 0 ? 45 : 0);
  // 病変の範囲（左から area% の幅）
  const lesionW = (W * area) / 100;

  const patches: { x: number; y: number; rx: number; ry: number }[] = [];
  if (area > 0) {
    if (f.plaque) {
      const n = Math.max(1, Math.round(area / 25));
      for (let i = 0; i < n; i++) {
        patches.push({
          x: 20 + r() * Math.max(10, lesionW - 40),
          y: 40 + r() * 80,
          rx: 22 + r() * 18,
          ry: 16 + r() * 14,
        });
      }
    } else {
      patches.push({ x: lesionW / 2, y: H / 2, rx: Math.max(14, lesionW / 2), ry: H / 2.4 });
    }
  }

  const papules: { x: number; y: number }[] = [];
  const pN = [0, 10, 26, 50][f.papule ?? 0] ?? 0;
  for (let i = 0; i < pN; i++) papules.push({ x: r() * lesionW, y: 15 + r() * (H - 30) });

  const scratches: { x: number; y: number; a: number; l: number }[] = [];
  const sN = [0, 3, 7, 13][f.excoriation ?? 0] ?? 0;
  for (let i = 0; i < sN; i++)
    scratches.push({ x: 10 + r() * Math.max(20, lesionW - 20), y: 20 + r() * (H - 40), a: -60 + r() * 40, l: 18 + r() * 20 });

  const lichenStep = [0, 22, 14, 8][f.lichen ?? 0] ?? 0;

  const nodules: { x: number; y: number; s: number }[] = [];
  for (let i = 0; i < (f.nodules ?? 0); i++) nodules.push({ x: 12 + r() * (W - 24), y: 12 + r() * (H - 24), s: 4 + r() * 3 });

  const scaleN = [0, 6, 14, 26, 40][f.scale ?? 0] ?? 0;
  const ind = f.induration ?? 0;

  const id = `sk${f.seed ?? 7}${Math.round(area)}${er}`;

  return (
    <figure className={className}>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} className="w-full h-auto rounded-md border bg-[#f6dcc8]">
        <defs>
          <clipPath id={`${id}-clip`}>
            <rect x="0" y="0" width={W} height={H} rx="8" />
          </clipPath>
          <filter id={`${id}-blur`}>
            <feGaussianBlur stdDeviation={f.plaque ? 1.2 : 6} />
          </filter>
          <pattern id={`${id}-hatch`} width={lichenStep || 10} height={lichenStep || 10} patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
            <line x1="0" y1="0" x2="0" y2={lichenStep || 10} stroke="#7a3b2e" strokeWidth={f.lichen && f.lichen >= 2 ? 1.4 : 0.9} opacity="0.55" />
          </pattern>
          <pattern id={`${id}-hatch2`} width={lichenStep || 10} height={lichenStep || 10} patternUnits="userSpaceOnUse" patternTransform="rotate(-35)">
            <line x1="0" y1="0" x2="0" y2={lichenStep || 10} stroke="#7a3b2e" strokeWidth={f.lichen && f.lichen >= 2 ? 1.4 : 0.9} opacity="0.55" />
          </pattern>
        </defs>
        <g clipPath={`url(#${id}-clip)`}>
          <rect x="0" y="0" width={W} height={H} fill="#f6dcc8" />
          {/* 紅斑 */}
          {er > 0 &&
            patches.map((p, i) => (
              <g key={i}>
                {ind > 0 && (
                  <ellipse cx={p.x + 2} cy={p.y + 3} rx={p.rx} ry={p.ry} fill="#000" opacity={0.06 * ind} filter={`url(#${id}-blur)`} />
                )}
                <ellipse cx={p.x} cy={p.y} rx={p.rx} ry={p.ry} fill={RED[er]} opacity={0.85} filter={`url(#${id}-blur)`} />
              </g>
            ))}
          {/* 苔癬化（皮溝の格子） */}
          {lichenStep > 0 &&
            patches.map((p, i) => (
              <g key={`l${i}`}>
                <ellipse cx={p.x} cy={p.y} rx={p.rx * 0.8} ry={p.ry * 0.8} fill={`url(#${id}-hatch)`} />
                <ellipse cx={p.x} cy={p.y} rx={p.rx * 0.8} ry={p.ry * 0.8} fill={`url(#${id}-hatch2)`} />
              </g>
            ))}
          {/* 丘疹 */}
          {papules.map((p, i) => (
            <g key={`p${i}`}>
              <circle cx={p.x + 0.8} cy={p.y + 1} r={2.6} fill="#000" opacity="0.12" />
              <circle cx={p.x} cy={p.y} r={2.4} fill={RED[Math.min(4, er + 1)]} />
              <circle cx={p.x - 0.7} cy={p.y - 0.8} r={0.8} fill="#fff" opacity="0.6" />
            </g>
          ))}
          {/* 掻破痕 */}
          {scratches.map((s, i) => {
            const rad = (s.a * Math.PI) / 180;
            return (
              <g key={`s${i}`}>
                <line x1={s.x} y1={s.y} x2={s.x + Math.cos(rad) * s.l} y2={s.y + Math.sin(rad) * s.l} stroke="#9b2c2c" strokeWidth="1.6" strokeLinecap="round" />
                {(f.excoriation ?? 0) >= 3 && i % 2 === 0 && <circle cx={s.x + Math.cos(rad) * s.l * 0.5} cy={s.y + Math.sin(rad) * s.l * 0.5} r="1.8" fill="#6b1d1d" />}
              </g>
            );
          })}
          {/* 鱗屑 */}
          {scaleN > 0 &&
            patches.map((p, pi) =>
              Array.from({ length: Math.round(scaleN / patches.length) + 2 }).map((_, i) => {
                const a = r() * Math.PI * 2;
                const d = r() * 0.75;
                return (
                  <ellipse
                    key={`c${pi}-${i}`}
                    cx={p.x + Math.cos(a) * p.rx * d}
                    cy={p.y + Math.sin(a) * p.ry * d}
                    rx={2 + (f.scale ?? 0) * 0.9}
                    ry={1 + (f.scale ?? 0) * 0.45}
                    fill="#f8f6f2"
                    stroke="#d8d2c8"
                    strokeWidth="0.4"
                    opacity={0.75 + (f.scale ?? 0) * 0.05}
                  />
                );
              }),
            )}
          {/* 結節 */}
          {nodules.map((n, i) => (
            <g key={`n${i}`}>
              <circle cx={n.x + 1.2} cy={n.y + 1.6} r={n.s + 0.6} fill="#000" opacity="0.18" />
              <circle cx={n.x} cy={n.y} r={n.s} fill="#a5534a" />
              <circle cx={n.x - 1} cy={n.y - 1.2} r={n.s * 0.35} fill="#d99a8a" />
              <circle cx={n.x} cy={n.y} r={n.s * 0.3} fill="#5e2420" opacity="0.8" />
            </g>
          ))}
        </g>
      </svg>
      <figcaption className="mt-1 text-xs text-slate-600">{label}</figcaption>
    </figure>
  );
}

/** 参考写真パネルで見せる段階見本 */
const DEG: Record<number, string> = { 0: "なし", 1: "軽度", 2: "中等度", 3: "高度", 4: "極めて高度" };

/** 見本の一覧。label には「所見・点数・程度」を入れる（どの所見の何点の見本かが分かるように） */
export function topicSamples(topic: PhotoTopic): { label: string; f: SkinFindings; score?: number }[] {
  const lab = (name: string, v: number, extra = "") => `${name} ${v}点（${DEG[v]}）${extra}`;
  switch (topic) {
    case "erythema":
      return [0, 1, 2, 3, 4].map((v) => ({ label: lab("紅斑", v), f: { erythema: v, areaPct: v ? 70 : 0, seed: 11 }, score: v }));
    case "papule":
      return [0, 1, 2, 3].map((v) => ({ label: lab("浮腫・丘疹", v), f: { erythema: 1, papule: v, areaPct: 80, seed: 12 }, score: v }));
    case "excoriation":
      return [0, 1, 2, 3].map((v) => ({ label: lab("掻破痕", v), f: { erythema: 1, excoriation: v, areaPct: 80, seed: 13 }, score: v }));
    case "lichen":
      return [0, 1, 2, 3].map((v) => ({ label: lab("苔癬化", v), f: { erythema: 1, lichen: v, areaPct: 80, seed: 14 }, score: v }));
    case "induration":
      return [0, 1, 2, 3, 4].map((v) => ({ label: lab("浸潤", v, "・厚みは影で表現"), f: { erythema: 2, induration: v, plaque: true, areaPct: 70, seed: 15 }, score: v }));
    case "scale":
      return [0, 1, 2, 3, 4].map((v) => ({ label: lab("鱗屑", v), f: { erythema: 2, scale: v, plaque: true, areaPct: 70, seed: 16 }, score: v }));
    case "area":
      return [
        { score: 1, label: "面積スコア 1点（その部位の1〜9%）", f: { erythema: 2, areaPct: 6, seed: 17 } },
        { score: 2, label: "面積スコア 2点（その部位の10〜29%）", f: { erythema: 2, areaPct: 20, seed: 17 } },
        { score: 3, label: "面積スコア 3点（その部位の30〜49%）", f: { erythema: 2, areaPct: 40, seed: 17 } },
        { score: 4, label: "面積スコア 4点（その部位の50〜69%）", f: { erythema: 2, areaPct: 60, seed: 17 } },
        { score: 6, label: "面積スコア 6点（その部位の90〜100%）", f: { erythema: 2, areaPct: 100, seed: 17 } },
      ];
    case "nodule":
      return [
        { label: "結節 3個 → IGA PN-S 1点", f: { nodules: 3, seed: 18 } },
        { label: "結節 12個 → IGA PN-S 2点", f: { nodules: 12, seed: 18 } },
        { label: "結節 35個 → IGA PN-S 3点", f: { nodules: 35, seed: 18 } },
      ];
    case "iga":
      return [
        { label: "IGA 0点（消失）", score: 0, f: { erythema: 0, areaPct: 0, seed: 19 } },
        { label: "IGA 1点（ほぼ消失）", score: 1, f: { erythema: 1, areaPct: 30, seed: 19 } },
        { label: "IGA 2点（軽症）", score: 2, f: { erythema: 1, papule: 1, areaPct: 50, seed: 19 } },
        { label: "IGA 3点（中等症）", score: 3, f: { erythema: 2, papule: 2, areaPct: 70, seed: 19 } },
        { label: "IGA 4点（重症）", score: 4, f: { erythema: 3, papule: 3, excoriation: 3, areaPct: 90, seed: 19 } },
      ];
    case "bsa":
      return [{ label: "手のひら1枚（指を含む）＝ 全身の約1%", f: { erythema: 2, areaPct: 10, seed: 20 } }];
    case "nrs":
      return [];
  }
}
