// 第35便: みんなで育てる庭（マスコットの舞台の背景）
// レベルが上がるほど、芝生が広がり、花・木・家がふえる。色はやわらかいセージ系でそろえる。
// 第56便: 季節とイベントで景色が変わる（春＝桜・夏＝ひまわり・秋＝紅葉・冬＝雪／クリスマス・お正月・ハロウィン）。日付は日本時間
export type GardenSeason = "spring" | "summer" | "autumn" | "winter" | "xmas" | "newyear" | "halloween";

export function gardenSeasonOf(ymd: string): GardenSeason {
  const md = ymd.slice(5);
  if (md >= "12-18" && md <= "12-25") return "xmas";
  if (md >= "01-01" && md <= "01-07") return "newyear";
  if (md >= "10-24" && md <= "10-31") return "halloween";
  const m = Number(ymd.slice(5, 7));
  if (m >= 3 && m <= 5) return "spring";
  if (m >= 6 && m <= 8) return "summer";
  if (m >= 9 && m <= 11) return "autumn";
  return "winter";
}

const LOOK: Record<GardenSeason, { sky: string; ground: string; grass: string; leaf: string; sun: string | null }> = {
  spring: { sky: "#F4EEF1", ground: "#E6DDD0", grass: "#C3D8B6", leaf: "#F1C6D1", sun: "#F6E3A6" },
  summer: { sky: "#E6F1F5", ground: "#E3DCCF", grass: "#AFCFA2", leaf: "#7FA57A", sun: "#F7D774" },
  autumn: { sky: "#F6EFE6", ground: "#E5D9C6", grass: "#C9CFA0", leaf: "#E0A26A", sun: "#F3D39A" },
  winter: { sky: "#E9EEF3", ground: "#F7F8FA", grass: "#EEF2F5", leaf: "#A9B9A6", sun: null },
  xmas: { sky: "#DDE5EE", ground: "#F7F8FA", grass: "#EEF2F5", leaf: "#7E9C83", sun: null },
  newyear: { sky: "#F6EEE4", ground: "#E6DDD0", grass: "#C3D3B9", leaf: "#8FA38C", sun: "#F2B27A" },
  halloween: { sky: "#EEE6EF", ground: "#E5D9C6", grass: "#C9CFA0", leaf: "#D99A5B", sun: "#F7E6B0" },
};

