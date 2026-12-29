"use client";

// 第137便（案・未公開）: 全身のキャラクター（当院のチワワの「おすわり」の形を基準に、顔だけでなく体もある）
// - 当院のチワワ（シンボル）は PortalDog のまま変えない。ここはスタッフが選ぶキャラクター
// - 動き（おだやか・業務の邪魔をしない・動きを控える設定の端末では止める）
//   ふだん：まばたき・ときどき首をかしげる・しっぽを振る・ゆっくり呼吸
//   happy：ぴょんと跳ねる＋にっこり＋ハート ／ sleep：目を閉じて Zz
//   鳥＝羽ばたく ／ ペンギン＝よちよち ／ ラッコ＝お腹に貝をのせてぷかぷか ／ シャチ＝波の上でゆらゆら
// - 絵は固定の部品だけ（外から入る文字は無い）
import type React from "react";

export type BodyMood = "idle" | "happy" | "sleep";

type Ear = "curly" | "sheep" | "pointyBig" | "pointy" | "corgi" | "shiba" | "tiny" | "flop" | "goldenFlop" | "fold" | "round" | "long";
type Tail = "pom" | "corgiFluffy" | "otter" | "thinCurl" | "plume" | "curlBack" | "stub" | "cat" | "catFluffy" | "puff" | "spikes";
type Pattern = "wool" | "poodle" | "" | "tabby" | "blaze" | "urajiro" | "point" | "panda" | "hedgehog" | "scarf";

type Quad = {
  kind: "quad";
  base: string;
  line: string;
  belly: string;
  inner?: string;
  ear: Ear;
  tail: Tail;
  pattern?: Pattern;
  patternColor?: string;
  eye?: string;
  whiskers?: boolean;
  shortLegs?: boolean;
  fluffy?: boolean;
  /** 毛が濃い色のとき、口・閉じた目の線の色 */
  ink?: string;
  /** 第144便: ぬいぐるみのような、ふっくらした口元 */
  snout?: boolean;
  /** 第142便: まるまるとした体（ぱんだ） */
  round?: boolean;
  /** 首輪（色）と鈴 */
  collar?: string;
};
type Special = { kind: "bird" | "penguin" | "dolphin" | "seaOtter" | "chick" | "sheep" | "poodle" };
export type BodySpec = (Quad | Special) & { label: string };

const INK = "#3a332f";

export const BODY_SPECS: Record<string, BodySpec> = {
  chihuahuaCream: { label: "チワワ（クリーム）", kind: "quad", base: "#F2D6AE", line: "#D9B98C", belly: "#FDF4E6", inner: "#F7C6CC", ear: "pointyBig", tail: "thinCurl" },
  golden: { label: "ゴールデンレトリバー", kind: "quad", base: "#F0C98A", line: "#D8A862", belly: "#FBEBCF", ear: "goldenFlop", tail: "plume", fluffy: true },
  shiba: { label: "しばいぬ", kind: "quad", base: "#EDB173", line: "#D29455", belly: "#FFF6EA", inner: "#F8D9C4", ear: "shiba", tail: "curlBack", pattern: "urajiro" },
  corgi: { label: "コーギー", kind: "quad", base: "#F0B070", line: "#D99556", belly: "#FFF7EE", inner: "#F8D3C6", ear: "corgi", tail: "corgiFluffy", pattern: "blaze", shortLegs: true, snout: true },
  dog: { label: "いぬ", kind: "quad", base: "#EFD3AC", line: "#DBB782", belly: "#FBF1DF", ear: "flop", tail: "thinCurl" },
  scottishWhite: { label: "スコティッシュフォールド（白）", kind: "quad", base: "#FBF8F3", line: "#DCD4C8", belly: "#FFFFFF", ear: "fold", tail: "catFluffy", whiskers: true },
  scottishGray: { label: "スコティッシュフォールド（グレー）", kind: "quad", base: "#C9CDD2", line: "#A8AEB5", belly: "#ECEEF0", ear: "fold", tail: "catFluffy", whiskers: true, pattern: "tabby", patternColor: "#A8AEB5" },
  scottishCream: { label: "スコティッシュフォールド（クリーム）", kind: "quad", base: "#F4E3C6", line: "#DCC5A0", belly: "#FDF7EC", ear: "fold", tail: "catFluffy", whiskers: true, pattern: "tabby", patternColor: "#E3C896" },
  scottishBrown: { label: "スコティッシュフォールド（茶）", kind: "quad", base: "#C9A27A", line: "#A88158", belly: "#F1E2CF", ear: "fold", tail: "catFluffy", whiskers: true, pattern: "tabby", patternColor: "#9C7550" },
  blackCat: { label: "くろねこ", kind: "quad", base: "#3B3638", line: "#2A2628", belly: "#4A4447", inner: "#E9A8B6", ear: "pointy", tail: "cat", whiskers: true, eye: "#E9B949", ink: "#F3E7D9", collar: "#6E8F73" },
  rabbit: { label: "うさぎ", kind: "quad", base: "#FBEFF2", line: "#EDCAD4", belly: "#FFFFFF", inner: "#F6BFCE", ear: "long", tail: "puff" },
  panda: { label: "ぱんだ", kind: "quad", base: "#FFFDF9", line: "#E3DBD0", belly: "#FFFFFF", ear: "round", tail: "puff", pattern: "panda", patternColor: "#5E5853", fluffy: true, round: true, snout: true },
  // 第145便: プードル（くるくるの毛・ふわふわの耳・しっぽの先がぽんぽん）
  poodle: { label: "プードル", kind: "poodle" },
  // 第145便: ひつじ（もこもこの毛・ベージュの顔・横向きの小さな耳）
  sheep: { label: "ひつじ", kind: "sheep" },
  bear: { label: "くま", kind: "quad", base: "#C99B70", line: "#A97C53", belly: "#F4E4CC", inner: "#F4E4CC", ear: "round", tail: "puff", pattern: "scarf", patternColor: "#5F735D", snout: true, round: true },
  bird: { label: "とり", kind: "bird" },
  penguin: { label: "ぺんぎん", kind: "penguin" },
  dolphin: { label: "イルカ", kind: "dolphin" },
  otter: { label: "カワウソ", kind: "quad", base: "#B48863", line: "#94694A", belly: "#F2E2CC", ear: "tiny", tail: "otter", whiskers: true },
  seaOtter: { label: "ラッコ", kind: "seaOtter" },
  chick: { label: "ひよこ", kind: "chick" },
};

