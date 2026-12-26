// 第74便: 当院のチワワのおうち（室内）。夜・雨・雪・寒い日・お昼寝のときは、ここで過ごす
// 第75便: 冬は暖炉（ゆらめく炎）・木の床・ラグ・あたたかい照明・ベッド・クッション・窓。窓の外は、実際の時間帯と天気（取れていないときは天気の演出なし）
import { moonAge, moonPath } from "@/lib/moon";
import type { DayPhase } from "@/lib/day-phase";
import type { SkyKind } from "@/lib/use-weather";
import type { GardenSeason } from "@/components/home/GardenScene";

/** 第78便: 景色の上に余白ができたときの色（壁の色） */
export function indoorTopColor(phase: DayPhase, lightsOut: boolean): string {
  if (lightsOut) return "#3E3D45";
  if (phase === "night") return "#C9BCAB";
  return phase === "evening" ? "#EAD9C4" : "#F3E9DC";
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
    <svg viewBox="0 0 400 190" preserveAspectRatio="xMidYMax slice" className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true">
      {/* 壁と床 */}
      <rect x="0" y="0" width="400" height="190" fill={lampOn ? "#EAD9C4" : "#F3E9DC"} />
      <rect x="0" y="0" width="400" height="190" fill="#FFE2A8" opacity={lampOn ? 0.18 : 0} />
      <rect x="0" y="150" width="400" height="40" fill="#C9A882" />
      {[0, 50, 100, 150, 200, 250, 300, 350].map((x) => (
        <line key={x} x1={x} y1="150" x2={x} y2="190" stroke="#B8966F" strokeWidth="1" />
      ))}
      <rect x="0" y="146" width="400" height="5" fill="#B08D69" />

      {/* 窓（第78便: 外は実際の時間帯・天気・月齢。朝日・青空と雲・夕焼け・月と星・雨・雪） */}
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
      {/* カーテン */}
      <path d="M30 24 Q40 70 28 112 L22 112 L22 24 Z" fill="#D8B7B3" />
      <path d="M150 24 Q140 70 152 112 L158 112 L158 24 Z" fill="#D8B7B3" />

      {/* 照明（夕方・夜は明かり） */}
      <line x1="230" y1="0" x2="230" y2="26" stroke="#8C7A68" strokeWidth="1.5" />
      <path d="M216 26 L244 26 L238 40 L222 40 Z" fill={lampOn ? "#F8E3A0" : "#E8DCC8"} />
      {lampOn && <ellipse cx="230" cy="60" rx="40" ry="26" fill="#FFE9B0" opacity="0.35" />}

      {/* 暖炉（寒い季節・寒い日・夜は火が入る。炎はゆらめく） */}
      <rect x="156" y="88" width="88" height="62" rx="3" fill="#B7A08A" />
      {[0, 1, 2, 3].map((r) =>
        [0, 1, 2, 3, 4].map((c) => (
          <rect key={`${r}-${c}`} x={158 + c * 17 + (r % 2) * 8} y={92 + r * 14} width="15" height="12" rx="1.5" fill="#C9B29A" opacity="0.6" />
        ))
      )}
      <rect x="150" y="82" width="100" height="9" rx="2" fill="#8C6E58" />
      <path d="M172 150 L172 116 Q200 98 228 116 L228 150 Z" fill="#3A2E28" />
      <rect x="180" y="140" width="40" height="6" rx="3" fill="#7A5A43" />
      <rect x="184" y="136" width="32" height="5" rx="2.5" fill="#8C6B55" transform="rotate(-8 200 138)" />
      {fireLit && (
        <g>
          <ellipse cx="200" cy="132" rx="36" ry="22" fill="#FFB86B" opacity="0.28" className="fire-glow" />
          <path className="fire-flicker" style={{ transformOrigin: "200px 140px" }} d="M200 140 C188 132 190 120 196 112 C197 120 202 120 200 110 C210 118 214 130 200 140 Z" fill="#F08A3C" />
          <path className="fire-flicker fire-b" style={{ transformOrigin: "190px 140px" }} d="M190 140 C182 134 184 126 189 120 C190 127 194 127 193 121 C199 128 198 136 190 140 Z" fill="#F6B04A" />
          <path className="fire-flicker fire-c" style={{ transformOrigin: "210px 140px" }} d="M210 140 C203 135 204 127 208 122 C209 128 213 128 212 123 C218 129 217 136 210 140 Z" fill="#F6B04A" />
          <path className="fire-flicker" style={{ transformOrigin: "200px 140px" }} d="M200 139 C195 134 196 127 199 123 C200 128 203 128 202 124 C206 129 205 135 200 139 Z" fill="#FFE08A" />
        </g>
      )}
      {/* 暖炉の上の飾り（季節） */}
      {season === "xmas" && (
        <g>
          <path d="M150 82 Q175 90 200 82 Q225 90 250 82" stroke="#5E8A68" strokeWidth="4" fill="none" />
          {[160, 182, 204, 226, 242].map((x, i) => (
            <circle key={x} cx={x} cy={86 + (i % 2)} r="2" fill={i % 2 ? "#E6796F" : "#F2C94C"} className="garden-twinkle" />
          ))}
          <path d="M168 90 l0 10 q0 5 6 5 l4 0 l0 -6 l-4 0 l0 -9 Z" fill="#C9545A" />
          <path d="M226 90 l0 10 q0 5 6 5 l4 0 l0 -6 l-4 0 l0 -9 Z" fill="#C9545A" />
        </g>
      )}
      {season !== "xmas" && (
        <g>
          <rect x="166" y="72" width="10" height="10" rx="2" fill="#C2AE94" />
          <circle cx="230" cy="76" r="6" fill="#789480" />
          <rect x="228" y="76" width="4" height="6" fill="#8C6E58" />
        </g>
      )}

      {/* ラグ（暖炉の前） */}
      <ellipse cx="200" cy="172" rx="96" ry="14" fill="#C2A09B" />
      <ellipse cx="200" cy="172" rx="82" ry="10.5" fill="none" stroke="#F3E9DC" strokeWidth="1.5" strokeDasharray="4 3" />

      {/* クッション */}
      <ellipse cx="96" cy="160" rx="26" ry="8" fill="#8198AD" />
      <ellipse cx="96" cy="156" rx="21" ry="6" fill="#9AAFC2" />

      {/* ベッド（夜はここで眠る） */}
      <rect x="262" y="128" width="118" height="26" rx="10" fill="#8C6E58" />
      <rect x="268" y="120" width="106" height="22" rx="10" fill="#F4EEE6" />
      <rect x="266" y="132" width="110" height="14" rx="6" fill="#789480" />
      <ellipse cx="286" cy="124" rx="14" ry="6" fill="#FFFFFF" />

      {/* 季節の小物 */}
      {season === "xmas" && (
        <g>
          <rect x="135" y="134" width="6" height="12" fill="#8C6B55" />
          <polygon points="138,98 126,124 150,124" fill="#5E8A68" />
          <polygon points="138,110 122,138 154,138" fill="#6A9873" />
          <circle cx="138" cy="97" r="3" fill="#F2C94C" className="garden-twinkle" />
        </g>
      )}
      {season === "newyear" && (
        <g>
          <ellipse cx="200" cy="78" rx="11" ry="4" fill="#FBF8F3" />
          <ellipse cx="200" cy="73" rx="7.5" ry="3.5" fill="#FBF8F3" />
          <circle cx="200" cy="69" r="2.6" fill="#F2A65A" />
        </g>
      )}
      {/* 夜は部屋を少し暗く。21時からは消灯（暖炉のまわりだけ明るい） */}
      {night && !lightsOut && <rect x="0" y="0" width="400" height="190" fill="#1E2A40" opacity="0.18" />}
      {lightsOut && (
        <g>
          <defs>
            <radialGradient id="fireLight" cx="200" cy="135" r="150" gradientUnits="userSpaceOnUse">
              <stop offset="0" stopColor="#1E2A40" stopOpacity="0" />
              <stop offset="0.45" stopColor="#1E2A40" stopOpacity="0.45" />
              <stop offset="1" stopColor="#121a2c" stopOpacity="0.72" />
            </radialGradient>
          </defs>
          <rect x="0" y="0" width="400" height="190" fill="url(#fireLight)" />
          <ellipse cx="200" cy="150" rx="70" ry="30" fill="#FFB86B" opacity="0.16" className="fire-glow" />
        </g>
      )}
    </svg>
  );
}
