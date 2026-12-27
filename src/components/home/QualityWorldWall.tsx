// 第79便→第80便: チワワの部屋の壁に飾る「上質世界」（アチーブメントの学び）のギャラリーウォール
// 大切な人・大切な場所・価値観・願望・実現したい未来を、額縁の絵・手描きの絵・手書きの言葉で飾る。
// - 額縁はオークと白の細い枠にそろえ、大きさと形に変化をつける
// - ログイン前の表紙でも出すので、実在の家族やスタッフの写真は使わず、すべてイラスト（後から差し替えられる仮の絵）
// - ホームでは額を押すと、関係する画面が開く（WALL_SPOTS）
// 座標は部屋の絵（viewBox 0 -70 400 260）の中の値
import { dogSvgInner } from "@/components/portal-dog/PortalDog";

export type WallSpot = { id: string; label: string; href: string; x: number; y: number; w: number; h: number };

/** 額の位置と、押したときに開く画面 */
export const WALL_SPOTS: WallSpot[] = [
  { id: "vision", label: "幸せな未来（年間計画）", href: "/gantt", x: 40, y: -62, w: 46, h: 30 },
  { id: "history", label: "クリニックの歴史（当院の歩み）", href: "/ayumi", x: 94, y: -60, w: 40, h: 26 },
  { id: "values", label: "理念（理念・院長の想い）", href: "/philosophy", x: 158, y: -62, w: 84, h: 30 },
  { id: "clinic", label: "南草津皮フ科（当院の歩み）", href: "/ayumi", x: 166, y: -28, w: 68, h: 56 },
  { id: "family", label: "院長の家族", href: "/philosophy", x: 250, y: -54, w: 50, h: 48 },
  { id: "staff", label: "大切な仲間（メンバー紹介）", href: "/members", x: 304, y: -52, w: 88, h: 44 },
  { id: "future", label: "未来の美容棟（年間計画）", href: "/gantt", x: 252, y: 0, w: 42, h: 36 },
  { id: "wish", label: "実現したい願望（私のポートフォリオ）", href: "/my-growth", x: 300, y: 0, w: 46, h: 40 },
  { id: "growth", label: "クリニックの発展・挑戦と成長（年間計画）", href: "/gantt", x: 352, y: 2, w: 36, h: 30 },
];

const spot = (id: string) => WALL_SPOTS.find((s) => s.id === id)!;
const HAND = "'Klee One','Hiragino Maru Gothic ProN','Yu Gothic',sans-serif";

/** 額縁（オーク／白の細い枠＋台紙）。紙はマスキングテープ留め */
function Frame({ id, kind = "oak", children }: { id: string; kind?: "oak" | "white" | "paper" | "charcoal"; children: React.ReactNode }) {
  const { x, y, w, h } = spot(id);
  if (kind === "paper") {
    return (
      <g>
        <rect x={x + 0.8} y={y + 1.2} width={w} height={h} fill="#000" opacity="0.05" />
        <rect x={x} y={y} width={w} height={h} fill="#FFFDF8" />
        <rect x={x + w / 2 - 6} y={y - 2} width="12" height="4" fill="#E3D3BC" opacity="0.9" transform={`rotate(-3 ${x + w / 2} ${y})`} />
        {children}
      </g>
    );
  }
  return (
    <g>
      <rect x={x + 1} y={y + 1.4} width={w} height={h} fill="#000" opacity="0.07" />
      <rect x={x} y={y} width={w} height={h} fill={kind === "oak" ? "#B9976F" : kind === "charcoal" ? "#45474A" : "#FBF8F3"} stroke={kind === "white" ? "#D6D3CE" : "none"} strokeWidth="0.6" />
      <rect x={x + 2} y={y + 2} width={w - 4} height={h - 4} fill="#FBF7F0" />
      {children}
    </g>
  );
}

/** にっこり顔の人（髪型・服の色で個性）
 *  第100便: 描き直し。首を描く・髪は「後ろ髪→顔→前髪」の順で重ねて自然な形に・メガネは細いフレーム・
 *  ユニフォームは当院の黒いスクラブ（白いライン）に戻す。院長は白衣・ネクタイ・聴診器・整えた短髪 */