/** 左右反転（座標の組 "x y" をすべて 100-x にする） */
const mirrorX = (d: string) => d.replace(/(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)/g, (_, x: string, y: string) => `${100 - Number(x)} ${y}`);

/** 目（ふだん・にっこり・ねむり）。ふだんの目は .bc-eyes でまばたき */
function Eyes({ mood, color = INK, y = 60, dx = 10, ink = INK }: { mood: BodyMood; color?: string; y?: number; dx?: number; ink?: string }) {
  const xs = [50 - dx, 50 + dx];
  if (mood === "sleep")
    return (
      <g>
        {xs.map((x) => (
          <path key={x} d={`M${x - 3.6} ${y + 0.5} Q${x} ${y + 2.6} ${x + 3.6} ${y + 0.5}`} stroke={ink} strokeWidth="2" fill="none" strokeLinecap="round" />
        ))}
      </g>
    );
  if (mood === "happy")
    return (
      <g>
        {xs.map((x) => (
          <path key={x} d={`M${x - 3.8} ${y + 1} Q${x} ${y - 4} ${x + 3.8} ${y + 1}`} stroke={ink} strokeWidth="2.2" fill="none" strokeLinecap="round" />
        ))}
      </g>
    );
  return (
    <g className="bc-eyes">
      {xs.map((x) => (
        <g key={x}>
          <circle cx={x} cy={y} r="4.1" fill={color === INK ? INK : color} />
          {color !== INK && <circle cx={x} cy={y} r="2" fill={INK} />}
          <circle cx={x + 1.5} cy={y - 1.5} r="1.6" fill="#fff" />
          <circle cx={x - 1.2} cy={y + 1.3} r="0.7" fill="#fff" opacity="0.8" />
        </g>
      ))}
    </g>
  );
}

function Mouth({ mood, ink = INK }: { mood: BodyMood; ink?: string }) {
  if (mood === "happy") return <path d="M46.8 70 Q50 76 53.2 70 Z" fill="#B5564F" stroke={ink} strokeWidth="1.3" strokeLinejoin="round" />;
  return <path d="M47.5 70.5 Q50 72.5 52.5 70.5" stroke={ink} strokeWidth="1.6" fill="none" strokeLinecap="round" />;
}

function Cheeks() {
  return (
    <>
      <circle cx="31" cy="65.5" r="4.4" fill="#F5A9BC" opacity="0.75" />
      <circle cx="69" cy="65.5" r="4.4" fill="#F5A9BC" opacity="0.75" />
    </>
  );
}

