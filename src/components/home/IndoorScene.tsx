// 第74便: 当院のチワワのおうち（室内）。夜・雨・雪・寒い日・お昼寝のときは、ここで過ごす
// ベッド・クッション・窓・照明・暖房。窓の外は、実際の時間帯と天気（取れていないときは天気の演出なし）
import type { DayPhase } from "@/lib/day-phase";
import type { SkyKind } from "@/lib/use-weather";
import type { GardenSeason } from "@/components/home/GardenScene";

export function IndoorScene({
  phase,
  sky,
  season,
  cold,
}: {
  phase: DayPhase;
  sky: SkyKind | null;
  season: GardenSeason;
  cold: boolean;
}) {
  const night = phase === "night";
  const out =
    night ? "#2B3752" : phase === "evening" ? "#E7B9A0" : phase === "morning" ? "#F5E6DA" : sky === "cloudy" || sky === "rain" || sky === "snow" ? "#D3D8DD" : "#DCEAF2";
  const lampOn = night || phase === "evening";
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

      {/* 窓（外は実際の時間帯と天気） */}
      <rect x="34" y="28" width="112" height="78" rx="4" fill="#FBF8F3" />
      <rect x="40" y="34" width="100" height="66" fill={out} />
      {sky === "clear" && night && (
        <g>
          <circle cx="118" cy="50" r="7" fill="#F4EDC9" />
          <circle cx="121" cy="47" r="6.5" fill={out} />
          {[[56, 46], [74, 60], [92, 42], [64, 80], [100, 74]].map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r="1.1" fill="#FFF8DD" className="garden-twinkle" style={{ animationDelay: `${i * 0.3}s` }} />
          ))}
        </g>
      )}
      {sky === "clear" && phase === "day" && <circle cx="118" cy="52" r="9" fill="#F6E3A6" />}
      {sky === "rain" &&
        [48, 62, 76, 90, 104, 118, 132].map((x, i) => (
          <line key={x} x1={x} y1="38" x2={x - 4} y2="50" stroke="#8198AD" strokeWidth="1.2" className="indoor-rain" style={{ animationDelay: `${i * 0.15}s` }} />
        ))}
      {sky === "snow" &&
        [50, 66, 82, 98, 114, 130].map((x, i) => (
          <circle key={x} cx={x} cy="40" r="1.8" fill="#FFFFFF" className="indoor-snow" style={{ animationDelay: `${i * 0.4}s` }} />
        ))}
      <rect x="88" y="34" width="4" height="66" fill="#FBF8F3" />
      <rect x="40" y="65" width="100" height="4" fill="#FBF8F3" />
      {/* カーテン */}
      <path d="M30 24 Q40 70 28 112 L22 112 L22 24 Z" fill="#D8B7B3" />
      <path d="M150 24 Q140 70 152 112 L158 112 L158 24 Z" fill="#D8B7B3" />

      {/* 照明（夕方・夜は明かり） */}
      <line x1="230" y1="0" x2="230" y2="26" stroke="#8C7A68" strokeWidth="1.5" />
      <path d="M216 26 L244 26 L238 40 L222 40 Z" fill={lampOn ? "#F8E3A0" : "#E8DCC8"} />
      {lampOn && <ellipse cx="230" cy="60" rx="40" ry="26" fill="#FFE9B0" opacity="0.35" />}

      {/* 暖房（寒い日・雪の日は赤く灯る） */}
      <rect x="176" y="112" width="36" height="36" rx="5" fill="#C7C2BA" />
      <rect x="182" y="118" width="24" height="16" rx="3" fill={cold || sky === "snow" ? "#F08A5D" : "#9E9890"} />
      {(cold || sky === "snow") && <ellipse cx="194" cy="126" rx="18" ry="12" fill="#F8B37A" opacity="0.3" className="garden-twinkle" />}

      {/* クッション */}
      <ellipse cx="110" cy="160" rx="30" ry="9" fill="#B68C8B" />
      <ellipse cx="110" cy="156" rx="25" ry="7" fill="#C9A3A2" />

      {/* ベッド（夜はここで眠る） */}
      <rect x="262" y="128" width="118" height="26" rx="10" fill="#8C6E58" />
      <rect x="268" y="120" width="106" height="22" rx="10" fill="#F4EEE6" />
      <rect x="266" y="132" width="110" height="14" rx="6" fill="#789480" />
      <ellipse cx="286" cy="124" rx="14" ry="6" fill="#FFFFFF" />

      {/* 季節の小物 */}
      {season === "xmas" && (
        <g>
          <rect x="228" y="134" width="6" height="12" fill="#8C6B55" />
          <polygon points="231,96 218,124 244,124" fill="#5E8A68" />
          <polygon points="231,108 214,136 248,136" fill="#6A9873" />
          <circle cx="231" cy="95" r="3" fill="#F2C94C" className="garden-twinkle" />
        </g>
      )}
      {season === "newyear" && (
        <g>
          <ellipse cx="232" cy="142" rx="13" ry="5" fill="#FBF8F3" />
          <ellipse cx="232" cy="136" rx="9" ry="4" fill="#FBF8F3" />
          <circle cx="232" cy="131" r="3" fill="#F2A65A" />
        </g>
      )}
      {/* 夜は部屋を少し暗く（明かりの近くは明るいまま） */}
      {night && <rect x="0" y="0" width="400" height="190" fill="#1E2A40" opacity="0.18" />}
    </svg>
  );
}