function Person({
  x,
  y,
  s = 1,
  hair = "#3A302B",
  body = "#A9BBA8",
  style = "bob",
  coat = false,
  uniform = false,
  glasses = false,
  tie = false,
}: {
  /** 白衣の下のネクタイ（院長） */
  tie?: boolean;
  /** 当院のユニフォーム（黒のスクラブ・白いライン） */
  uniform?: boolean;
  glasses?: boolean;
  x: number;
  y: number;
  s?: number;
  hair?: string;
  body?: string;
  style?: "short" | "bob" | "long" | "bun" | "pony" | "twin";
  coat?: boolean;
}) {
  const skin = "#F6E0D0";
  const cloth = coat ? "#FDFDFB" : uniform ? "#2B2D33" : body;
  // 後ろ髪（顔の後ろ）
  const back =
    style === "long"
      ? "M-4.1 9.4 Q-4.9 -2.3 0 -1.9 Q4.9 -2.3 4.1 9.4 Q2.6 10 1.8 9 L1.8 5 L-1.8 5 L-1.8 9 Q-2.6 10 -4.1 9.4 Z"
      : style === "bob"
        ? "M-4.2 5.6 Q-4.8 -2.2 0 -1.9 Q4.8 -2.2 4.2 5.6 Q3.4 6.1 2.8 5.4 L2.8 4 L-2.8 4 L-2.8 5.4 Q-3.4 6.1 -4.2 5.6 Z"
        : style === "short"
          ? "M-3.75 2.9 Q-4.1 -2 0 -1.85 Q4.1 -2 3.75 2.9 L3.3 2.2 L-3.3 2.2 Z"
          : "M-3.9 3.6 Q-4.4 -2.1 0 -1.9 Q4.4 -2.1 3.9 3.6 L3.2 2.6 L-3.2 2.6 Z";
  // 前髪（顔の上）
  const bangs =
    style === "short"
      ? "M-3.5 1.6 Q-3.4 -1.2 0.2 -1.25 Q3.5 -1.2 3.55 1.5 Q2.6 0.2 0.9 0.35 Q-1.6 0.1 -3.5 1.6 Z"
      : style === "pony" || style === "bun"
        ? "M-3.55 2 Q-3.5 -1.3 0 -1.35 Q3.5 -1.3 3.55 2 Q2.8 0.3 1.2 0.15 Q-0.4 0.1 -1.6 0.6 Q-2.6 1 -3.55 2 Z"
        : "M-3.6 2.3 Q-3.6 -1.4 0 -1.4 Q3.6 -1.4 3.6 2.3 Q3 0.9 2.1 0.9 Q1.4 0.3 0.6 0.8 Q0 0.3 -0.6 0.8 Q-1.4 0.3 -2.1 0.9 Q-3 0.9 -3.6 2.3 Z";
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      {style === "pony" && <path d="M3 -0.6 Q6.2 0.4 5.4 4.6 Q5 6.4 4 6.8 Q4.6 4.6 3.6 2.6 Z" fill={hair} />}
      {style === "bun" && <circle cx="0" cy="-2.3" r="1.75" fill={hair} />}
      {style === "twin" && (
        <g fill={hair}>
          <circle cx="-4.3" cy="2.2" r="1.5" />
          <circle cx="4.3" cy="2.2" r="1.5" />
        </g>
      )}
      <path d={back} fill={hair} />
      {/* 体（肩はなで肩に丸く） */}
      <path d="M-5 15 Q-5.2 8.6 -2 7.5 L2 7.5 Q5.2 8.6 5 15 Z" fill={cloth} stroke={coat ? "#DAD4CA" : "none"} strokeWidth="0.35" />
      {/* 首 */}
      <path d="M-1 5.6 L-1 7.7 Q0 8.5 1 7.7 L1 5.6 Z" fill="#EBCDB9" />
      {uniform && (
        <>
          {/* 第101便: Vネックの内側は肌（黒いインナーは見えない）・白いパイピングのおしゃれなスクラブ */}
          <path d="M-1.7 7.5 L0 9.8 L1.7 7.5 Z" fill="#EBCDB9" />
          <path d="M-1.9 7.4 L0 10 L1.9 7.4" stroke="#F4F2EE" strokeWidth="0.5" fill="none" strokeLinejoin="round" />
          <path d="M1.6 11.6 L3.4 11.6" stroke="#F4F2EE" strokeWidth="0.35" />
          <path d="M-2.6 7.9 L-3.3 15 M2.6 7.9 L3.3 15" stroke="#F4F2EE" strokeWidth="0.45" />
        </>
      )}
      {coat && (
        <>
          <path d="M-1.4 7.5 L0 10.2 L1.4 7.5" fill="#E9EEF4" />
          <path d="M-2.4 7.8 L-0.6 12 M2.4 7.8 L0.6 12" stroke="#D3CCC1" strokeWidth="0.4" />
          {tie && <path d="M0 8.1 L-0.65 9.2 L0 12.4 L0.65 9.2 Z" fill="#3E5A7E" />}
        </>
      )}
      {/* 顔・耳 */}
      <ellipse cx="-3.55" cy="3" rx="0.6" ry="0.8" fill={skin} />
      <ellipse cx="3.55" cy="3" rx="0.6" ry="0.8" fill={skin} />
      <ellipse cx="0" cy="2.7" rx="3.55" ry="3.5" fill={skin} />
      <path d={bangs} fill={hair} />
      {/* 目（光の点つき）・ほお・やさしい口 */}
      <ellipse cx="-1.3" cy="3" rx="0.42" ry="0.52" fill="#3A2F2A" />
      <ellipse cx="1.3" cy="3" rx="0.42" ry="0.52" fill="#3A2F2A" />
      <circle cx="-1.17" cy="2.8" r="0.15" fill="#FFFFFF" />
      <circle cx="1.43" cy="2.8" r="0.15" fill="#FFFFFF" />
      <ellipse cx="-2.25" cy="4.1" rx="0.68" ry="0.45" fill="#F0A7A0" opacity="0.75" />
      <ellipse cx="2.25" cy="4.1" rx="0.68" ry="0.45" fill="#F0A7A0" opacity="0.75" />
      <path d="M-0.75 4.45 Q0 5.15 0.75 4.45" stroke="#B9665C" strokeWidth="0.38" fill="none" strokeLinecap="round" />
      {glasses && (
        <g fill="none" stroke="#6B5547" strokeWidth="0.26">
          <rect x="-2.45" y="2.2" width="2.1" height="1.65" rx="0.75" />
          <rect x="0.35" y="2.2" width="2.1" height="1.65" rx="0.75" />
          <path d="M-0.35 2.75 Q0 2.5 0.35 2.75" />
        </g>
      )}
    </g>
  );
}