function Ears({ s }: { s: Quad }) {
  const inner = s.inner ?? s.belly;
  // 第4案: 当院のチワワと同じく、耳を少し内側・下へ寄せて頭に付ける（離れて見えないように）
  const tilt = s.ear === "fold" ? ["translate(1 2)", "translate(-1 2)"] : ["translate(6 3) rotate(8 32 36)", "translate(-6 3) rotate(-8 68 36)"];
  const both = (d: string, fill: string, stroke = true) => (
    <>
      <path d={d} transform={tilt[0]} fill={fill} stroke={stroke ? s.line : "none"} strokeWidth="1.5" strokeLinejoin="round" />
      <path d={mirrorX(d)} transform={tilt[1]} fill={fill} stroke={stroke ? s.line : "none"} strokeWidth="1.5" strokeLinejoin="round" />
    </>
  );
  switch (s.ear) {
    case "pointyBig":
      return <g className="bc-ears">{both("M25 44 Q17 18 29 13 Q40 20 41 35 Z", s.base)}{both("M28 39 Q24 22 30 18 Q36 24 37 33 Z", inner, false)}</g>;
    case "pointy":
      return <g className="bc-ears">{both("M28 44 L24 20 Q36 24 42 36 Z", s.base)}{both("M30 40 L27.5 27 Q35 30 38.5 36 Z", inner, false)}</g>;
    case "corgi":
      // 第3案: 大きくて先の丸い耳（チワワに寄せる）
      return <g className="bc-ears">{both("M26 45 Q18 24 24 16 Q30 12 37 22 Q42 30 43 37 Z", s.base)}{both("M29 40 Q24 26 27 20 Q31 18 35 25 Q38 31 38.5 36 Z", inner, false)}</g>;
    case "shiba":
      // 第3案: 小さめで先の丸い三角の耳
      return <g className="bc-ears">{both("M28 44 Q25 30 28 24 Q31 21 36 26 Q41 31 43 38 Z", s.base)}{both("M30.5 40 Q29 31 30.5 28 Q33 27 36 30.5 Q38.5 34 39 37 Z", inner, false)}</g>;
    case "fold":
      return <g className="bc-ears">{both("M28 42 Q27 31 38 33 Q36 40 31 44 Z", s.base)}</g>;
    case "curly":
      return (
        <g className="bc-ears" fill={s.base} stroke={s.line} strokeWidth="1">
          {[0, 1].map((i) => {
            const x = i ? 76 : 24;
            return (
              <g key={i}>
                {[[0, 52], [-2, 60], [1, 67], [-1, 74]].map(([dx, y], k) => (
                  <circle key={k} cx={x + (i ? -dx : dx)} cy={y} r="6.2" />
                ))}
              </g>
            );
          })}
        </g>
      );
    case "sheep":
      return (
        <g className="bc-ears">
          <ellipse cx="22" cy="58" rx="8" ry="4.2" fill={s.base} stroke={s.line} strokeWidth="1.3" transform="rotate(-18 22 58)" />
          <ellipse cx="78" cy="58" rx="8" ry="4.2" fill={s.base} stroke={s.line} strokeWidth="1.3" transform="rotate(18 78 58)" />
          <ellipse cx="22.5" cy="58" rx="4.5" ry="2" fill={inner} transform="rotate(-18 22.5 58)" />
          <ellipse cx="77.5" cy="58" rx="4.5" ry="2" fill={inner} transform="rotate(18 77.5 58)" />
        </g>
      );
    case "round":
      return (
        <g className="bc-ears">
          {[31, 69].map((x) => (
            <g key={x}>
              <circle cx={x} cy="43" r="8.5" fill={s.pattern === "panda" ? (s.patternColor ?? INK) : s.base} stroke={s.pattern === "panda" ? "none" : s.line} strokeWidth="1.5" />
              {s.pattern !== "panda" && <circle cx={x} cy="43" r="4.5" fill={inner} />}
            </g>
          ))}
        </g>
      );
    case "tiny":
      return (
        <g className="bc-ears">
          {[28, 72].map((x) => (
            <ellipse key={x} cx={x} cy="47" rx="5" ry="4.2" fill={s.line} />
          ))}
        </g>
      );
    case "long":
      return (
        <g className="bc-ears">
          {[40, 60].map((x, i) => (
            <g key={x} transform={`rotate(${i ? 7 : -7} ${x} 40)`}>
              <ellipse cx={x} cy="24" rx="7.5" ry="19" fill={s.base} stroke={s.line} strokeWidth="1.5" />
              <ellipse cx={x} cy="26" rx="3.4" ry="12.5" fill={inner} />
            </g>
          ))}
        </g>
      );
    case "flop":
      return (
        <>
          <ellipse cx="25" cy="52" rx="8.5" ry="16" fill={s.line} transform="rotate(16 25 52)" />
          <ellipse cx="75" cy="52" rx="8.5" ry="16" fill={s.line} transform="rotate(-16 75 52)" />
        </>
      );
    case "goldenFlop":
      return (
        <>
          {[0, 1].map((i) => {
            const d = "M31 42 Q18 42 18 56 Q18 68 26 68 Q30 66 30 60 Q31 52 35 46 Z";
            return <path key={i} d={i ? mirrorX(d) : d} fill="#DDA45E" stroke="#C98D47" strokeWidth="1.4" strokeLinejoin="round" />;
          })}
        </>
      );
  }
}

function Tail({ s }: { s: Quad }) {
  const st = { transformOrigin: "64px 112px" } as React.CSSProperties;
  switch (s.tail) {
    case "thinCurl":
      return <g className="bc-tail" style={st}><path d="M64 112 Q80 114 82 102 Q83 93 75 95" stroke={s.base} strokeWidth="5" fill="none" strokeLinecap="round" /></g>;
    case "plume":
      // 第3案: ふさふさで、くるんと上を向いたしっぽ（チワワのしっぽの形をふわふわに）
      return (
        <g className="bc-tail" style={st}>
          <path d="M64 112 Q80 114 83 102 Q85 93 77 94" stroke="#E2AE68" strokeWidth="10" fill="none" strokeLinecap="round" />
          <path d="M64 112 Q79 113 81.5 102 Q83 95 77.5 95.5" stroke="#F6D6A2" strokeWidth="4.5" fill="none" strokeLinecap="round" />
        </g>
      );
    case "curlBack":
      return (
        <g className="bc-tail" style={{ transformOrigin: "66px 104px" }}>
          <path d="M64 106 Q82 104 81 91 Q80 82 71 85 Q66 88 70 93" stroke={s.base} strokeWidth="7" fill="none" strokeLinecap="round" />
          <path d="M71 89 Q74 87 76 90" stroke={s.belly} strokeWidth="3" fill="none" strokeLinecap="round" />
        </g>
      );
    case "stub":
      return <g className="bc-tail" style={{ transformOrigin: "66px 114px" }}><ellipse cx="70" cy="113" rx="5" ry="4" fill={s.base} stroke={s.line} strokeWidth="1.3" /></g>;
    case "cat":
      return <g className="bc-tail" style={st}><path d="M64 116 Q86 118 85 100 Q84 92 79 94" stroke={s.base} strokeWidth="5.5" fill="none" strokeLinecap="round" /></g>;
    case "catFluffy":
      return <g className="bc-tail" style={st}><path d="M64 116 Q88 118 86 98 Q85 90 79 93" stroke={s.pattern === "point" ? (s.patternColor ?? s.line) : s.base} strokeWidth="8.5" fill="none" strokeLinecap="round" /></g>;
    case "pom":
      return (
        <g className="bc-tail" style={{ transformOrigin: "66px 114px" }}>
          <path d="M64 114 Q74 112 77 104" stroke={s.base} strokeWidth="3.5" fill="none" strokeLinecap="round" />
          {[[78, 100], [82, 103], [80, 97], [75, 98]].map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r="4" fill={s.base} stroke={s.line} strokeWidth="0.8" />
          ))}
        </g>
      );
    case "puff":
      return <g className="bc-tail" style={{ transformOrigin: "70px 118px" }}><circle cx="71" cy="117" r="5.5" fill={s.belly} stroke={s.line} strokeWidth="1.2" /></g>;
    case "spikes":
      return null;
    case "corgiFluffy":
      // 第144便: ふさふさで、先が白いしっぽ（上に向かってふわっと）
      return (
        <g className="bc-tail" style={{ transformOrigin: "64px 114px" }}>
          <path d="M62 115 Q82 116 86 100 Q88 90 81 89" stroke={s.base} strokeWidth="13" fill="none" strokeLinecap="round" />
          <path d="M85.5 98 Q87.5 91 81.5 89.5" stroke="#FFF7EE" strokeWidth="10" fill="none" strokeLinecap="round" />
          <path d="M66 111 Q78 110 82 102" stroke={s.line} strokeWidth="1" fill="none" strokeLinecap="round" opacity="0.5" />
        </g>
      );
    case "otter":
      return <g className="bc-tail" style={{ transformOrigin: "62px 118px" }}><path d="M60 119 Q80 122 88 110 Q90 106 86 106 Q80 114 62 113 Z" fill={s.line} /></g>;
  }
}

