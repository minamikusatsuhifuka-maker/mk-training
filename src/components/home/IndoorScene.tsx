// 第74便: 当院のチワワのおうち（室内）。夜・雨・雪・寒い日・お昼寝のときは、ここで過ごす
// 第75便: 冬は暖炉（ゆらめく炎）・木の床・ラグ・あたたかい照明・ベッド・クッション・窓。窓の外は、実際の時間帯と天気（取れていないときは天気の演出なし）
import { moonAge, moonPath } from "@/lib/moon";
import type { DayPhase } from "@/lib/day-phase";
import type { SkyKind } from "@/lib/use-weather";
import type { GardenSeason } from "@/components/home/GardenScene";
import { QualityWorldWall } from "@/components/home/QualityWorldWall";

/** 第78便: 景色の上に余白ができたときの色（壁の色） */
export function indoorTopColor(phase: DayPhase, lightsOut: boolean): string {
  // 第79便: 舞台の上はいつも天井（余白が出ても天井の色）
  if (lightsOut) return "#2F2F38";
  if (phase === "night") return "#CDBFAE";
  return phase === "evening" ? "#E3D3BD" : "#EEE5D7";
}

export function IndoorScene({
  phase,
  sky,
  season,
  cold,
  lightsOut = false,
}: {
  /** 第76便: 21時〜朝5時は消灯（照明を消して、暖炉の明かりだけ） */
  lightsOut?: boolean;
  phase: DayPhase;
  sky: SkyKind | null;
  season: GardenSeason;
  cold: boolean;
}) {
  const night = phase === "night";
  const grey = sky === "cloudy" || sky === "rain" || sky === "snow";
  const [skyTop, skyBottom] = night
    ? grey ? ["#2E3546", "#3A4255"] : ["#1F2A47", "#38466A"]
    : grey
      ? ["#C8CED6", "#DDE1E6"]
      : phase === "morning"
        ? ["#BFD7EA", "#F8DCC0"]
        : phase === "evening"
          ? ["#B9A3C4", "#F4B48E"]
          : ["#9CC8E6", "#DCEEF7"];
  const showSun = sky === "clear" || sky === null;
  const moon = moonPath(moonAge(new Date()), 118, 52, 8);
  const lampOn = (night || phase === "evening") && !lightsOut;
  const fireLit = cold || night || sky === "snow" || season === "winter" || season === "xmas" || season === "newyear";
  return (
    <svg viewBox="0 -70 400 260" preserveAspectRatio="xMidYMax slice" className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true">
      {/* 第79便: 天井・壁・腰壁・床（奥行き） */}
      <defs>
        <linearGradient id="wallG" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={lampOn ? "#EFE2CE" : "#F7F0E4"} />
          <stop offset="1" stopColor={lampOn ? "#E6D4BC" : "#EFE5D6"} />
        </linearGradient>
        <linearGradient id="floorG" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#BE9C78" />
          <stop offset="1" stopColor="#D2B48F" />
        </linearGradient>
        <clipPath id="fpClip">
          <rect x="158" y="76" width="84" height="70" />
        </clipPath>
      </defs>
      <rect x="0" y="-70" width="400" height="216" fill="url(#wallG)" />
      {/* 天井と廻り縁 */}
      <rect x="0" y="-70" width="400" height="7" fill={lampOn ? "#E3D3BD" : "#EEE5D7"} />
      <rect x="0" y="-63" width="400" height="2.5" fill="#D8C6AE" />
      {/* 天井の照明（天井に付いた小さな照明） */}
      <path d="M186 -60.5 Q200 -50 214 -60.5 Z" fill={lampOn ? "#FFF1CF" : "#F6EFE4"} stroke="#D8C6AE" strokeWidth="0.8" />
      {lampOn && <ellipse cx="200" cy="-40" rx="70" ry="28" fill="#FFE7B0" opacity="0.22" />}
      {/* 腰壁（セージグリーン） */}
      <rect x="0" y="104" width="400" height="42" fill="#C9D3C3" />
      <rect x="0" y="102" width="400" height="3" fill="#B4C0AE" />
      {[20, 70, 120, 280, 330, 380].map((x) => (
        <rect key={x} x={x - 18} y="110" width="36" height="30" rx="1.5" fill="none" stroke="#B4C0AE" strokeWidth="1" />
      ))}
      {/* 床（手前に広がる板目で奥行き） */}
      <rect x="0" y="146" width="400" height="44" fill="url(#floorG)" />
      {[-200, -120, -40, 40, 120, 200, 280, 360, 440, 520, 600].map((x) => (
        <line key={x} x1={200 + (x - 200) * 0.55} y1="146" x2={x} y2="190" stroke="#AE8C68" strokeWidth="0.8" opacity="0.7" />
      ))}
      <line x1="0" y1="162" x2="400" y2="162" stroke="#AE8C68" strokeWidth="0.6" opacity="0.5" />
      <line x1="0" y1="178" x2="400" y2="178" stroke="#AE8C68" strokeWidth="0.6" opacity="0.5" />
      <rect x="0" y="143" width="400" height="4" fill="#A9876A" />

      {/* 窓（第78便: 外は実際の時間帯・天気・月齢。朝日・青空と雲・夕焼け・月と星・雨・雪） */}
      <g transform="translate(-4 -46)">
      <rect x="34" y="28" width="112" height="78" rx="4" fill="#FBF8F3" />
      <defs>
        <clipPath id="winClip">
          <rect x="40" y="34" width="100" height="66" />
        </clipPath>
        <linearGradient id="winSky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={skyTop} />
          <stop offset="1" stopColor={skyBottom} />
        </linearGradient>
      </defs>
      <g clipPath="url(#winClip)">
        <rect x="40" y="34" width="100" height="66" fill="url(#winSky)" />
        {/* 朝日・昼の太陽・夕日（晴れ・時々くもりのとき） */}
        {showSun && phase === "morning" && <circle cx="62" cy="82" r="9" fill="#F9D58A" opacity="0.95" />}
        {showSun && phase === "day" && <circle cx="120" cy="50" r="8" fill="#FBE7A6" />}
        {showSun && phase === "evening" && <circle cx="114" cy="94" r="11" fill="#F2A36B" opacity="0.95" />}
        {/* 晴れた夜：月（実際の月齢の形）と星 */}
        {night && sky !== "rain" && sky !== "snow" && sky !== "cloudy" && (
          <g>
            <circle cx="118" cy="52" r="8.5" fill="#46557A" opacity="0.55" />
            {moon && <path d={moon} fill="#F4EDC9" />}
            {[[52, 44], [70, 58], [90, 40], [60, 82], [98, 76], [80, 90], [132, 82]].map(([x, y], i) => (
              <circle key={i} cx={x} cy={y} r="1.1" fill="#FFF8DD" className="garden-twinkle" style={{ animationDelay: `${i * 0.3}s` }} />
            ))}
          </g>
        )}
        {/* 雲（昼は白い雲が少し・くもり・雨・雪は灰色の雲） */}
        {(phase === "day" || phase === "morning") && sky === "clear" && (
          <g fill="#FFFFFF" opacity="0.9">
            <ellipse cx="66" cy="54" rx="12" ry="4.5" />
            <ellipse cx="74" cy="51" rx="8" ry="4" />
          </g>
        )}
        {(sky === "cloudy" || sky === "rain" || sky === "snow") && (
          <g fill={night ? "#5A6378" : sky === "cloudy" ? "#EEF0F2" : "#C4C9D0"} opacity="0.95">
            <ellipse cx="58" cy="44" rx="18" ry="7" />
            <ellipse cx="72" cy="40" rx="12" ry="7" />
            <ellipse cx="112" cy="50" rx="20" ry="7" />
            <ellipse cx="124" cy="46" rx="11" ry="6" />
          </g>
        )}
        {sky === "rain" &&
          [48, 62, 76, 90, 104, 118, 132].map((x, i) => (
            <line key={x} x1={x} y1="56" x2={x - 4} y2="68" stroke="#8198AD" strokeWidth="1.2" className="indoor-rain" style={{ animationDelay: `${i * 0.15}s` }} />
          ))}
        {sky === "snow" &&
          [50, 66, 82, 98, 114, 130].map((x, i) => (
            <circle key={x} cx={x} cy="56" r="1.8" fill="#FFFFFF" className="indoor-snow" style={{ animationDelay: `${i * 0.4}s` }} />
          ))}
        {/* 遠くの山並み（昼・朝・夕） */}
        {!night && <path d="M40 100 L40 90 Q58 82 74 90 Q92 80 110 89 Q126 84 140 90 L140 100 Z" fill={phase === "evening" ? "#B98A84" : "#A9BBA8"} opacity="0.8" />}
      </g>
      <rect x="88" y="34" width="4" height="66" fill="#FBF8F3" />
      <rect x="40" y="65" width="100" height="4" fill="#FBF8F3" />
      {/* カーテン（レールから下がる） */}
      <rect x="18" y="20" width="144" height="3" rx="1.5" fill="#A9876A" />
      <path d="M30 23 Q40 70 28 112 L22 112 L22 23 Z" fill="#D8B7B3" />
      <path d="M150 23 Q140 70 152 112 L158 112 L158 23 Z" fill="#D8B7B3" />
      {/* 窓台と小さな鉢 */}
      <rect x="32" y="104" width="116" height="4" rx="1.5" fill="#E9DFD0" />
      <rect x="120" y="94" width="10" height="10" rx="2" fill="#C2A09B" />
      <path d="M125 94 C119 88 120 82 125 80 C130 82 131 88 125 94 Z" fill="#8FA88E" />
      </g>

      {/* 窓の下の低い本棚（暮らしの気配） */}
      <rect x="34" y="112" width="104" height="34" rx="2" fill="#B69676" />
      <rect x="38" y="116" width="96" height="12" fill="#8E7258" opacity="0.35" />
      <rect x="38" y="130" width="96" height="12" fill="#8E7258" opacity="0.35" />
      {[[40, "#C9B9A6"], [46, "#9FB1C2"], [52, "#C2A09B"], [58, "#A9BBA8"], [66, "#E3D7C6"], [72, "#B9A3C4"]].map(([x, c]) => (
        <rect key={x as number} x={x as number} y="117" width="5" height="11" rx="0.8" fill={c as string} />
      ))}
      <rect x="96" y="120" width="18" height="8" rx="1" fill="#F4EEE6" />
      {[[42, "#A9BBA8"], [49, "#C9B9A6"], [56, "#9FB1C2"]].map(([x, c]) => (
        <rect key={x as number} x={x as number} y="131" width="6" height="11" rx="0.8" fill={c as string} />
      ))}
      {/* 挑戦・成長の記録（小さなトロフィーとノート） */}
      <path d="M112 131 h8 v3 q0 4 -4 5 v2 h3 v1.5 h-8 v-1.5 h3 v-2 q-4 -1 -4 -5 Z" fill="#D9B86A" />
      <rect x="122" y="134" width="10" height="8" rx="1" fill="#C2A09B" />

      {/* 観葉植物（暖炉の左） */}
      <path d="M146 146 l-4 -14 h16 l-4 14 Z" fill="#C9B9A6" />
      <path d="M150 132 C138 122 138 106 146 98 C148 110 152 112 150 132 Z" fill="#7F9C80" />
      <path d="M150 132 C160 120 162 106 156 96 C152 108 148 114 150 132 Z" fill="#8FA88E" />
      <path d="M150 132 C142 126 134 120 134 112 C142 114 148 120 150 132 Z" fill="#6E8C70" />

      {/* 暖炉（第79便: レンガは枠の中だけ。寒い季節・寒い日・夜は火が入る） */}
      <rect x="156" y="74" width="88" height="72" rx="3" fill="#B7A08A" />
      <g clipPath="url(#fpClip)">
        {[0, 1, 2, 3, 4].map((r) =>
          [-1, 0, 1, 2, 3, 4].map((c) => (
            <rect key={`${r}-${c}`} x={158 + c * 17 + (r % 2) * 8} y={78 + r * 14} width="15" height="12" rx="1.5" fill="#C9B29A" opacity="0.6" />
          ))
        )}
      </g>
      <rect x="150" y="68" width="100" height="8" rx="2" fill="#8C6E58" />
      <path d="M174 146 L174 114 Q200 98 226 114 L226 146 Z" fill="#3A2E28" />
      <rect x="182" y="138" width="36" height="5" rx="2.5" fill="#7A5A43" />
      <rect x="185" y="134" width="30" height="4.5" rx="2.2" fill="#8C6B55" transform="rotate(-8 200 136)" />
      {fireLit && (
        <g>
          <ellipse cx="200" cy="130" rx="40" ry="24" fill="#FFB86B" opacity="0.26" className="fire-glow" />
          <path className="fire-flicker" style={{ transformOrigin: "200px 138px" }} d="M200 138 C188 130 190 118 196 110 C197 118 202 118 200 108 C210 116 214 128 200 138 Z" fill="#F08A3C" />
          <path className="fire-flicker fire-b" style={{ transformOrigin: "190px 138px" }} d="M190 138 C182 132 184 124 189 118 C190 125 194 125 193 119 C199 126 198 134 190 138 Z" fill="#F6B04A" />
          <path className="fire-flicker fire-c" style={{ transformOrigin: "210px 138px" }} d="M210 138 C203 133 204 125 208 120 C209 126 213 126 212 121 C218 127 217 134 210 138 Z" fill="#F6B04A" />
          <path className="fire-flicker" style={{ transformOrigin: "200px 138px" }} d="M200 137 C195 132 196 125 199 121 C200 126 203 126 202 122 C206 127 205 133 200 137 Z" fill="#FFE08A" />
        </g>
      )}
      {/* マントルの上：本・キャンドル（季節の飾り） */}
      {season === "xmas" ? (
        <g>
          <path d="M150 70 Q175 78 200 70 Q225 78 250 70" stroke="#5E8A68" strokeWidth="3.5" fill="none" />
          {[160, 182, 204, 226, 242].map((x, i) => (
            <circle key={x} cx={x} cy={74 + (i % 2)} r="1.8" fill={i % 2 ? "#E6796F" : "#F2C94C"} className="garden-twinkle" />
          ))}
        </g>
      ) : (
        <g>
          <rect x="158" y="58" width="4" height="10" fill="#9FB1C2" />
          <rect x="162.5" y="56" width="4" height="12" fill="#C2A09B" />
          <rect x="167" y="59" width="4" height="9" fill="#A9BBA8" />
          <rect x="236" y="60" width="5" height="8" rx="1" fill="#F4EEE6" />
          <path d="M238.5 60 C237 57 238 55 238.5 54 C239 55 240 57 238.5 60 Z" fill={lampOn || night ? "#F6B04A" : "#E9DFD0"} />
        </g>
      )}
      {season === "newyear" && (
        <g>
          <ellipse cx="226" cy="65" rx="8" ry="3" fill="#FBF8F3" />
          <ellipse cx="226" cy="61" rx="5.5" ry="2.6" fill="#FBF8F3" />
          <circle cx="226" cy="58" r="2" fill="#F2A65A" />
        </g>
      )}

      {/* 上質世界の壁（大切な人・場所・価値観・願望・未来）。ログイン前もイラストだけ */}
      <QualityWorldWall />

      {/* ラグ（暖炉の前） */}
      <ellipse cx="200" cy="168" rx="84" ry="13" fill="#C2A09B" />
      <ellipse cx="200" cy="168" rx="72" ry="9.5" fill="none" stroke="#F3E9DC" strokeWidth="1.3" strokeDasharray="4 3" />

      {/* クッション（本棚の前） */}
      <ellipse cx="96" cy="160" rx="20" ry="6" fill="#8198AD" />
      <ellipse cx="96" cy="157" rx="16" ry="4.5" fill="#9AAFC2" />

      {/* 犬用ベッド（右） */}
      <ellipse cx="330" cy="156" rx="34" ry="9" fill="#8C6E58" />
      <ellipse cx="330" cy="152" rx="30" ry="7" fill="#A9BBA8" />
      <ellipse cx="330" cy="152" rx="22" ry="4.5" fill="#F4EEE6" />
      {/* フロアランプ（ベッドの横） */}
      <line x1="382" y1="146" x2="382" y2="84" stroke="#8C7A68" strokeWidth="1.6" />
      <ellipse cx="382" cy="146" rx="7" ry="2" fill="#8C7A68" />
      <path d="M372 84 L392 84 L388 70 L376 70 Z" fill={lampOn ? "#F8E3A0" : "#E8DCC8"} />
      {lampOn && <ellipse cx="382" cy="96" rx="30" ry="22" fill="#FFE9B0" opacity="0.3" />}

      {/* 季節の小物（クリスマスは本棚の上に小さなツリー） */}
      {season === "xmas" && (
        <g>
          <rect x="126" y="104" width="4" height="8" fill="#8C6B55" />
          <polygon points="128,84 120,100 136,100" fill="#5E8A68" />
          <polygon points="128,92 118,108 138,108" fill="#6A9873" />
          <circle cx="128" cy="83" r="2.2" fill="#F2C94C" className="garden-twinkle" />
        </g>
      )}
      {/* 夜は部屋を少し暗く。21時からは消灯（暖炉のまわりだけ明るい） */}
      {night && !lightsOut && <rect x="0" y="-70" width="400" height="260" fill="#1E2A40" opacity="0.16" />}
      {lightsOut && (
        <g>
          <defs>
            <radialGradient id="fireLight" cx="200" cy="130" r="170" gradientUnits="userSpaceOnUse">
              <stop offset="0" stopColor="#1E2A40" stopOpacity="0" />
              <stop offset="0.45" stopColor="#1E2A40" stopOpacity="0.45" />
              <stop offset="1" stopColor="#121a2c" stopOpacity="0.72" />
            </radialGradient>
          </defs>
          <rect x="0" y="-70" width="400" height="260" fill="url(#fireLight)" />
          <ellipse cx="200" cy="148" rx="70" ry="30" fill="#FFB86B" opacity="0.16" className="fire-glow" />
        </g>
      )}
    </svg>
  );
}
