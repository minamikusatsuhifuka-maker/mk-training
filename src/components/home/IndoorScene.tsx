// 第74便: 当院のチワワのおうち（室内）。夜・雨・雪・寒い日・お昼寝のときは、ここで過ごす
// 第80便: 北欧風・ナチュラルモダンに作り直し（アイボリーの壁・セージの腰壁・オークの床・しっくいの暖炉・間接照明・木の家具・ギャラリーウォール）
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
  wall = null,
}: {
  /** 第80便: 上質世界の壁の中身（ログイン後だけ。無いときは既定のイラストと言葉） */
  wall?: { wishes: string[]; hidden: string[] } | null;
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
    <svg viewBox="0 -70 400 260" preserveAspectRatio="xMidYMid meet" className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true">
      <defs>
        <linearGradient id="wallG" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={lampOn ? "#F1E6D5" : "#F8F3EA"} />
          <stop offset="1" stopColor={lampOn ? "#EADCC7" : "#F1E9DC"} />
        </linearGradient>
        <linearGradient id="oakG" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#D3B893" />
          <stop offset="1" stopColor="#E3CDAC" />
        </linearGradient>
        <linearGradient id="plasterG" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#E6DED2" />
          <stop offset="0.5" stopColor="#EFE9DF" />
          <stop offset="1" stopColor="#E2D9CC" />
        </linearGradient>
        <radialGradient id="warmGlow">
          <stop offset="0" stopColor="#FFE3A6" stopOpacity="0.55" />
          <stop offset="1" stopColor="#FFE3A6" stopOpacity="0" />
        </radialGradient>
      </defs>
      {/* 壁・天井 */}
      <rect x="0" y="-70" width="400" height="216" fill="url(#wallG)" />
      <rect x="0" y="-70" width="400" height="6" fill={lampOn ? "#E6D8C3" : "#F0E8DB"} />
      <rect x="0" y="-64" width="400" height="1.6" fill="#DCCDB8" />
      {/* 腰壁（セージグリーンの羽目板） */}
      <rect x="0" y="100" width="400" height="42" fill="#C7D1C0" />
      {Array.from({ length: 50 }, (_, i) => (
        <line key={i} x1={i * 8 + 4} y1="101" x2={i * 8 + 4} y2="141" stroke="#B9C5B2" strokeWidth="0.6" />
      ))}
      <rect x="0" y="97.5" width="400" height="3" fill="#C9AE8A" />
      {/* 幅木とオークの床（手前ほど板が広い） */}
      <rect x="0" y="141" width="400" height="5" fill="#F4EEE5" />
      <rect x="0" y="146" width="400" height="44" fill="url(#oakG)" />
      {[[150, 0.5], [156, 0.55], [163, 0.6], [171, 0.65], [180, 0.7]].map(([y, o], i) => (
        <g key={y} stroke="#C2A37C" opacity={o}>
          <line x1="0" y1={y} x2="400" y2={y} strokeWidth="0.6" />
          {[0, 1, 2, 3, 4].map((k) => (
            <line key={k} x1={((k * 97 + i * 41) % 400) + 10} y1={y} x2={((k * 97 + i * 41) % 400) + 10} y2={[156, 163, 171, 180, 190][i]} strokeWidth="0.5" />
          ))}
        </g>
      ))}

      {/* 窓（外は実際の時間帯・天気・月齢） */}
      <g transform="translate(-4 -46)">
      <rect x="34" y="28" width="112" height="78" rx="2" fill="#FBF8F3" stroke="#E6DDD0" strokeWidth="0.8" />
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
      <rect x="88.5" y="34" width="3" height="66" fill="#FBF8F3" />
      <rect x="40" y="65.5" width="100" height="3" fill="#FBF8F3" />
      {/* リネンのカーテン */}
      <rect x="18" y="21" width="144" height="2" rx="1" fill="#B8987A" />
      <path d="M30 23 Q37 70 26 112 L20 112 L20 23 Z" fill="#E4D9CA" />
      <path d="M150 23 Q143 70 154 112 L160 112 L160 23 Z" fill="#E4D9CA" />
      <rect x="32" y="104" width="116" height="3" rx="1" fill="#EFE7DB" />
      </g>

      {/* オークのサイドボード（脚つき）と本・花瓶 */}
      <rect x="30" y="112" width="110" height="24" rx="2" fill="#C9A57E" />
      <rect x="30" y="112" width="110" height="2.5" fill="#D8B88F" />
      <line x1="66.6" y1="115" x2="66.6" y2="134" stroke="#B48E67" strokeWidth="0.7" />
      <line x1="103.3" y1="115" x2="103.3" y2="134" stroke="#B48E67" strokeWidth="0.7" />
      {[48, 85, 122].map((x) => (
        <circle key={x} cx={x} cy="124" r="1.1" fill="#9C7B5E" />
      ))}
      <path d="M36 136 l-2 9 h2 l2.5 -9 Z M134 136 l2 9 h-2 l-2.5 -9 Z" fill="#B48E67" />
      {/* 天板の上 */}
      <rect x="38" y="104" width="22" height="3.2" rx="0.6" fill="#E9DFD0" />
      <rect x="40" y="100.8" width="18" height="3.2" rx="0.6" fill="#A9BBA8" />
      <rect x="39" y="97.6" width="20" height="3.2" rx="0.6" fill="#C2A09B" />
      <path d="M86 112 Q84 104 88 100 L92 100 Q96 104 94 112 Z" fill="#EFE9DF" stroke="#D8CBB9" strokeWidth="0.5" />
      <path d="M90 100 C88 88 84 80 80 74 M90 100 C90 86 92 78 95 72 M90 100 C92 90 98 84 102 80" stroke="#C8AF8A" strokeWidth="0.9" fill="none" />
      {[[80, 74], [95, 72], [102, 80]].map(([x, y], i) => (
        <ellipse key={i} cx={x} cy={y} rx="2.4" ry="5" fill="#E8D9BF" transform={`rotate(${[-25, 8, 35][i]} ${x} ${y})`} />
      ))}
      <path d="M116 112 l1.5 -7 h9 l1.5 7 Z" fill="#B7C4B4" />
      <path d="M122 105 C116 100 112 104 110 110 M122 105 C126 99 132 101 134 108 M122 105 C121 110 118 116 116 120" stroke="#7F9C80" strokeWidth="1.2" fill="none" strokeLinecap="round" />
      {/* 挑戦・成長の記録（小さなトロフィー） */}
      <path d="M68 105 h7 v2.5 q0 3.5 -3.5 4.5 v0 h-0 q-3.5 -1 -3.5 -4.5 Z" fill="#D9B86A" />
      <rect x="70.5" y="109.5" width="2" height="1.6" fill="#C9A55A" />

      {/* しっくいの暖炉（オークのマントル） */}
      <rect x="150" y="140" width="100" height="7" rx="1" fill="#DDD3C6" />
      <path d="M156 140 L156 74 L244 74 L244 140 Z" fill="url(#plasterG)" />
      <path d="M176 140 L176 112 Q176 98 200 98 Q224 98 224 112 L224 140 Z" fill="#3B3430" />
      <path d="M176 140 L176 112 Q176 98 200 98 Q224 98 224 112 L224 140" fill="none" stroke="#D5CABB" strokeWidth="1.2" />
      <rect x="146" y="66" width="108" height="8" rx="1.5" fill="#C29C72" />
      <rect x="146" y="66" width="108" height="2" rx="1" fill="#D3B086" />
      {(lampOn || night) && <rect x="150" y="74" width="100" height="5" fill="url(#warmGlow)" opacity="0.8" />}
      <rect x="183" y="134" width="34" height="4.5" rx="2.2" fill="#7A5A43" />
      <rect x="186" y="130.5" width="28" height="4" rx="2" fill="#8C6B55" transform="rotate(-7 200 132)" />
      {fireLit && (
        <g>
          <ellipse cx="200" cy="128" rx="34" ry="20" fill="#FFB86B" opacity="0.24" className="fire-glow" />
          <path className="fire-flicker" style={{ transformOrigin: "200px 134px" }} d="M200 134 C189 127 191 116 196 109 C197 116 202 116 200 107 C209 114 213 125 200 134 Z" fill="#F08A3C" />
          <path className="fire-flicker fire-b" style={{ transformOrigin: "191px 134px" }} d="M191 134 C184 129 185 122 190 116 C191 122 194 122 193 117 C199 123 198 131 191 134 Z" fill="#F6B04A" />
          <path className="fire-flicker fire-c" style={{ transformOrigin: "209px 134px" }} d="M209 134 C203 130 204 123 207 118 C208 124 212 124 211 119 C216 124 216 131 209 134 Z" fill="#F6B04A" />
          <path className="fire-flicker" style={{ transformOrigin: "200px 134px" }} d="M200 133 C196 129 196 123 199 119 C200 124 203 124 202 120 C206 124 205 130 200 133 Z" fill="#FFE08A" />
        </g>
      )}
      {/* マントルの上（キャンドル・小さな花瓶。季節の飾り） */}
      {season === "xmas" ? (
        <g>
          <path d="M146 68 Q173 76 200 68 Q227 76 254 68" stroke="#6E8C70" strokeWidth="3" fill="none" />
          {[158, 180, 202, 224, 244].map((x, i) => (
            <circle key={x} cx={x} cy={72 + (i % 2)} r="1.6" fill={i % 2 ? "#D98C84" : "#EBC86A"} className="garden-twinkle" />
          ))}
        </g>
      ) : (
        <g>
          <rect x="156" y="58" width="4.5" height="8" rx="1" fill="#F4EEE6" />
          <rect x="162" y="54" width="4.5" height="12" rx="1" fill="#F4EEE6" />
          {(lampOn || night) && (
            <g>
              <path d="M158.2 58 C157 55.5 157.8 54 158.2 53 C158.6 54 159.4 55.5 158.2 58 Z" fill="#F6B04A" />
              <path d="M164.2 54 C163 51.5 163.8 50 164.2 49 C164.6 50 165.4 51.5 164.2 54 Z" fill="#F6B04A" />
            </g>
          )}
          <path d="M236 66 Q233 60 237 56 L241 56 Q245 60 242 66 Z" fill="#C2A09B" />
          <path d="M239 56 C237 50 233 48 231 47 M239 56 C240 50 244 47 246 46" stroke="#7F9C80" strokeWidth="1" fill="none" />
        </g>
      )}
      {season === "newyear" && (
        <g>
          <ellipse cx="220" cy="64" rx="7" ry="2.6" fill="#FBF8F3" />
          <ellipse cx="220" cy="60.5" rx="5" ry="2.3" fill="#FBF8F3" />
          <circle cx="220" cy="57.6" r="1.8" fill="#F2A65A" />
        </g>
      )}

      {/* 上質世界のギャラリーウォール（ログイン前もイラストだけ） */}
      <QualityWorldWall wishes={wall?.wishes} hidden={wall?.hidden} />

      {/* 観葉植物（フィドルリーフ・かごの鉢） */}
      <path d="M258 146 l-3 -16 h22 l-3 16 Z" fill="#D2BC9B" />
      {[0, 1, 2].map((i) => (
        <line key={i} x1="256" y1={134 + i * 4} x2="276" y2={134 + i * 4} stroke="#BFA582" strokeWidth="0.6" />
      ))}
      <path d="M266 130 C266 110 264 92 268 74" stroke="#7A6450" strokeWidth="1.4" fill="none" />
      {[[262, 120, -40], [271, 112, 35], [260, 100, -50], [273, 94, 40], [264, 84, -30], [270, 76, 20]].map(([x, y, r], i) => (
        <ellipse key={i} cx={x} cy={y} rx="7" ry="4.2" fill={i % 2 ? "#7F9C80" : "#6E8C70"} transform={`rotate(${r} ${x} ${y})`} />
      ))}

      {/* 間接照明：アーチ形のフロアランプ（犬用ベッドの上） */}
      <ellipse cx="384" cy="145.5" rx="7" ry="1.8" fill="#B8A898" />
      <path d="M384 145 L384 70 Q384 40 356 40" stroke="#B8A898" strokeWidth="1.4" fill="none" />
      <path d="M348 40 Q356 32 364 40 Z" fill={lampOn ? "#FFF0CF" : "#EFE7DB"} stroke="#D8CBB9" strokeWidth="0.5" />
      {lampOn && <ellipse cx="356" cy="70" rx="34" ry="40" fill="url(#warmGlow)" />}

      {/* ラグ（ピンクブラウン×グレージュ・房つき） */}
      <path d="M128 156 L272 156 L300 184 L100 184 Z" fill="#D8C4B8" />
      <path d="M138 159 L262 159 L286 181 L114 181 Z" fill="none" stroke="#C3A59C" strokeWidth="1.1" />
      <path d="M150 163 L250 163 L268 177 L132 177 Z" fill="none" stroke="#E8DBD1" strokeWidth="0.8" strokeDasharray="2 2" />
      {Array.from({ length: 21 }, (_, i) => (
        <line key={i} x1={100 + i * 10} y1="184" x2={100 + i * 10} y2="187" stroke="#CDB7AA" strokeWidth="0.7" />
      ))}

      {/* プーフ（ダスティブルー） */}
      <ellipse cx="96" cy="160" rx="18" ry="5" fill="#93A6B8" />
      <path d="M78 160 L78 152 Q96 146 114 152 L114 160 Q96 166 78 160 Z" fill="#A7B8C8" />
      <ellipse cx="96" cy="152" rx="18" ry="5" fill="#B7C6D3" />

      {/* 犬用ベッド（オークの枠＋セージのクッション） */}
      <ellipse cx="340" cy="157" rx="30" ry="8" fill="#C29C72" />
      <ellipse cx="340" cy="153.5" rx="27" ry="6.5" fill="#A9BBA8" />
      <ellipse cx="340" cy="153.5" rx="19" ry="4" fill="#F4EEE6" />

      {/* クリスマスはサイドボードの上に小さなツリー */}
      {season === "xmas" && (
        <g>
          <rect x="130" y="106" width="3" height="6" fill="#8C6B55" />
          <polygon points="131.5,88 124,102 139,102" fill="#6E8C70" />
          <polygon points="131.5,95 122,108 141,108" fill="#7F9C80" />
          <circle cx="131.5" cy="87" r="1.8" fill="#EBC86A" className="garden-twinkle" />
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