function Quadruped({ s, mood }: { s: Quad; mood: BodyMood }) {
  const legH = s.shortLegs ? 8 : 13;
  const legY = s.shortLegs ? 115 : 110;
  const pc = s.patternColor ?? s.line;
  return (
    <>
      <Tail s={s} />
      {/* からだ（おすわり） */}
      <g className="bc-body">
        {s.pattern === "poodle" && (
          <g fill={s.base} stroke={s.line} strokeWidth="0.9">
            {[[36, 92], [50, 89], [64, 92], [33, 104], [67, 104]].map(([x, y], i) => (
              <circle key={i} cx={x} cy={y} r="6.5" />
            ))}
          </g>
        )}
        {s.pattern === "hedgehog" && (
          <path d="M28 112 L24 100 L32 102 L32 90 L40 96 L44 84 L50 94 L56 84 L60 96 L68 90 L68 102 L76 100 L72 112 Z" fill={pc} stroke={pc} strokeWidth="4" strokeLinejoin="round" />
        )}
        <ellipse cx={s.round ? 29 : 32.5} cy="115" rx={s.round ? 11 : 9.5} ry="10" fill={s.base} stroke={s.line} strokeWidth="1.5" />
        <ellipse cx={s.round ? 71 : 67.5} cy="115" rx={s.round ? 11 : 9.5} ry="10" fill={s.base} stroke={s.line} strokeWidth="1.5" />
        <path d={s.round ? "M26 106 Q26 86 50 86 Q74 86 74 106 Q74 125 50 125 Q26 125 26 106 Z" : "M32 108 Q32 90 50 90 Q68 90 68 108 Q68 124 50 124 Q32 124 32 108 Z"} fill={s.base} stroke={s.line} strokeWidth="1.5" />
        {/* 首（頭と体をなめらかにつなぐ・なで肩） */}
        <path d="M39 76 Q39 88 33.5 99 Q50 95 66.5 99 Q61 88 61 76 Z" fill={s.base} />
        <path d="M39 80 Q38.6 89 33.5 99 M61 80 Q61.4 89 66.5 99" stroke={s.line} strokeWidth="1.5" fill="none" strokeLinecap="round" />
        <path d={s.fluffy ? "M50 83 Q59 86 58 98 Q60 104 57 107 Q58 111 50 113 Q42 111 43 107 Q40 104 42 98 Q41 86 50 83 Z" : "M50 84 Q56 86 57 97 Q57 108 50 112 Q43 108 43 97 Q44 86 50 84 Z"} fill={s.belly} />
        {s.pattern === "panda" && (
          <>
            <ellipse cx="29" cy="115" rx="11" ry="10" fill={pc} />
            <ellipse cx="71" cy="115" rx="11" ry="10" fill={pc} />
            {/* 黒い腕（肩から前足へ） */}
            <ellipse cx="34" cy="102" rx="6" ry="12" fill={pc} transform="rotate(18 34 102)" />
            <ellipse cx="66" cy="102" rx="6" ry="12" fill={pc} transform="rotate(-18 66 102)" />
          </>
        )}
        <ellipse cx="28" cy="124" rx="6.5" ry="3.4" fill={s.pattern === "panda" ? pc : s.belly} />
        <ellipse cx="72" cy="124" rx="6.5" ry="3.4" fill={s.pattern === "panda" ? pc : s.belly} />
        {[41.5, 51].map((x) => (
          <g key={x}>
            <rect x={x} y={legY} width="7.5" height={legH} rx="3.75" fill={s.pattern === "panda" ? pc : s.base} stroke={s.line} strokeWidth="1.3" />
            <ellipse cx={x + 3.7} cy={legY + legH + 0.5} rx="4.6" ry="2.8" fill={s.pattern === "panda" ? pc : s.belly} />
          </g>
        ))}
        {/* ひつじ：もこもこの毛（体の上に重ねる・足と顔は出す） */}
        {s.pattern === "wool" && (
          <g fill={pc} stroke={s.line} strokeWidth="0.9" strokeOpacity="0.55">
            {[[36, 94], [50, 91], [64, 94], [30, 105], [70, 105], [40, 104], [60, 104], [50, 102], [30, 116], [70, 116], [42, 114], [58, 114]].map(([x, y], i) => (
              <circle key={i} cx={x} cy={y} r="8" />
            ))}
          </g>
        )}
        {s.pattern === "scarf" && <path d="M38 84 Q50 91 62 84 L62.5 88.5 Q50 95.5 37.5 88.5 Z" fill={pc} />}
        {s.collar && (
          <>
            <path d="M39 84 Q50 90 61 84 L61.3 87.5 Q50 93.5 38.7 87.5 Z" fill={s.collar} />
            <circle cx="50" cy="93" r="3" fill="#E8C35A" stroke="#C9A23C" strokeWidth="0.8" />
          </>
        )}
      </g>
      {/* 頭（ときどき首をかしげる） */}
      <g className="bc-head" style={{ transformOrigin: "50px 84px" }}>
        <Ears s={s} />
        <ellipse cx="50" cy="62" rx={s.whiskers ? 29 : 28} ry="25" fill={s.base} stroke={s.line} strokeWidth="1.5" />
        {s.fluffy && s.pattern !== "poodle" && <path d="M40 38 Q44 33 47 38 Q50 32 53 38 Q56 33 60 38" stroke={s.line} strokeWidth="1.6" fill="none" strokeLinecap="round" />}
        {(s.pattern === "poodle" || s.pattern === "wool") && (
          <g fill={s.pattern === "wool" ? pc : s.base} stroke={s.line} strokeWidth="1">
            {[[38, 41], [46, 36], [54, 36], [62, 41], [50, 42]].map(([x, y], i) => (
              <circle key={i} cx={x} cy={y} r={s.pattern === "wool" ? 7.5 : 6.5} />
            ))}
          </g>
        )}
        {s.pattern === "tabby" && (
          <>
            <path d="M43 40 Q44 45 43.5 48 M50 38.5 L50 47 M57 40 Q56 45 56.5 48" stroke={pc} strokeWidth="2.4" fill="none" strokeLinecap="round" />
            <path d="M22.5 58 Q27 59 30 61 M22.5 64 Q27 64 30 66 M77.5 58 Q73 59 70 61 M77.5 64 Q73 64 70 66" stroke={pc} strokeWidth="1.8" fill="none" strokeLinecap="round" />
          </>
        )}
        {s.pattern === "blaze" && <path d="M50 38 Q46 52 41 64 Q50 78 59 64 Q54 52 50 38 Z" fill={s.belly} />}
        {s.pattern === "urajiro" && (
          <>
            <ellipse cx="34" cy="68" rx="9" ry="7" fill={s.belly} />
            <ellipse cx="66" cy="68" rx="9" ry="7" fill={s.belly} />
            <ellipse cx="41" cy="51" rx="3" ry="1.8" fill={s.belly} />
            <ellipse cx="59" cy="51" rx="3" ry="1.8" fill={s.belly} />
          </>
        )}
        {s.pattern === "point" && <path d="M50 52 Q34 46 28 56 Q28 68 40 70 Q46 70 50 66 Q54 70 60 70 Q72 68 72 56 Q66 46 50 52 Z" fill={pc} opacity="0.55" />}
        {s.pattern === "panda" && (
          <>
            {/* 第4案: たれ目ぎみの小さめの模様で、やさしい顔に */}
            <ellipse cx="39.5" cy="61" rx="6.2" ry="7.6" fill={pc} transform="rotate(32 39.5 61)" />
            <ellipse cx="60.5" cy="61" rx="6.2" ry="7.6" fill={pc} transform="rotate(-32 60.5 61)" />
          </>
        )}
        {/* 第144便: ぬいぐるみのような口元（ふっくら・少し前に出た形） */}
        <ellipse cx="50" cy={s.snout ? 70 : 69} rx={s.snout ? 12 : s.ear === "goldenFlop" ? 11 : 8.5} ry={s.snout ? 9 : s.ear === "goldenFlop" ? 8.5 : 6.5} fill={s.belly} stroke={s.snout ? s.line : "none"} strokeWidth={s.snout ? 0.8 : 0} strokeOpacity="0.5" />
        <Eyes mood={mood} color={s.pattern === "panda" ? INK : s.eye} ink={s.ink} />
        <ellipse cx="50" cy="66.3" rx={s.whiskers ? 2.4 : s.snout ? 3.6 : 3} ry={s.whiskers ? 1.8 : s.snout ? 2.6 : 2.2} fill={s.whiskers ? "#E58FA3" : INK} />
        <Mouth mood={mood} ink={s.ink} />
        {s.whiskers && <path d="M20 62 L28 63 M20 68 L28 67 M80 62 L72 63 M80 68 L72 67" stroke={s.line} strokeWidth="1.2" strokeLinecap="round" />}
        <Cheeks />
      </g>
    </>
  );
}