/** 家族の絵（額の左上を (x,y) として 50×48 に描く） */
function FamilyPortrait({ x, y }: { x: number; y: number }) {
  const face = (cx: number, cy: number, r: number) => (
    <g>
      <circle cx={cx} cy={cy} r={r} fill="#F5DECE" />
      <circle cx={cx - r * 0.36} cy={cy + r * 0.08} r={r * 0.11} fill="#3B302B" />
      <circle cx={cx + r * 0.36} cy={cy + r * 0.08} r={r * 0.11} fill="#3B302B" />
      <path d={`M${cx - r * 0.26} ${cy + r * 0.42} Q${cx} ${cy + r * 0.68} ${cx + r * 0.26} ${cy + r * 0.42}`} stroke="#B9695E" strokeWidth={r * 0.1} fill="none" strokeLinecap="round" />
      <circle cx={cx - r * 0.62} cy={cy + r * 0.38} r={r * 0.17} fill="#EFAFA5" opacity="0.7" />
      <circle cx={cx + r * 0.62} cy={cy + r * 0.38} r={r * 0.17} fill="#EFAFA5" opacity="0.7" />
    </g>
  );
  return (
    <g>
      {/* 院長：やさしい表情・メガネ・ネイビーのジャケットに白いシャツ（第101便: 首を描いて、おしゃれに） */}
      <path d={`M${x + 4} ${y + 46} Q${x + 4} ${y + 26} ${x + 14} ${y + 25.6} Q${x + 24} ${y + 26} ${x + 24} ${y + 46} Z`} fill="#3E4A5E" />
      <rect x={x + 12.7} y={y + 21.6} width="2.6" height="4.6" fill="#EBCDB9" />
      <path d={`M${x + 11.6} ${y + 25.6} L${x + 14} ${y + 31.5} L${x + 16.4} ${y + 25.6} Z`} fill="#FAFAF8" />
      <path d={`M${x + 10.8} ${y + 26} L${x + 13.4} ${y + 33} M${x + 17.2} ${y + 26} L${x + 14.6} ${y + 33}`} stroke="#33404F" strokeWidth="0.6" />
      {face(x + 14, y + 17, 6.2)}
      <path d={`M${x + 7.8} ${y + 15.4} Q${x + 8.6} ${y + 9.4} ${x + 14} ${y + 9.6} Q${x + 19.6} ${y + 9.4} ${x + 20.2} ${y + 15.4} Q${x + 17.6} ${y + 12} ${x + 14} ${y + 12.6} Q${x + 10.4} ${y + 12} ${x + 7.8} ${y + 15.4} Z`} fill="#2E2826" />
      <g fill="none" stroke="#6B5547" strokeWidth="0.35">
        <rect x={x + 10.1} y={y + 16.2} width="3.3" height="2.6" rx="1.1" />
        <rect x={x + 14.6} y={y + 16.2} width="3.3" height="2.6" rx="1.1" />
        <path d={`M${x + 13.4} ${y + 17} Q${x + 14} ${y + 16.6} ${x + 14.6} ${y + 17}`} />
      </g>
      {/* 奥様：ゆるいウェーブのボブ・パールのイヤリング・ベージュのブラウス */}
      <path d={`M${x + 27} ${y + 46} Q${x + 27} ${y + 26.4} ${x + 36} ${y + 26.4} Q${x + 45} ${y + 26.4} ${x + 45} ${y + 46} Z`} fill="#E9DCCD" />
      <rect x={x + 34.9} y={y + 23} width="2.2" height="4" fill="#EBCDB9" />
      <path d={`M${x + 34.2} ${y + 26.6} Q${x + 36} ${y + 28.4} ${x + 37.8} ${y + 26.6}`} fill="#EBCDB9" />
      {[33, 34.5, 36, 37.5, 39].map((k, i) => <circle key={k} cx={x + k} cy={y + 27.6 + (i === 2 ? 0.7 : i === 1 || i === 3 ? 0.45 : 0)} r="0.45" fill="#FFFFFF" stroke="#E6DCCF" strokeWidth="0.15" />)}
      <path d={`M${x + 33.4} ${y + 26.4} Q${x + 36} ${y + 29.6} ${x + 38.6} ${y + 26.4}`} stroke="#C2AA94" strokeWidth="0.6" fill="none" />
      <path d={`M${x + 29.6} ${y + 22} Q${x + 28.6} ${y + 12} ${x + 36} ${y + 11.4} Q${x + 43.4} ${y + 12} ${x + 42.4} ${y + 22} Q${x + 43} ${y + 24.6} ${x + 41} ${y + 25} L${x + 31} ${y + 25} Q${x + 29} ${y + 24.6} ${x + 29.6} ${y + 22} Z`} fill="#5B4339" />
      {face(x + 36, y + 18.6, 5.6)}
      <path d={`M${x + 30.6} ${y + 17} Q${x + 32} ${y + 12.8} ${x + 36} ${y + 13} Q${x + 40} ${y + 12.8} ${x + 41.4} ${y + 17} Q${x + 38.6} ${y + 14.6} ${x + 34.6} ${y + 15.4} Q${x + 32.4} ${y + 15.8} ${x + 30.6} ${y + 17} Z`} fill="#5B4339" />
      <circle cx={x + 30.6} cy={y + 21.4} r="0.7" fill="#FFFFFF" stroke="#E6DCCF" strokeWidth="0.2" />
      <circle cx={x + 41.4} cy={y + 21.4} r="0.7" fill="#FFFFFF" stroke="#E6DCCF" strokeWidth="0.2" />
      {/* お嬢様（小学生）：前髪＋ハーフアップのお団子・リボンとヘアピン・パステルのショートジャケットとプリーツスカート */}
      <path d={`M${x + 18.5} ${y + 46} L${x + 19.4} ${y + 40} L${x + 30.6} ${y + 40} L${x + 31.5} ${y + 46} Z`} fill="#B9A3C4" />
      {[21, 23.5, 26, 28.5].map((k) => (
        <line key={k} x1={x + k} y1={y + 40.4} x2={x + k - 0.4} y2={y + 46} stroke="#A891B3" strokeWidth="0.35" />
      ))}
      <path d={`M${x + 19} ${y + 40.6} Q${x + 19} ${y + 31} ${x + 25} ${y + 31} Q${x + 31} ${y + 31} ${x + 31} ${y + 40.6} Z`} fill="#F2C9CF" />
      <rect x={x + 24.1} y={y + 28.8} width="1.8" height="2.8" fill="#EBCDB9" />
      <path d={`M${x + 23.6} ${y + 31.4} L${x + 25} ${y + 34} L${x + 26.4} ${y + 31.4}`} fill="#FFFFFF" />
      <circle cx={x + 21.2} cy={y + 18.4} r="2.2" fill="#3A2E2A" />
      <circle cx={x + 28.8} cy={y + 18.4} r="2.2" fill="#3A2E2A" />
      {face(x + 25, y + 25.4, 5)}
      <path d={`M${x + 20} ${y + 24.6} Q${x + 20.4} ${y + 19} ${x + 25} ${y + 19.2} Q${x + 29.6} ${y + 19} ${x + 30} ${y + 24.6} Q${x + 28.4} ${y + 22} ${x + 25} ${y + 22.4} Q${x + 21.6} ${y + 22} ${x + 20} ${y + 24.6} Z`} fill="#3A2E2A" />
      <path d={`M${x + 19.4} ${y + 16.6} l-1.8 -1.2 l0 2.6 Z M${x + 19.4} ${y + 16.6} l1.8 -1.2 l0 2.6 Z`} fill="#E7A2B0" />
      <path d={`M${x + 30.6} ${y + 16.6} l-1.8 -1.2 l0 2.6 Z M${x + 30.6} ${y + 16.6} l1.8 -1.2 l0 2.6 Z`} fill="#E7A2B0" />
      <rect x={x + 27.2} y={y + 20.4} width="2" height="0.7" rx="0.35" fill="#F6E08A" transform={`rotate(-20 ${x + 28.2} ${y + 20.7})`} />
      <path d={`M${x + 25} ${y + 13.6} c-0.7 -1 -2 -0.3 -1.3 0.7 l1.3 1.1 l1.3 -1.1 c0.7 -1 -0.6 -1.7 -1.3 -0.7 Z`} fill="#E3A9A2" />
      {/* チワワ（第87便: メインキャラクターの絵をそのまま縮小。立ち耳・丸い頭・短いマズル・毛色・首輪とハート） */}
      <svg x={x + 33} y={y + 27} width="17" height="21.8" viewBox="0 4 100 128" overflow="visible" dangerouslySetInnerHTML={{ __html: dogSvgInner("happy", "sit") }} />
    </g>
  );
}

