// 第124便（案・未採用）: AI秘書のキャラクター。名前は検討中。
// 役割を分ける：シンボル＝院長の愛犬（固定）／AI秘書＝この子（案内・リマインド）／スタッフ＝自分で選ぶキャラクター。
// 姿は白いふくろう（「よく見て、よく覚えて、そっと知らせる」）。手帳とペンを持つ。
export function AiSecretaryDraft({ size = 96, mood = "base" }: { size?: number; mood?: "base" | "smile" | "notice" }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" role="img" aria-label="AI秘書">
      {/* 羽角（ちいさな耳） */}
      <path d="M30 30 L27 17 Q36 21 39 27 Z" fill="#F4F1EC" stroke="#D9D2C8" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M70 30 L73 17 Q64 21 61 27 Z" fill="#F4F1EC" stroke="#D9D2C8" strokeWidth="1.5" strokeLinejoin="round" />
      {/* からだ */}
      <ellipse cx="50" cy="58" rx="30" ry="32" fill="#FBFAF7" />
      <ellipse cx="50" cy="58" rx="30" ry="32" fill="none" stroke="#DDD6CC" strokeWidth="1.5" />
      {/* 胸のもよう */}
      <path d="M40 70 Q42 72 44 70 M47 74 Q49 76 51 74 M54 70 Q56 72 58 70" stroke="#E3DCD2" strokeWidth="1.6" fill="none" strokeLinecap="round" />
      {/* 顔のハート形 */}
      <path d="M50 37 Q38 30 30 38 Q26 50 38 56 Q45 58 50 54 Q55 58 62 56 Q74 50 70 38 Q62 30 50 37 Z" fill="#F3EEE7" />
      {/* 目 */}
      {mood === "smile" ? (
        <path d="M36 46 Q40 42 44 46 M56 46 Q60 42 64 46" stroke="#4d5560" strokeWidth="2" fill="none" strokeLinecap="round" />
      ) : (
        <>
          <circle cx="40" cy="46" r={mood === "notice" ? 4.6 : 4} fill="#4d5560" />
          <circle cx="41.6" cy="44.4" r="1.5" fill="#ffffff" />
          <circle cx="60" cy="46" r={mood === "notice" ? 4.6 : 4} fill="#4d5560" />
          <circle cx="61.6" cy="44.4" r="1.5" fill="#ffffff" />
        </>
      )}
      {/* くちばし */}
      <path d="M47.5 51 L52.5 51 L50 55.5 Z" fill="#E9B872" />
      <circle cx="32" cy="53" r="4" fill="#F9C8CE" opacity="0.8" />
      <circle cx="68" cy="53" r="4" fill="#F9C8CE" opacity="0.8" />
      {/* つばさ＋手帳（セージ色＝ポータルの基本色） */}
      <ellipse cx="24" cy="64" rx="7" ry="13" fill="#F1ECE4" stroke="#DDD6CC" strokeWidth="1.5" transform="rotate(12 24 64)" />
      <rect x="58" y="62" width="20" height="24" rx="3" fill="#8FA38C" stroke="#6E8270" strokeWidth="1.4" transform="rotate(-8 68 74)" />
      <path d="M62 68 L74 66.4 M62.6 73 L74.6 71.4 M63.2 78 L71 77" stroke="#EFF3EE" strokeWidth="1.4" strokeLinecap="round" />
      <ellipse cx="76" cy="66" rx="7" ry="12" fill="#F1ECE4" stroke="#DDD6CC" strokeWidth="1.5" transform="rotate(-20 76 66)" />
      {/* 足 */}
      <path d="M42 89 L42 92 M46 89 L46 92 M54 89 L54 92 M58 89 L58 92" stroke="#E9B872" strokeWidth="2.2" strokeLinecap="round" />
      {mood === "notice" && <circle cx="80" cy="22" r="5" fill="#E9B872" stroke="#FBFAF7" strokeWidth="1.5" />}
    </svg>
  );
}