function SpecialBody({ k, mood }: { k: Special["kind"]; mood: BodyMood }) {
  switch (k) {
    case "bird":
      return (
        <g className="bc-body">
          <path d="M62 104 L82 110 L80 100 Z" fill="#5FA4D6" />
          <ellipse cx="50" cy="86" rx="30" ry="32" fill="#8EC8EE" stroke="#6BAEDC" strokeWidth="1.5" />
          <ellipse cx="50" cy="98" rx="17" ry="17" fill="#F7F3E8" />
          <g className="bc-wing bc-wing-l" style={{ transformOrigin: "26px 86px" }}><path d="M26 82 Q8 86 12 104 Q22 100 28 96 Z" fill="#6BAEDC" /></g>
          <g className="bc-wing bc-wing-r" style={{ transformOrigin: "74px 86px" }}><path d="M74 82 Q92 86 88 104 Q78 100 72 96 Z" fill="#6BAEDC" /></g>
          <path d="M44 56 Q50 46 56 56 Q53 52 50 53 Q47 52 44 56 Z" fill="#6BAEDC" />
          <g className="bc-head" style={{ transformOrigin: "50px 90px" }}>
            <Eyes mood={mood} y={74} dx={9} />
            {/* 第4案: まるいくちばしで、やさしい表情に */}
            <path d="M46.5 80 Q50 78.6 53.5 80 Q51.5 84.5 50 84.8 Q48.5 84.5 46.5 80 Z" fill="#F2B25C" />
            <circle cx="35" cy="82" r="4" fill="#F5A9BC" opacity="0.7" />
            <circle cx="65" cy="82" r="4" fill="#F5A9BC" opacity="0.7" />
          </g>
          <path d="M43 117 L43 124 M47 117 L47 124 M53 117 L53 124 M57 117 L57 124" stroke="#E8A656" strokeWidth="2" strokeLinecap="round" />
        </g>
      );
    case "sheep": {
      // 第146便: ひと目でひつじ。まっしろな もこもこの毛（頭の上・首・体）＋ベージュの顔＋垂れた耳＋こげ茶のひづめ
      const W = "#FFFFFF";
      const WL = "#E4DED6";
      // 第147便: 線を薄く・頭を大きめに・足が見えるように（ぬいぐるみのように）
      const cloud = (pts: number[][], r: number) => pts.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={r} fill={W} stroke={WL} strokeWidth="1" strokeOpacity="0.8" />);
      return (
        <g className="bc-body">
          {/* しっぽ（小さなもこもこ） */}
          <g className="bc-tail" style={{ transformOrigin: "72px 114px" }}>{cloud([[76, 113]], 5)}</g>
          {/* 足とひづめ */}
          {[34, 44, 56, 66].map((x) => (
            <g key={x}>
              <rect x={x - 3.2} y="110" width="6.4" height="13" rx="3" fill="#E7D3B8" />
              <ellipse cx={x} cy="123" rx="3.8" ry="2.6" fill="#7A5E4C" />
            </g>
          ))}
          {/* もこもこの体 */}
          {cloud([[31, 100], [40, 93], [50, 91], [60, 93], [69, 100], [29, 109], [71, 109], [40, 111], [50, 112], [60, 111]], 8.5)}
          <ellipse cx="50" cy="102" rx="19" ry="10" fill={W} />
          <g className="bc-head" style={{ transformOrigin: "50px 92px" }}>
           <g transform="translate(50 64) scale(1.12) translate(-50 -64)">
            {/* 垂れた耳 */}
            <ellipse cx="24" cy="62" rx="9" ry="4.6" fill="#E2C6A4" transform="rotate(28 24 62)" />
            <ellipse cx="76" cy="62" rx="9" ry="4.6" fill="#E2C6A4" transform="rotate(-28 76 62)" />
            <ellipse cx="25" cy="62.5" rx="5" ry="2.2" fill="#F2C2C2" transform="rotate(28 25 62.5)" />
            <ellipse cx="75" cy="62.5" rx="5" ry="2.2" fill="#F2C2C2" transform="rotate(-28 75 62.5)" />
            {/* ベージュの顔（たまご形） */}
            <ellipse cx="50" cy="66" rx="21" ry="20" fill="#EBD3B3" stroke="#D2B48F" strokeWidth="1.2" />
            {/* 頭の上の もこもこ前髪 */}
            {cloud([[36, 50], [43, 44], [50, 42], [57, 44], [64, 50], [50, 50], [42, 52], [58, 52]], 7.5)}
            <Eyes mood={mood} y={64} dx={8.5} />
            <ellipse cx="50" cy="73" rx="8" ry="5.5" fill="#F4E4CE" />
            <path d="M47.5 71.5 Q50 73.5 52.5 71.5" stroke="#7A5E4C" strokeWidth="1.6" fill="none" strokeLinecap="round" />
            <path d={mood === "happy" ? "M47 75.5 Q50 79 53 75.5" : "M48 76 Q50 77.5 52 76"} stroke="#7A5E4C" strokeWidth="1.3" fill="none" strokeLinecap="round" />
            <circle cx="35" cy="72" r="4.2" fill="#F5A9BC" opacity="0.85" />
            <circle cx="65" cy="72" r="4.2" fill="#F5A9BC" opacity="0.85" />
           </g>
          </g>
        </g>
      );
    }
    case "poodle": {
      // 第146便: ひと目でトイプードル（テディベアカット）。赤茶のくるくるの毛・まるい顔・大きな頭のぽんぽん・長いくるくるの耳・足先とお尻のぽんぽん
      // 第147便: やわらかいアプリコット・線は薄く・頭を大きめに（ぬいぐるみのように）
      const C = "#DDA77A";
      const CL = "#C48A5C";
      const CH = "#EBC29C";
      const curl = (pts: number[][], r: number, fill = C) => pts.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={r} fill={fill} stroke={CL} strokeWidth="0.8" strokeOpacity="0.45" />);
      return (
        <g className="bc-body">
          <g className="bc-tail" style={{ transformOrigin: "68px 112px" }}>
            <path d="M64 114 Q72 112 76 104" stroke={C} strokeWidth="4" fill="none" strokeLinecap="round" />
            {curl([[78, 100], [82, 97], [77, 95], [81, 103]], 4.2, CH)}
          </g>
          {/* 体（くるくるの毛） */}
          {curl([[33, 112], [67, 112], [36, 101], [64, 101], [42, 94], [58, 94], [50, 92]], 8)}
          <path d="M34 108 Q34 92 50 92 Q66 92 66 108 Q66 122 50 122 Q34 122 34 108 Z" fill={C} />
          {/* 前足と足先のぽんぽん */}
          {[44, 56].map((x) => (
            <g key={x}>
              <rect x={x - 3.4} y="108" width="6.8" height="13" rx="3.4" fill={C} stroke={CL} strokeWidth="0.9" />
              {curl([[x, 121.5]], 4.4, CH)}
            </g>
          ))}
          {curl([[28, 121], [72, 121]], 5, CH)}
          <g className="bc-head" style={{ transformOrigin: "50px 90px" }}>
           <g transform="translate(50 66) scale(1.12) translate(-50 -66)">
            {/* 長いくるくるの耳 */}
            {curl([[23, 58], [21, 66], [23, 74], [77, 58], [79, 66], [77, 74]], 6.5)}
            {/* まるい顔（テディベアカット） */}
            {curl([[30, 56], [32, 70], [70, 56], [68, 70], [40, 46], [60, 46], [50, 79], [38, 78], [62, 78]], 8)}
            <ellipse cx="50" cy="64" rx="22" ry="19" fill={C} />
            {/* 頭のぽんぽん */}
            {curl([[40, 40], [50, 36], [60, 40], [45, 44], [55, 44]], 7.5, CH)}
            <Eyes mood={mood} y={63} dx={9} />
            <ellipse cx="50" cy="71.5" rx="9" ry="6.8" fill="#F4D8BC" />
            <ellipse cx="50" cy="69" rx="3.2" ry="2.4" fill="#5A4034" />
            <Mouth mood={mood} />
            <circle cx="34" cy="71" r="4.2" fill="#F5A9BC" opacity="0.85" />
            <circle cx="66" cy="71" r="4.2" fill="#F5A9BC" opacity="0.85" />
           </g>
          </g>
        </g>
      );
    }
    case "chick":
      return (
        <g className="bc-body">
          <ellipse cx="50" cy="88" rx="30" ry="30" fill="#FBE7A9" stroke="#EAD188" strokeWidth="1.5" />
          <g className="bc-wing bc-wing-l" style={{ transformOrigin: "24px 92px" }}><path d="M24 88 Q12 94 18 106 Q24 100 28 98 Z" fill="#F6D98A" /></g>
          <g className="bc-wing bc-wing-r" style={{ transformOrigin: "76px 92px" }}><path d="M76 88 Q88 94 82 106 Q76 100 72 98 Z" fill="#F6D98A" /></g>
          <path d="M46 58 Q50 50 54 58" stroke="#EAD188" strokeWidth="2" fill="none" strokeLinecap="round" />
          <g className="bc-head" style={{ transformOrigin: "50px 92px" }}>
            <Eyes mood={mood} y={80} dx={9} />
            <path d="M46 86 L54 86 L50 91 Z" fill="#F2A65A" />
            <circle cx="35" cy="88" r="4" fill="#F5A9BC" opacity="0.7" />
            <circle cx="65" cy="88" r="4" fill="#F5A9BC" opacity="0.7" />
          </g>
          <path d="M44 117 L44 124 M56 117 L56 124" stroke="#E8A656" strokeWidth="2.2" strokeLinecap="round" />
        </g>
      );
    case "penguin":
      // 第142便: まるまる・やさしい紺と白・小さなくちばし・頭のはね・大きなほっぺ
      return (
        <g className="bc-waddle" style={{ transformOrigin: "50px 124px" }}>
          <ellipse cx="41" cy="122.5" rx="7" ry="3.4" fill="#F0B45E" />
          <ellipse cx="59" cy="122.5" rx="7" ry="3.4" fill="#F0B45E" />
          <path d="M47 50 Q50 42 53 50" stroke="#55698A" strokeWidth="2.4" fill="none" strokeLinecap="round" />
          <ellipse cx="50" cy="86" rx="33" ry="35" fill="#5B6F90" stroke="#4C5F7E" strokeWidth="1.5" />
          <path d="M50 67 Q38 57 31 65 Q26 73 32 81 Q30 93 32 102 Q38 118 50 119 Q62 118 68 102 Q70 93 68 81 Q74 73 69 65 Q62 57 50 67 Z" fill="#FFFDF9" />
          <g className="bc-wing bc-wing-l" style={{ transformOrigin: "20px 86px" }}>
            <path d="M19 80 Q11 92 14 104 Q21 101 23 94 Z" fill="#788CAB" />
          </g>
          <g className="bc-wing bc-wing-r" style={{ transformOrigin: "80px 86px" }}>
            <path d="M81 80 Q89 92 86 104 Q79 101 77 94 Z" fill="#788CAB" />
          </g>
          <g className="bc-head" style={{ transformOrigin: "50px 98px" }}>
            <Eyes mood={mood} y={72} dx={9} />
            <path d="M47.5 77.5 Q50 76.5 52.5 77.5 Q51 81 50 81.2 Q49 81 47.5 77.5 Z" fill="#F0B45E" />
            <circle cx="36" cy="80" r="4.8" fill="#F7A8BB" opacity="0.85" />
            <circle cx="64" cy="80" r="4.8" fill="#F7A8BB" opacity="0.85" />
          </g>
        </g>
      );
    case "dolphin":
      // 第4案: おすわりした、やさしい水色のイルカ（くちばし・背びれ・ひれ）
      return (
        <g className="bc-body">
          <g className="bc-tail" style={{ transformOrigin: "70px 116px" }}>
            <path d="M68 116 Q80 116 84 108 Q86 104 90 106 Q88 110 90 114 Q86 115 84 113 Q78 121 68 121 Z" fill="#7FA9CB" />
          </g>
          <path d="M48 52 Q53 41 60 41 Q56 47 57 54 Z" fill="#7FA9CB" />
          <ellipse cx="50" cy="88" rx="30" ry="34" fill="#9CC3E0" stroke="#7FA9CB" strokeWidth="1.5" />
          <ellipse cx="50" cy="104" rx="19" ry="16" fill="#EEF6FB" />
          <g className="bc-wing bc-wing-l" style={{ transformOrigin: "24px 92px" }}><path d="M22 88 Q13 96 16 106 Q22 102 25 96 Z" fill="#7FA9CB" /></g>
          <g className="bc-wing bc-wing-r" style={{ transformOrigin: "76px 92px" }}><path d="M78 88 Q87 96 84 106 Q78 102 75 96 Z" fill="#7FA9CB" /></g>
          <ellipse cx="41" cy="122" rx="7" ry="3" fill="#7FA9CB" />
          <ellipse cx="59" cy="122" rx="7" ry="3" fill="#7FA9CB" />
          <g className="bc-head" style={{ transformOrigin: "50px 100px" }}>
            <Eyes mood={mood} y={76} dx={10} />
            <ellipse cx="50" cy="88" rx="9" ry="5.5" fill="#B9D7EC" stroke="#7FA9CB" strokeWidth="1.2" />
            <path d={mood === "happy" ? "M44.5 88.5 Q50 94 55.5 88.5" : "M45 89 Q50 92.5 55 89"} stroke={INK} strokeWidth="1.5" fill="none" strokeLinecap="round" />
            <circle cx="35" cy="84" r="4.2" fill="#F5A9BC" opacity="0.85" />
            <circle cx="65" cy="84" r="4.2" fill="#F5A9BC" opacity="0.85" />
          </g>
        </g>
      );
    case "seaOtter":
      // 第143便: ほかの動物と同じおすわりの形。まっしろな顔・小さな耳・おなかの前で貝を両手で持つ
      return (
        <g className="bc-float" style={{ transformOrigin: "50px 124px" }}>
          <g className="bc-tail" style={{ transformOrigin: "64px 118px" }}>
            <path d="M62 120 Q78 124 84 116 Q86 112 82 111 Q76 117 64 115 Z" fill="#8E6E52" />
          </g>
          <ellipse cx="32.5" cy="115" rx="9.5" ry="10" fill="#A88563" stroke="#8E6E52" strokeWidth="1.5" />
          <ellipse cx="67.5" cy="115" rx="9.5" ry="10" fill="#A88563" stroke="#8E6E52" strokeWidth="1.5" />
          <path d="M32 108 Q32 90 50 90 Q68 90 68 108 Q68 124 50 124 Q32 124 32 108 Z" fill="#A88563" stroke="#8E6E52" strokeWidth="1.5" />
          <path d="M39 76 Q39 88 33.5 99 Q50 95 66.5 99 Q61 88 61 76 Z" fill="#C8AC8C" />
          <ellipse cx="28" cy="124" rx="6.5" ry="3.4" fill="#8E6E52" />
          <ellipse cx="72" cy="124" rx="6.5" ry="3.4" fill="#8E6E52" />
          <g className="bc-shell" style={{ transformOrigin: "50px 104px" }}>
            <path d="M42 108 Q50 95 58 108 Z" fill="#F6CFC8" stroke="#E4A9A0" strokeWidth="1" />
            <path d="M46.5 107 L48.5 100.5 M50 107 L50 99.5 M53.5 107 L51.5 100.5" stroke="#E4A9A0" strokeWidth="0.8" />
            <ellipse cx="41.5" cy="105" rx="4.6" ry="3.8" fill="#8E6E52" />
            <ellipse cx="58.5" cy="105" rx="4.6" ry="3.8" fill="#8E6E52" />
          </g>
          <g className="bc-head" style={{ transformOrigin: "50px 84px" }}>
            <ellipse cx="27" cy="55" rx="4.2" ry="3.6" fill="#B9987A" />
            <ellipse cx="73" cy="55" rx="4.2" ry="3.6" fill="#B9987A" />
            <ellipse cx="50" cy="62" rx="28" ry="25" fill="#EFE3D3" stroke="#CDB69C" strokeWidth="1.5" />
            <ellipse cx="50" cy="70" rx="9.5" ry="7" fill="#FFFBF5" />
            <Eyes mood={mood} />
            <ellipse cx="50" cy="66.3" rx="3" ry="2.2" fill={INK} />
            <Mouth mood={mood} />
            <path d="M38 69 L30 67.5 M38 72 L30 73 M62 69 L70 67.5 M62 72 L70 73" stroke="#B9A48C" strokeWidth="1" strokeLinecap="round" />
            <Cheeks />
          </g>
        </g>
      );

  }
}

