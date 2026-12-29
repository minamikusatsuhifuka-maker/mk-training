import { moonAge, moonPath } from "@/lib/moon";
import type React from "react";
import type { DayPhase } from "@/lib/day-phase";
import type { SkyKind } from "@/lib/use-weather";
// 第35便: みんなで育てる庭（マスコットの舞台の背景）
// レベルが上がるほど、芝生が広がり、花・木・家がふえる。色はやわらかいセージ系でそろえる。
// 第74便: 時間帯（朝・昼・夕方・夜）と実際の天気（晴れ・くもり・雨・雪）で空と景色が変わる。
//   天気が取れていないときは、雨・雪・太陽・月と星を出さない（推測した天気を見せない）
// 第56便: 季節とイベントで景色が変わる（春＝桜・夏＝ひまわり・秋＝紅葉・冬＝雪／クリスマス・お正月・ハロウィン）。日付は日本時間
export type GardenSeason =
  "spring" | "summer" | "autumn" | "winter" | "xmas" | "newyear" | "halloween";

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

const LOOK: Record<
  GardenSeason,
  {
    sky: string;
    ground: string;
    grass: string;
    leaf: string;
    sun: string | null;
  }
> = {
  spring: {
    sky: "#F4EEF1",
    ground: "#E6DDD0",
    grass: "#C3D8B6",
    leaf: "#F1C6D1",
    sun: "#F6E3A6",
  },
  summer: {
    sky: "#E6F1F5",
    ground: "#E3DCCF",
    grass: "#AFCFA2",
    leaf: "#7FA57A",
    sun: "#F7D774",
  },
  autumn: {
    sky: "#F6EFE6",
    ground: "#E5D9C6",
    grass: "#C9CFA0",
    leaf: "#E0A26A",
    sun: "#F3D39A",
  },
  winter: {
    sky: "#E9EEF3",
    ground: "#E9E6DE",
    grass: "#D3DCCB",
    leaf: "#A9B9A6",
    sun: null,
  },
  xmas: {
    sky: "#DDE5EE",
    ground: "#E9E6DE",
    grass: "#D3DCCB",
    leaf: "#7E9C83",
    sun: null,
  },
  newyear: {
    sky: "#F6EEE4",
    ground: "#E6DDD0",
    grass: "#C3D3B9",
    leaf: "#8FA38C",
    sun: "#F2B27A",
  },
  halloween: {
    sky: "#EEE6EF",
    ground: "#E5D9C6",
    grass: "#C9CFA0",
    leaf: "#D99A5B",
    sun: "#F7E6B0",
  },
};

/** 第78便: 景色の上に余白ができたときの色（空の色） */
export function gardenTopColor(phase: DayPhase, sky: SkyKind | null, season: GardenSeason): string {
  return phase === "night" ? "#2B3752" : phase === "evening" ? "#E7B9A0" : phase === "morning" ? "#F5E6DA" : sky === "cloudy" || sky === "rain" || sky === "snow" ? "#DCDFE2" : LOOK[season].sky;
}