/**
 * 南草津皮フ科の建物（第82便: 実際の外観に近づけた）
 * 大きな三角屋根（濃いグレーのふち・木の軒天）、中央の白いタイルの壁と縦長の大きな窓、左右のガラスの入口、木目の外壁、緑の看板。
 * 街の本院にも同じ絵を使えるように、(0,0)〜(60,44) の大きさで描く
 */
export function ClinicBuilding({ x = 0, y = 0, s = 1, label = true }: { x?: number; y?: number; s?: number; label?: boolean }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      {/* 木目の外壁（左右） */}
      <rect x="4" y="21" width="52" height="21" fill="#C9915E" />
      {Array.from({ length: 12 }, (_, i) => (
        <line key={i} x1={5 + i * 4.4} y1="21" x2={5 + i * 4.4} y2="42" stroke="#B57F4E" strokeWidth="0.35" />
      ))}
      {/* 木の軒天（屋根の裏） */}
      <path d="M3 23 L30 4.5 L57 23 L53 23 L30 8.5 L7 23 Z" fill="#B47D4C" />
      {/* 左右の三角の高窓（中は木） */}
      <path d="M8.5 23 L19 15.6 L19 26 L8.5 26 Z" fill="#D9B98F" stroke="#4A4E52" strokeWidth="0.5" />
      <path d="M51.5 23 L41 15.6 L41 26 L51.5 26 Z" fill="#D9B98F" stroke="#4A4E52" strokeWidth="0.5" />
      {/* 中央の白いタイルの壁 */}
      <path d="M19 42 L19 14 L30 7.2 L41 14 L41 42 Z" fill="#F3F1ED" />
      {[18, 24, 30, 36].map((yy) => (
        <line key={yy} x1="19" y1={yy} x2="41" y2={yy} stroke="#E4E0D9" strokeWidth="0.3" />
      ))}
      {/* 中央の縦長の大きな窓 */}
      <path d="M25.5 15.5 L30 12.6 L34.5 15.5 Z" fill="#C9DCE6" stroke="#3F4448" strokeWidth="0.5" />
      <rect x="25.5" y="16.2" width="9" height="11" fill="#CFE2EC" stroke="#3F4448" strokeWidth="0.6" />
      <rect x="25.5" y="28" width="9" height="12.5" fill="#CFE2EC" stroke="#3F4448" strokeWidth="0.6" />
      <path d="M27 18 L29.5 16.6 M27 30 L29.5 28.6" stroke="#FFFFFF" strokeWidth="0.6" opacity="0.8" />
      {/* 緑の看板（縦書き） */}
      {[0, 1, 2, 3, 4].map((i) => (
        <rect key={i} x="37.2" y={18 + i * 3.4} width="1.8" height="2.4" rx="0.3" fill="#3E9A5A" />
      ))}
      {/* 左右のガラスの入口 */}
      <rect x="9" y="27" width="10" height="15" fill="#DCE6EA" stroke="#3F4448" strokeWidth="0.6" />
      <line x1="14" y1="27" x2="14" y2="42" stroke="#3F4448" strokeWidth="0.4" />
      <rect x="41" y="27" width="10" height="15" fill="#DCE6EA" stroke="#3F4448" strokeWidth="0.6" />
      <line x1="46" y1="27" x2="46" y2="42" stroke="#3F4448" strokeWidth="0.4" />
      <rect x="47.2" y="31" width="2.6" height="3" fill="#3E9A5A" opacity="0.8" />
      {/* 屋根のふち（濃いグレー） */}
      <path d="M2 24 L30 3.4 L58 24" stroke="#4F5357" strokeWidth="2.4" fill="none" strokeLinejoin="round" />
      <line x1="3" y1="24" x2="3" y2="42" stroke="#4F5357" strokeWidth="1.6" />
      <line x1="57" y1="24" x2="57" y2="42" stroke="#4F5357" strokeWidth="1.6" />
      <rect x="1" y="42" width="58" height="1.6" fill="#8A8E92" />
      {label && (
        <text x="30" y="49" textAnchor="middle" fontSize="4.6" fill="#4A5650" fontFamily={HAND}>
          南草津皮フ科
        </text>
      )}
    </g>
  );
}