/** 全身のキャラクター（横 size px・縦は 1.28 倍） */
export function BodyCharacter({ id, mood = "idle", size = 96 }: { id: string; mood?: BodyMood; size?: number }) {
  const s = BODY_SPECS[id];
  if (!s) return null;
  return (
    <span className={`bc-root bc-${mood} bc-k-${s.kind} bc-id-${id}`} role="img" aria-label={s.label} style={{ display: "inline-block", width: size, height: Math.round(size * 1.28) }}>
      <svg viewBox="0 0 100 128" width="100%" height="100%" overflow="visible">
        <g className="bc-all" style={{ transformOrigin: "50px 124px" }}>
          {s.kind === "quad" ? <Quadruped s={s} mood={mood} /> : <SpecialBody k={s.kind} mood={mood} />}
        </g>
        {mood === "happy" && (
          <g className="bc-hearts" fill="#E7849A">
            <path d="M18 30 C14 26 10 29 12 33 L18 39 L24 33 C26 29 22 26 18 30 Z" />
            <path d="M84 24 C81 21 78 23 79.5 26 L84 30.5 L88.5 26 C90 23 87 21 84 24 Z" />
          </g>
        )}
        {mood === "sleep" && (
          <g className="bc-zz" fill="#8A93A6" fontSize="11" fontWeight="700">
            <text x="74" y="36">z</text>
            <text x="82" y="26" fontSize="8">z</text>
          </g>
        )}
      </svg>
    </span>
  );
}

/** 動きの決まり（全体で1回読み込む）。動きを控える設定の端末では止める */
/** 動きの決まりは globals.css（第141便「全身キャラクター」）。動きを控える設定の端末では止める */