export function GardenScene({
  level,
  season = "spring",
  tree = true,
  phase = "day",
  sky = null,
}: {
  tree?: boolean;
  /** 第74便: 日本時間の時間帯 */
  phase?: DayPhase;
  /** 第74便: 実際の天気（取れていないときは null） */
  sky?: SkyKind | null;
  level: number;
  season?: GardenSeason;
}) {
  const L = Math.max(1, Math.min(9, level));
  const look = LOOK[season];
  // 第74便: 雪の景色は、実際に雪のときだけ
  const snowy = sky === "snow";
  const night = phase === "night";
  const dusk = phase === "evening";
  const skyFill =
    phase === "night" ? "#2B3752" : phase === "evening" ? "#E7B9A0" : phase === "morning" ? "#F5E6DA" : sky === "cloudy" || sky === "rain" || sky === "snow" ? "#DCDFE2" : look.sky;
  const moonD = moonPath(moonAge(new Date()), 340, 52, 11);
  const horizon = phase === "night" ? "#3B4866" : phase === "evening" ? "#F0CDA8" : phase === "morning" ? "#F7D9BE" : skyFill;
  // 第132便: レベル1から、芝生は画面いっぱい（安全で居心地のよいお庭を最初から）。レベルで植物・インテリアが増える
  const grassW = 400;
  const gx = 0;
  const winterish = season === "winter" || season === "xmas" || season === "newyear";
  const flowerColors =
    season === "summer"
      ? ["#F3C64B", "#F3C64B", "#F2A65A"]
      : season === "autumn" || season === "halloween"
        ? ["#E0A26A", "#C97B5A", "#E8C36A"]
        : ["#E6B7C1", "#F3D98B", "#C9B6E4", "#F2C6A8"];
  // 第132便: 花壇は左右にレベル1から（冬は寒さに強い白・赤の花＝山茶花・パンジーの色）。雪の日はお休み
  const bedColors = winterish ? ["#F6F1EA", "#D9707A", "#F3E3A2"] : flowerColors;
  const flowers = snowy
    ? []
    : Array.from({ length: Math.min(22, 6 + (L - 1) * 2) }, (_, i) => {
        const left = i % 2 === 0;
        const k = Math.floor(i / 2);
        const x = left ? 14 + ((k * 13) % 70) : 316 + ((k * 13) % 70);
        const y = 168 + ((k * 5) % 12);
        return { x, y, c: bedColors[i % bedColors.length] };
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
    <>
      <svg
        viewBox="0 -70 400 260"
        preserveAspectRatio="xMidYMax slice"
        className={`pointer-events-none absolute inset-0 h-full w-full garden-${season}`}
        aria-hidden="true"
      >
        {/* 第79便: 舞台を上に70ひろげた（室内と同じ 400×260）。上は空 */}
        <rect
          x="0"
          y="-70"
          width="400"
          height="260"
          fill={skyFill}
          style={{ transition: "fill 1s ease" }}
        />
        <rect x="0" y="110" width="400" height="60" fill={horizon} opacity="0.7" />
        {/* 太陽（晴れの朝と昼だけ）・月と星（晴れの夜だけ） */}
        {sky === "clear" && phase === "day" && <circle cx="365" cy="70" r="14" fill={look.sun ?? "#F6E3A6"} />}
        {sky === "clear" && phase === "morning" && <circle cx="60" cy="118" r="16" fill="#F6C48A" />}
        {/* 第139便: 夕方は、沈みかけの夕日と茜色の雲（晴れ・薄曇り） */}
        {dusk && sky !== "rain" && sky !== "snow" && (
          <g>
            <circle cx="320" cy="132" r="22" fill="#F6B27C" opacity={sky === "cloudy" ? 0.45 : 0.9} />
            <circle cx="320" cy="132" r="34" fill="#F6B27C" opacity="0.18" />
            <g fill="#F3C4B0" opacity="0.85">
              <ellipse cx="90" cy="36" rx="34" ry="8" />
              <ellipse cx="112" cy="31" rx="20" ry="7" />
              <ellipse cx="230" cy="14" rx="30" ry="7" />
              <ellipse cx="300" cy="62" rx="26" ry="6" />
            </g>
          </g>
        )}
        {sky === "clear" && night && (
          <g>
            {/* 第78便: 実際の月齢の形 */}
            <circle cx="340" cy="52" r="11" fill="#3B4866" opacity="0.6" />
            {moonD && <path d={moonD} fill="#F4EDC9" />}
            {[
              [40, 30], [90, 60], [140, 24], [200, 50], [250, 22], [300, 80], [380, 30], [170, 90], [60, 90],
            ].map(([x, y], i) => (
              <circle key={i} cx={x} cy={y} r="1.3" fill="#FFF8DD" className="garden-twinkle" style={{ animationDelay: `${(i * 0.4) % 1.6}s` }} />
            ))}
          </g>
        )}
        {/* 雲（くもり・雨・雪のとき） */}
        {(sky === "cloudy" || sky === "rain" || sky === "snow") && (
          <g fill={night ? "#4A5672" : "#C9CED4"} opacity="0.9">
            <ellipse cx="90" cy="50" rx="40" ry="14" />
            <ellipse cx="120" cy="44" rx="28" ry="12" />
            <ellipse cx="290" cy="64" rx="46" ry="15" />
            <ellipse cx="320" cy="58" rx="26" ry="11" />
          </g>
        )}
        {/* お正月：初日の出と山 */}
        {season === "newyear" && (
          <g>
            <circle cx="200" cy="150" r="34" fill="#F4B98A" opacity="0.8" />
            <path
              d="M0 160 L70 120 L130 160 Z M250 160 L330 112 L400 160 Z"
              fill="#C9D2C6"
            />
          </g>
        )}
        {/* 第132便: 遠くの丘（レベル1から・空ばかりにならないように） */}
        <path d="M0 152 Q60 122 130 142 Q200 116 270 140 Q330 122 400 142 L400 162 L0 162 Z" fill={snowy ? "#EEF1F3" : winterish ? "#D9E2D4" : "#D3E4C9"} opacity="0.9" />
        {sky === "clear" && (phase === "day" || phase === "morning") && (
          <g fill="#FFFFFF" opacity="0.75">
            <ellipse cx="80" cy="40" rx="22" ry="7" />
            <ellipse cx="96" cy="36" rx="14" ry="6" />
            <ellipse cx="250" cy="20" rx="26" ry="8" />
          </g>
        )}
        {/* 地面と芝生 */}
        <rect x="0" y="160" width="400" height="30" fill={look.ground} />
        <rect
          x={gx}
          y="156"
          width={grassW}
          height="34"
          rx="10"
          fill={look.grass}
          style={{ transition: "all 1s ease" }}
        />
        {/* 家（冬は屋根に雪） */}
        {houses.map((h, i) => (
          <g key={`h${i}`}>
            <rect
              x={h.x - 16}
              y="130"
              width="32"
              height="28"
              fill="#FBF8F3"
              stroke="#DCD6CC"
            />
            <polygon
              points={`${h.x - 21},131 ${h.x},114 ${h.x + 21},131`}
              fill={h.roof}
            />
            {snowy && (
              <polygon
                points={`${h.x - 21},131 ${h.x},114 ${h.x + 21},131 ${h.x + 15},131 ${h.x},119 ${h.x - 15},131`}
                fill="#FFFFFF"
              />
            )}
            <rect x={h.x - 4} y="144" width="8" height="14" fill="#A69E92" />
            {season === "xmas" && (
              <rect
                x={h.x + 7}
                y="137"
                width="6"
                height="6"
                fill="#F6D58A"
                className="garden-twinkle"
              />
            )}
          </g>
        ))}
        {/* 木（季節の色） */}
        {trees.map((t, i) => (
          <g key={`t${i}`}>
            <rect x={t.x - 3} y="138" width="6" height="22" fill="#A88C77" />
            <circle cx={t.x} cy="132" r="15" fill={look.leaf} />
            {snowy && (
              <path
                d={`M${t.x - 13} 126 Q${t.x} 114 ${t.x + 13} 126 Q${t.x} 121 ${t.x - 13} 126 Z`}
                fill="#FFFFFF"
              />
            )}
          </g>
        ))}
        {/* 第132便: うしろの低い木の柵（レベル1から・お庭の安心） */}
        <g>
          <rect x="0" y="146" width="400" height="3" rx="1" fill="#D8C2A2" />
          <rect x="0" y="153" width="400" height="3" rx="1" fill="#D8C2A2" />
          {Array.from({ length: 21 }, (_, i) => (
            <path key={`fe${i}`} d={`M${i * 20 + 4} 160 L${i * 20 + 4} 143 L${i * 20 + 7} 139.5 L${i * 20 + 10} 143 L${i * 20 + 10} 160 Z`} fill="#EBDCC5" stroke="#D2BC9B" strokeWidth="0.8" />
          ))}
        </g>
        {/* 花壇のふち（左右） */}
        <rect x="6" y="164" width="88" height="20" rx="7" fill="#C9A887" opacity="0.55" />
        <rect x="306" y="164" width="88" height="20" rx="7" fill="#C9A887" opacity="0.55" />
        {/* 飛び石の小道 */}
        {[150, 172, 194, 216, 238].map((x, i) => (
          <ellipse key={`st${i}`} cx={x} cy={i % 2 ? 182 : 179} rx="8" ry="3.4" fill="#E6E0D4" stroke="#D6CEBF" strokeWidth="0.6" />
        ))}
        {/* 休憩場所：ベンチと、チワワのクッション・お水（レベル1から） */}
        <g>
          {/* 日よけのパラソル */}
          <rect x="278.5" y="128" width="1.6" height="36" fill="#9C8A78" />
          <path d="M258 134 Q279 116 300 134 Z" fill={winterish ? "#C9B6A3" : "#E7B7B0"} />
          <path d="M258 134 Q268.5 130 279 134 Q289.5 130 300 134" fill="none" stroke="#FFFFFF" strokeWidth="0.8" opacity="0.7" />
          <rect x="262" y="160" width="34" height="4" rx="1.5" fill="#B48A66" />
          <rect x="262" y="154" width="34" height="3" rx="1.5" fill="#C49A74" />
          <rect x="265" y="164" width="3" height="9" fill="#9C7656" />
          <rect x="290" y="164" width="3" height="9" fill="#9C7656" />
          <ellipse cx="116" cy="176" rx="15" ry="5" fill="#E9C6C9" />
          <ellipse cx="116" cy="174.5" rx="11" ry="3.2" fill="#F4DADC" />
          <ellipse cx="138" cy="178" rx="4.5" ry="2" fill="#A9C3DC" stroke="#8EA8C2" strokeWidth="0.6" />
        </g>
        {/* レベル2〜：丸い植え込み */}
        {L >= 2 &&
          [{ x: 100, y: 160 }, { x: 300, y: 160 }].map((b, i) => (
            <g key={`bu${i}`}>
              <ellipse cx={b.x} cy={b.y} rx="12" ry="8" fill={winterish ? "#7F9C82" : look.leaf} opacity="0.95" />
              <ellipse cx={b.x - 6} cy={b.y + 2} rx="7" ry="5" fill={winterish ? "#8DAA8F" : look.leaf} opacity="0.8" />
            </g>
          ))}
        {/* レベル4〜：巣箱 */}
        {L >= 4 && (
          <g>
            <rect x="198" y="128" width="2.4" height="18" fill="#A88C77" />
            <rect x="193" y="120" width="12" height="10" rx="1.5" fill="#E9D3B2" stroke="#C9AE88" strokeWidth="0.7" />
            <polygon points="191.5,121 199,114 206.5,121" fill="#B98E83" />
            <circle cx="199" cy="125" r="1.6" fill="#6B5A4A" />
          </g>
        )}
        {/* レベル6〜：お花のアーチ */}
        {L >= 6 && !snowy && (
          <g>
            <path d="M176 160 L176 140 Q194 120 212 140 L212 160" fill="none" stroke="#C9AE88" strokeWidth="2.2" />
            {[0, 1, 2, 3, 4, 5, 6].map((i) => (
              <circle key={`ar${i}`} cx={176 + i * 6} cy={140 - Math.sin((i / 6) * Math.PI) * 18} r="2.4" fill={bedColors[i % bedColors.length]} />
            ))}
          </g>
        )}
        {/* レベル8〜：庭のランタン */}
        {L >= 8 &&
          [60, 340].map((x) => (
            <g key={`la${x}`}>
              <rect x={x - 1} y="168" width="2" height="12" fill="#8E8A80" />
              <rect x={x - 3.5} y="162" width="7" height="7" rx="1.5" fill="#F6E3A6" stroke="#C9B37A" strokeWidth="0.6" />
            </g>
          ))}
        {/* 花（春・夏・秋） */}
        {flowers.map((f, i) => (
          <g key={`f${i}`}>
            <line
              x1={f.x}
              y1={f.y}
              x2={f.x}
              y2={f.y + 6}
              stroke="#8FA38C"
              strokeWidth="1.5"
            />
            <circle
              cx={f.x}
              cy={f.y}
              r={season === "summer" ? 3.6 : 3}
              fill={f.c}
            />
          </g>
        ))}
        {/* お正月：門松 */}
        {season === "newyear" && (
          <g>
            {[60, 340].map((x) => (
              <g key={x}>
                <rect
                  x={x - 7}
                  y="146"
                  width="14"
                  height="13"
                  rx="2"
                  fill="#C8A26B"
                />
                <rect
                  x={x - 5}
                  y="122"
                  width="3.5"
                  height="26"
                  fill="#6F9A70"
                />
                <rect
                  x={x - 1}
                  y="116"
                  width="3.5"
                  height="32"
                  fill="#7CA77B"
                />
                <rect
                  x={x + 3}
                  y="126"
                  width="3.5"
                  height="22"
                  fill="#6F9A70"
                />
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
                <rect
                  x={x - 1.2}
                  y="141"
                  width="2.4"
                  height="5"
                  fill="#7C8F6A"
                />
                <path
                  d={`M${x - 5} 150 l2 -2 l2 2 Z M${x + 1} 150 l2 -2 l2 2 Z M${x - 4} 155 Q${x} 158 ${x + 4} 155`}
                  fill="#7A4A2A"
                  stroke="#7A4A2A"
                  strokeWidth="0.8"
                />
              </g>
            ))}
          </g>
        )}
        {/* 春は花びら、冬は雪がふる */}
        {/* 第74便: 雨（実際に雨のとき） */}
        {sky === "rain" &&
          Array.from({ length: 22 }, (_, i) => (
            <line
              key={`r${i}`}
              x1={(i * 19 + 7) % 400}
              y1={-10}
              x2={((i * 19 + 7) % 400) - 4}
              y2={2}
              stroke={night ? "#9FB2CC" : "#8198AD"}
              strokeWidth="1.2"
              className="garden-rain"
              style={{ animationDelay: `${(i * 0.17) % 1.2}s` }}
            />
          ))}
        {(snowy || ((season === "spring" || season === "autumn") && sky !== "rain")) &&
          Array.from({ length: 14 }, (_, i) => (
            <circle
              key={`p${i}`}
              cx={(i * 29 + 13) % 400}
              cy={-6}
              r={snowy ? 2 : 2.2}
              fill={
                snowy ? "#FFFFFF" : season === "spring" ? "#F1C6D1" : "#E0A26A"
              }
              className="garden-fall"
              style={{
                animationDelay: `${(i * 0.73) % 6}s`,
                animationDuration: `${6 + (i % 4)}s`,
              }}
            />
          ))}
        {/* 第74便: 夕方・夜は景色を暗くし、窓と街灯に明かり */}
        {(night || dusk) && <rect x="0" y={night ? -70 : 120} width="400" height={night ? 260 : 70} fill="#1E2A40" opacity={night ? 0.3 : 0.12} />}
        {(night || dusk) &&
          houses.map((h, i) => (
            <g key={`w${i}`}>
              <rect x={h.x + 6} y="137" width="7" height="7" fill="#F6D58A" />
              <rect x={h.x - 13} y="137" width="7" height="7" fill="#F6D58A" opacity="0.85" />
            </g>
          ))}
        {(night || dusk) &&
          [20, 205, 385].map((x) => (
            <g key={`l${x}`}>
              <rect x={x - 1} y="132" width="2" height="28" fill="#6B6E73" />
              <circle cx={x} cy="131" r="3.2" fill="#F8E3A0" />
              <circle cx={x} cy="131" r="10" fill="#F8E3A0" opacity="0.25" />
            </g>
          ))}
      </svg>
      {/* 第57便: クリスマスツリーは背景と別に、いつも全体が見える大きさで置く（横に広い画面でも上が切れない） */}
      {season === "xmas" && tree && <XmasTree />}
    </>
  );
}

/** 第58便: 表紙でも使う（位置と大きさは呼ぶ側で） */
export function XmasTree({ style }: { style?: React.CSSProperties } = {}) {
  const lights: [number, number, string][] = [
    [40, 46, "#E6796F"],
    [58, 54, "#F2C94C"],
    [34, 70, "#8FB4D8"],
    [64, 74, "#E6796F"],
    [48, 62, "#F6E3A6"],
    [28, 92, "#F2C94C"],
    [50, 86, "#8FB4D8"],
    [72, 96, "#F6E3A6"],
  ];
  return (
    <svg
      viewBox="0 0 120 130"
      className="pointer-events-none absolute bottom-2"
      style={style ?? { left: "6%", height: 128, width: 118 }}
      aria-hidden="true"
    >
      {/* 幹とツリー */}
      <rect x="44" y="104" width="10" height="16" rx="2" fill="#8C6B55" />
      <polygon points="49,22 22,66 76,66" fill="#5E8A68" />
      <polygon points="49,40 16,88 82,88" fill="#6A9873" />
      <polygon points="49,60 10,108 88,108" fill="#5E8A68" />
      {/* 飾りの明かり（またたく） */}
      {lights.map(([x, y, c], i) => (
        <circle
          key={i}
          cx={x}
          cy={y}
          r="3.4"
          fill={c}
          className="garden-twinkle"
          style={{ animationDelay: `${(i * 0.3) % 1.6}s` }}
        />
      ))}
      {/* 星（光がきらきら広がる） */}
      <g
        style={{ transformOrigin: "49px 16px", transformBox: "view-box" }}
        className="xmas-star-glow"
      >
        <circle cx="49" cy="16" r="13" fill="#FFF3C4" opacity="0.7" />
        <path
          d="M49 0 L50.6 12 L49 15 L47.4 12 Z M49 32 L47.4 20 L49 17 L50.6 20 Z M33 16 L45 14.4 L48 16 L45 17.6 Z M65 16 L53 17.6 L50 16 L53 14.4 Z"
          fill="#FFE27A"
        />
      </g>
      <path
        d="M49 6 L52 13 L59.5 13.4 L53.6 18 L55.6 25.2 L49 21 L42.4 25.2 L44.4 18 L38.5 13.4 L46 13 Z"
        fill="#F2C94C"
        stroke="#E0A93A"
        strokeWidth="0.8"
      />
      <g className="xmas-sparkle" fill="#FFFFFF">
        <path d="M70 6 l1.2 3 l3 1.2 l-3 1.2 l-1.2 3 l-1.2 -3 l-3 -1.2 l3 -1.2 Z" />
        <path
          d="M26 10 l1 2.4 l2.4 1 l-2.4 1 l-1 2.4 l-1 -2.4 l-2.4 -1 l2.4 -1 Z"
          style={{ animationDelay: "0.7s" }}
        />
      </g>
      {/* プレゼント */}
      <rect x="62" y="108" width="20" height="14" rx="2" fill="#E6796F" />
      <rect x="70.5" y="108" width="3" height="14" fill="#F6E3A6" />
      <rect x="86" y="112" width="15" height="10" rx="2" fill="#8FB4D8" />
      <rect x="92" y="112" width="2.6" height="10" fill="#FBFAF7" />
      <rect x="18" y="111" width="16" height="11" rx="2" fill="#F2C94C" />
      <rect x="25" y="111" width="2.6" height="11" fill="#E6796F" />
    </svg>
  );
}