export function QualityWorldWall({ wishes, hidden = [] }: { wishes?: string[]; hidden?: string[] } = {}) {
  const show = (id: string) => !hidden.includes(id);
  const wishWords = (wishes && wishes.some((w) => w.trim()) ? wishes : ["クリニックの発展", "大切な仲間", "挑戦・成長", "幸せな未来"]).filter((w) => w.trim()).slice(0, 4);
  const v = spot("values");
  const c = spot("clinic");
  const f = spot("family");
  const st = spot("staff");
  const hi = spot("history");
  const fu = spot("future");
  const wi = spot("wish");
  const gr = spot("growth");
  const vi = spot("vision");
  return (
    <g>
      {/* 大切にしている価値観（手書き） */}
      {/* 理念（第84便: 木の額・濃い文字・中央揃え。ほかの額より少し大きく。文言はそのまま） */}
      {show("values") && (
        <g>
          <rect x={v.x + 1.2} y={v.y + 1.6} width={v.w} height={v.h} fill="#000" opacity="0.08" />
          <rect x={v.x} y={v.y} width={v.w} height={v.h} rx="0.8" fill="#B48E67" />
          <rect x={v.x + 1} y={v.y + 1} width={v.w - 2} height={v.h - 2} rx="0.5" fill="none" stroke="#C9A57E" strokeWidth="0.5" />
          <rect x={v.x + 3} y={v.y + 3} width={v.w - 6} height={v.h - 6} fill="#FFFDF8" />
          <text x={v.x + v.w / 2} y={v.y + 9.2} textAnchor="middle" fontSize="3.4" letterSpacing="1.2" fill="#6B5A4E">
            理念
          </text>
          <text x={v.x + v.w / 2} y={v.y + 17.2} textAnchor="middle" fontSize="6.2" fontWeight="700" fill="#2F3A34" fontFamily="'Hiragino Mincho ProN','Yu Mincho','Noto Serif JP',serif">
            感謝、誠実、分かち愛
          </text>
          <text x={v.x + v.w / 2} y={v.y + 23.6} textAnchor="middle" fontSize="4" fill="#38443E">
            変化を楽しむ最高のチーム医療
          </text>
        </g>
      )}

      {/* 南草津皮フ科（中央の大きな額） */}
      {show("clinic") && (<Frame id="clinic" kind="charcoal">
        <rect x={c.x + 2} y={c.y + 2} width={c.w - 4} height={c.h - 4} fill="#E3EEF3" />
        <rect x={c.x + 2} y={c.y + c.h - 14} width={c.w - 4} height="12" fill="#DCE5D6" />
        <ClinicBuilding x={c.x + 4} y={c.y + 3} s={1} />
      </Frame>)}

      {/* 院長・奥様・小学生のお嬢様・チワワ */}
      {/* 院長・奥様・小学生のお嬢様・チワワ（第85便：かわいく、おしゃれに。院長は穏やか、奥様は上品、お嬢様は韓国風のファッションと髪飾り） */}
      {show("family") && (<Frame id="family" kind="charcoal">
        <rect x={f.x + 2} y={f.y + 2} width={f.w - 4} height={f.h - 4} fill="#F4EFEA" />
        <ellipse cx={f.x + f.w / 2} cy={f.y + f.h - 4} rx={f.w / 2 - 4} ry="3" fill="#E6DED6" />
        <FamilyPortrait x={f.x} y={f.y} />
      </Frame>)}

      {/* 大切な仲間（院長・女性医師・スタッフ10名の12名） */}
      {show("staff") && (<Frame id="staff">
        {/* 第99便: 写真の背景をやさしいグラデーションに、小さなハートときらきら */}
        <defs>
          <linearGradient id="staffBg" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#FBEFEF" />
            <stop offset="1" stopColor="#EAF1EA" />
          </linearGradient>
        </defs>
        <rect x={st.x + 2} y={st.y + 2} width={st.w - 4} height={st.h - 4} fill="url(#staffBg)" />

        {/* 第82便: 当院のユニフォーム（紺のスクラブ）・ベージュのジャケット1名・白衣の女性医師1名。写真ではなくイラスト */}
        {[
          { hair: "#2E2724", style: "pony", glasses: true },
          { hair: "#3A302B", style: "long" },
          { hair: "#2E2724", style: "bob" },
          { hair: "#4A3A33", style: "bun", glasses: true },
          { hair: "#3A302B", style: "pony" },
          { hair: "#2E2724", style: "bob", coat: true, glasses: true },
        ].map((p, i) => (
          <Person key={`b${i}`} x={st.x + 10 + i * 12.6} y={st.y + 14} s={0.9} hair={p.hair} style={p.style as "bob"} uniform={!p.coat} coat={p.coat} glasses={p.glasses} />
        ))}
        {/* 第83便: 院長（男性医師・白衣）を加えて12名 */}
        {[
          { hair: "#3A302B", style: "long" },
          { hair: "#2E2724", style: "bob" },
          { hair: "#26201D", style: "short", coat: true, tie: true },
          { hair: "#4A3A33", style: "bob" },
          { hair: "#2E2724", style: "pony" },
          { hair: "#3A302B", style: "bun" },
        ].map((p, i) => (
          <Person key={`f${i}`} x={st.x + 16.3 + i * 12.6} y={st.y + 25} s={0.96} hair={p.hair} style={p.style as "bob"} uniform={!p.coat} coat={p.coat} tie={p.tie} />
        ))}
      </Frame>)}

      {/* クリニックの歴史（手描きの年表） */}
      {show("history") && (<Frame id="history" kind="paper">
        <text x={hi.x + hi.w / 2} y={hi.y + 9} textAnchor="middle" fontSize="4.6" fill="#6B5A4E" fontFamily={HAND}>
          当院の歩み
        </text>
        <line x1={hi.x + 5} y1={hi.y + 17} x2={hi.x + hi.w - 5} y2={hi.y + 17} stroke="#8C7A68" strokeWidth="0.7" />
        {[0, 1, 2, 3].map((i) => (
          <circle key={i} cx={hi.x + 7 + i * 8.8} cy={hi.y + 17} r="1.5" fill={["#A9BBA8", "#9FB1C2", "#C2A09B", "#D9B86A"][i]} />
        ))}
      </Frame>)}

      {/* 幸せな未来（クレヨン画：朝日に向かう道） */}
      {show("vision") && (<Frame id="vision" kind="paper">
        <rect x={vi.x + 2} y={vi.y + 2} width={vi.w - 4} height={vi.h - 4} fill="#FDF4E6" />
        <circle cx={vi.x + vi.w / 2} cy={vi.y + 14} r="4.6" fill="#F2C38B" />
        <path d={`M${vi.x + 2} ${vi.y + 18} Q${vi.x + 14} ${vi.y + 11} ${vi.x + 23} ${vi.y + 17} Q${vi.x + 34} ${vi.y + 10} ${vi.x + vi.w - 2} ${vi.y + 17} L${vi.x + vi.w - 2} ${vi.y + vi.h - 2} L${vi.x + 2} ${vi.y + vi.h - 2} Z`} fill="#A9BBA8" />
        <path d={`M${vi.x + vi.w / 2 - 1} ${vi.y + 18} L${vi.x + vi.w / 2 + 1} ${vi.y + 18} L${vi.x + vi.w / 2 + 7} ${vi.y + vi.h - 2} L${vi.x + vi.w / 2 - 7} ${vi.y + vi.h - 2} Z`} fill="#EFE5D6" />
      </Frame>)}

      {/* 未来の美容棟（鉛筆の下描き。本院と同じ三角屋根） */}
      {show("future") && (<Frame id="future" kind="paper">
        <g fill="none" stroke="#8C7A68" strokeWidth="0.6" strokeDasharray="1.4 0.9">
          <path d={`M${fu.x + 9} ${fu.y + 27} L${fu.x + 9} ${fu.y + 14} L${fu.x + 21} ${fu.y + 6} L${fu.x + 33} ${fu.y + 14} L${fu.x + 33} ${fu.y + 27} Z`} />
          <path d={`M${fu.x + 16} ${fu.y + 24} L${fu.x + 16} ${fu.y + 15} L${fu.x + 21} ${fu.y + 11.5} L${fu.x + 26} ${fu.y + 15} L${fu.x + 26} ${fu.y + 24} Z`} />
        </g>
        <path d={`M${fu.x + 35} ${fu.y + 4} l1.1 2.4 2.6 0.3 -1.9 1.8 0.5 2.6 -2.3 -1.3 -2.3 1.3 0.5 -2.6 -1.9 -1.8 2.6 -0.3 Z`} fill="#E8C76A" />
        <text x={fu.x + fu.w / 2} y={fu.y + fu.h - 2.5} textAnchor="middle" fontSize="4.2" fill="#6B5A4E" fontFamily={HAND}>
          未来の美容棟
        </text>
      </Frame>)}

      {/* 実現したい願望（紙に手書きの言葉） */}
      {show("wish") && (<Frame id="wish" kind="paper">
        {wishWords.map((t, i) => (
          <g key={`${i}-${t}`}>
            <path d={`M${wi.x + 4} ${wi.y + 8 + i * 8.6} l1.4 1.4 2.6 -3`} stroke={["#789480", "#C27C7B", "#8198AD", "#D9B86A"][i]} strokeWidth="0.8" fill="none" strokeLinecap="round" />
            <text x={wi.x + 9.5} y={wi.y + 9.6 + i * 8.6} fontSize="4.1" fill="#5A4E46" fontFamily={HAND}>
              {t}
            </text>
          </g>
        ))}
      </Frame>)}

      {/* クリニックの発展・挑戦と成長（右肩上がりの手描きグラフ） */}
      {show("growth") && (<Frame id="growth" kind="white">
        {[0, 1, 2, 3].map((i) => (
          <rect key={i} x={gr.x + 7 + i * 6.4} y={gr.y + 22 - i * 4} width="4" height={4 + i * 4} rx="0.6" fill={["#C7D1C0", "#AFC1AD", "#8FA88E", "#728E72"][i]} />
        ))}
        <path d={`M${gr.x + 7} ${gr.y + 18} Q${gr.x + 18} ${gr.y + 14} ${gr.x + 29} ${gr.y + 6}`} stroke="#C27C7B" strokeWidth="0.8" fill="none" />
        <path d={`M${gr.x + 29} ${gr.y + 6} l-3 0.4 M${gr.x + 29} ${gr.y + 6} l-0.8 2.8`} stroke="#C27C7B" strokeWidth="0.8" />
      </Frame>)}
    </g>
  );
}
