"use client";

// バイオスコア：前面・背面の身体イラスト（EASI/PASIの4部位を色分け）
// 模式図。実際の体型・比率を正確に表すものではない。
import { REGION_LABEL, type RegionId } from "@/lib/bioscore/engine";

export const REGION_COLOR: Record<RegionId, { fill: string; text: string; chip: string }> = {
  head: { fill: "#f6b26b", text: "text-amber-900", chip: "bg-amber-200" },
  upper: { fill: "#6fa8dc", text: "text-sky-900", chip: "bg-sky-200" },
  trunk: { fill: "#93c47d", text: "text-emerald-900", chip: "bg-emerald-200" },
  lower: { fill: "#b4a7d6", text: "text-violet-900", chip: "bg-violet-200" },
};

type Shape = { region: RegionId; d: string };

// 1体分（幅120・高さ300）の部位の形
const SHAPES: Shape[] = [
  { region: "head", d: "M60 8 a22 24 0 1 1 -0.1 0 Z M52 52 h16 v12 h-16 Z" },
  { region: "trunk", d: "M34 64 h52 q6 0 7 8 l3 62 q1 10 -6 14 l-0 18 h-60 v-18 q-7 -4 -6 -14 l3 -62 q1 -8 7 -8 Z" },
  { region: "upper", d: "M33 66 q-10 2 -12 12 l-10 74 q-2 10 2 22 l4 18 h9 l-1 -22 l10 -64 Z M87 66 q10 2 12 12 l10 74 q2 10 -2 22 l-4 18 h-9 l1 -22 l-10 -64 Z" },
  { region: "lower", d: "M30 166 h29 l-2 80 l-2 40 h-15 l-4 -40 Z M61 166 h29 l-6 80 l-4 40 h-15 l-2 -40 Z" },
];

export function BodyFigure({
  side,
  highlight,
  lesion,
  size = 150,
}: {
  side: "前面" | "背面";
  highlight?: RegionId | null;
  /** 部位ごとの病変の割合（0〜100%）。斜線で表す */
  lesion?: Partial<Record<RegionId, number>>;
  size?: number;
}) {
  const id = `hatch-${side}`;
  return (
    <figure className="flex flex-col items-center">
      <svg viewBox="0 0 120 300" width={size} height={(size * 300) / 120} role="img" aria-label={`${side}の身体図（4部位を色分け）`}>
        <defs>
          <pattern id={id} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="6" height="6" fill="#c0392b" opacity="0.25" />
            <line x1="0" y1="0" x2="0" y2="6" stroke="#a93226" strokeWidth="2.4" />
          </pattern>
          {SHAPES.map((s) => (
            <clipPath key={s.region} id={`clip-${side}-${s.region}`}>
              <path d={s.d} />
            </clipPath>
          ))}
        </defs>
        {SHAPES.map((s) => {
          const dim = highlight && highlight !== s.region;
          return (
            <g key={s.region} opacity={dim ? 0.22 : 1}>
              <path d={s.d} fill={REGION_COLOR[s.region].fill} stroke="#ffffff" strokeWidth="2" />
              {lesion?.[s.region] ? (
                <rect x="0" y="0" width={120 * Math.min(1, (lesion[s.region] ?? 0) / 100)} height="300" fill={`url(#${id})`} clipPath={`url(#clip-${side}-${s.region})`} />
              ) : null}
              <title>{REGION_LABEL[s.region]}</title>
            </g>
          );
        })}
        {side === "背面" && <path d="M60 70 v90" stroke="#ffffff" strokeWidth="1.5" strokeDasharray="3 3" />}
        {side === "前面" && (
          <g fill="#5b4636" opacity="0.6">
            <circle cx="52" cy="30" r="2" />
            <circle cx="68" cy="30" r="2" />
          </g>
        )}
      </svg>
      <figcaption className="text-xs font-bold text-slate-600">{side}</figcaption>
    </figure>
  );
}

export function BodyMap({ highlight, lesion, size }: { highlight?: RegionId | null; lesion?: Partial<Record<RegionId, number>>; size?: number }) {
  return (
    <div className="flex items-start gap-3">
      <BodyFigure side="前面" highlight={highlight} lesion={lesion} size={size} />
      <BodyFigure side="背面" highlight={highlight} lesion={lesion} size={size} />
    </div>
  );
}

export function RegionLegend({ age }: { age?: number | null }) {
  const child = age !== null && age !== undefined && age <= 7;
  const rows: { r: RegionId; part: string; m: string }[] = [
    { r: "head", part: "頭・顔・首", m: child ? "×0.2" : "×0.1" },
    { r: "upper", part: "肩から指先まで（腕・手）", m: "×0.2" },
    { r: "trunk", part: "胸・腹・背中・陰部", m: "×0.3" },
    { r: "lower", part: "お尻（臀部）・太もも・すね・足", m: child ? "×0.3" : "×0.4" },
  ];
  return (
    <ul className="space-y-1 text-sm">
      {rows.map((x) => (
        <li key={x.r} className="flex items-center gap-2">
          <span className="inline-block h-3.5 w-3.5 rounded" style={{ background: REGION_COLOR[x.r].fill }} aria-hidden />
          <span className="w-14 font-bold">{REGION_LABEL[x.r]}</span>
          <span className="flex-1 text-slate-700">{x.part}</span>
          <span className="rounded bg-slate-100 px-1.5 text-xs">EASI係数 {x.m}</span>
        </li>
      ))}
      <li className="text-xs text-slate-500">係数は{child ? "7歳以下" : "8歳以上"}のもの（7歳以下は頭頸部0.2・下肢0.3）。PASIは年齢によらず0.1・0.2・0.3・0.4。</li>
    </ul>
  );
}