export function GardenScene({ level, season = "spring" }: { level: number; season?: GardenSeason }) {
  const L = Math.max(1, Math.min(9, level));
  const look = LOOK[season];
  const snowy = season === "winter" || season === "xmas";
  const grassW = Math.min(400, 120 + (L - 1) * 40); // 芝生の幅（まん中から広がる）
  const gx = (400 - grassW) / 2;
  const flowerColors =
    season === "summer"
      ? ["#F3C64B", "#F3C64B", "#F2A65A"]
      : season === "autumn" || season === "halloween"
        ? ["#E0A26A", "#C97B5A", "#E8C36A"]
        : ["#E6B7C1", "#F3D98B", "#C9B6E4", "#F2C6A8"];
  const flowers = snowy
    ? []
    : Array.from({ length: Math.min(14, (L - 1) * 2) }, (_, i) => {
        const x = gx + 10 + ((i * 53) % Math.max(20, grassW - 20));
        const y = 168 + ((i * 7) % 14);
        return { x, y, c: flowerColors[i % flowerColors.length] };
      });
  const trees = [
    { x: 40, need: 3 },
    { x: 360, need: 4 },
    { x: 300, need: 6 },
    { x: 100, need: 8 },
  ].filter((t) => L >= t.need);
  const houses = [
    { x: 250, need: 5, roof: "#B98E83" },
    { x: 150, need: 7, roof: "#8A9DAD" },
    { x: 330, need: 9, roof: "#A88C77" },
  ].filter((h) => L >= h.need);

  return (
    <svg
      viewBox="0 0 400 190"
      preserveAspectRatio="xMidYMax slice"
      className={`pointer-events-none absolute inset-0 h-full w-full garden-${season}`}
      aria-hidden="true"
    >
      <rect x="0" y="0" width="400" height="190" fill={look.sky} style={{ transition: "fill 1s ease" }} />
      {look.sun && L >= 2 && <circle cx="365" cy="70" r="14" fill={look.sun} />}
      {/* お正月：初日の出と山 */}
      {season === "newyear" && (
        <g>
          <circle cx="200" cy="150" r="34" fill="#F4B98A" opacity="0.8" />
          <path d="M0 160 L70 120 L130 160 Z M250 160 L330 112 L400 160 Z" fill="#C9D2C6" />
        </g>
      )}
      {/* 地面と芝生 */}
      <rect x="0" y="160" width="400" height="30" fill={look.ground} />
      <rect x={gx} y="156" width={grassW} height="34" rx="10" fill={look.grass} style={{ transition: "all 1s ease" }} />
      {/* 家（冬は屋根に雪） */}
      {houses.map((h, i) => (
        <g key={`h${i}`}>
          <rect x={h.x - 16} y="130" width="32" height="28" fill="#FBF8F3" stroke="#DCD6CC" />
          <polygon points={`${h.x - 21},131 ${h.x},114 ${h.x + 21},131`} fill={h.roof} />
          {snowy && <polygon points={`${h.x - 21},131 ${h.x},114 ${h.x + 21},131 ${h.x + 15},131 ${h.x},119 ${h.x - 15},131`} fill="#FFFFFF" />}
          <rect x={h.x - 4} y="144" width="8" height="14" fill="#A69E92" />
          {season === "xmas" && <rect x={h.x + 7} y="137" width="6" height="6" fill="#F6D58A" className="garden-twinkle" />}
        </g>
      ))}
      {/* 木（季節の色） */}
      {trees.map((t, i) => (
        <g key={`t${i}`}>
          <rect x={t.x - 3} y="138" width="6" height="22" fill="#A88C77" />
          <circle cx={t.x} cy="132" r="15" fill={look.leaf} />
          {snowy && <path d={`M${t.x - 13} 126 Q${t.x} 114 ${t.x + 13} 126 Q${t.x} 121 ${t.x - 13} 126 Z`} fill="#FFFFFF" />}
        </g>
      ))}
      {/* 花（春・夏・秋） */}
      {flowers.map((f, i) => (
        <g key={`f${i}`}>
          <line x1={f.x} y1={f.y} x2={f.x} y2={f.y + 6} stroke="#8FA38C" strokeWidth="1.5" />
          <circle cx={f.x} cy={f.y} r={season === "summer" ? 3.6 : 3} fill={f.c} />
        </g>
      ))}
      {/* クリスマス：ツリー・星・プレゼント */}
      {season === "xmas" && (
        <g transform="translate(200 158) scale(0.62) translate(-75 -158)">
          <rect x="72" y="146" width="7" height="12" fill="#8C6B55" />
          <polygon points="75,96 52,132 98,132" fill="#5E8A68" />
          <polygon points="75,108 48,150 102,150" fill="#6A9873" />
          <path d="M75 90 L77.2 95.5 L83 95.8 L78.5 99.4 L80 105 L75 101.8 L70 105 L71.5 99.4 L67 95.8 L72.8 95.5 Z" fill="#F2C94C" className="garden-twinkle" />
          {[
            [66, 118, "#E6796F"],
            [84, 124, "#F2C94C"],
            [60, 140, "#8FB4D8"],
            [90, 142, "#E6796F"],
            [75, 132, "#F6E3A6"],
          ].map(([x, y, c], i) => (
            <circle key={i} cx={x as number} cy={y as number} r="2.6" fill={c as string} className="garden-twinkle" style={{ animationDelay: `${i * 0.35}s` }} />
          ))}
          <rect x="100" y="148" width="14" height="11" rx="1.5" fill="#E6796F" />
          <rect x="106" y="148" width="2.5" height="11" fill="#F6E3A6" />
          <rect x="116" y="151" width="11" height="8" rx="1.5" fill="#8FB4D8" />
          <rect x="120.5" y="151" width="2" height="8" fill="#FBFAF7" />
        </g>
      )}
      {/* お正月：門松 */}
      {season === "newyear" && (
        <g>
          {[60, 340].map((x) => (
            <g key={x}>
              <rect x={x - 7} y="146" width="14" height="13" rx="2" fill="#C8A26B" />
              <rect x={x - 5} y="122" width="3.5" height="26" fill="#6F9A70" />
              <rect x={x - 1} y="116" width="3.5" height="32" fill="#7CA77B" />
              <rect x={x + 3} y="126" width="3.5" height="22" fill="#6F9A70" />
            </g>
          ))}
        </g>
      )}
      {/* ハロウィン：かぼちゃ */}
      {season === "halloween" && (
        <g>
          {[70, 330].map((x) => (
            <g key={x}>
              <ellipse cx={x} cy="152" rx="11" ry="8.5" fill="#E8964A" />
              <rect x={x - 1.2} y="141" width="2.4" height="5" fill="#7C8F6A" />
              <path d={`M${x - 5} 150 l2 -2 l2 2 Z M${x + 1} 150 l2 -2 l2 2 Z M${x - 4} 155 Q${x} 158 ${x + 4} 155`} fill="#7A4A2A" stroke="#7A4A2A" strokeWidth="0.8" />
            </g>
          ))}
        </g>
      )}
      {/* 春は花びら、冬は雪がふる */}
      {(snowy || season === "spring" || season === "autumn") &&
        Array.from({ length: 14 }, (_, i) => (
          <circle
            key={`p${i}`}
            cx={(i * 29 + 13) % 400}
            cy={-6}
            r={snowy ? 2 : 2.2}
            fill={snowy ? "#FFFFFF" : season === "spring" ? "#F1C6D1" : "#E0A26A"}
            className="garden-fall"
            style={{ animationDelay: `${(i * 0.73) % 6}s`, animationDuration: `${6 + (i % 4)}s` }}
          />
        ))}
    </svg>
  );
}
