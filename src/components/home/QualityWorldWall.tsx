// 第79便: チワワの部屋の壁に飾る「上質世界」（アチーブメントの学び）
// 大切な人・大切な場所・価値観・願望・実現したい未来を、額縁の写真・手描きの絵・手書きの言葉で飾る。
// - ログイン前の表紙でも出すので、実在の家族やスタッフの写真は使わず、すべてイラスト（後から差し替えられる仮の絵）
// - ホームでは額を押すと、関係する画面（当院の歩み・メンバー紹介・年間計画・理念・私のポートフォリオ）が開く（WALL_SPOTS）
// - 将来は管理画面から、写真・手描きの絵・願望の言葉・額縁・位置・公開範囲を差し替えられるようにする（予定）
// 座標は部屋の絵（viewBox 0 -70 400 260）の中の値

export type WallSpot = { id: string; label: string; href: string; x: number; y: number; w: number; h: number };

/** 額の位置と、押したときに開く画面 */
export const WALL_SPOTS: WallSpot[] = [
  { id: "values", label: "大切にしている価値観（理念・院長の想い）", href: "/philosophy", x: 168, y: -54, w: 64, h: 24 },
  { id: "clinic", label: "南草津皮フ科（当院の歩み）", href: "/ayumi", x: 170, y: -20, w: 60, h: 44 },
  { id: "family", label: "院長の家族とチワワ", href: "/philosophy", x: 256, y: -52, w: 48, h: 38 },
  { id: "staff", label: "スタッフ・大切な仲間（メンバー紹介）", href: "/members", x: 312, y: -52, w: 70, h: 38 },
  { id: "history", label: "クリニックの歴史（当院の歩み）", href: "/ayumi", x: 256, y: -4, w: 44, h: 30 },
  { id: "future", label: "未来の美容棟（年間計画）", href: "/gantt", x: 306, y: -6, w: 44, h: 34 },
  { id: "wish", label: "実現したい願望（私のポートフォリオ）", href: "/my-growth", x: 356, y: -6, w: 32, h: 40 },
  { id: "vision", label: "将来のビジョン（年間計画）", href: "/gantt", x: 52, y: -64, w: 60, h: 30 },
];

const spot = (id: string) => WALL_SPOTS.find((s) => s.id === id)!;

/** 額縁（木の枠＋アイボリーの台紙）。手描きの紙はテープ留め */
function Frame({ id, kind = "wood", children }: { id: string; kind?: "wood" | "white" | "paper" | "cork"; children: React.ReactNode }) {
  const { x, y, w, h } = spot(id);
  if (kind === "paper") {
    return (
      <g>
        <rect x={x + 1} y={y + 1.5} width={w} height={h} fill="#000" opacity="0.06" />
        <rect x={x} y={y} width={w} height={h} fill="#FFFDF8" />
        <rect x={x + w / 2 - 6} y={y - 2} width="12" height="4" fill="#E6D3B3" opacity="0.85" transform={`rotate(-4 ${x + w / 2} ${y})`} />
        {children}
      </g>
    );
  }
  if (kind === "cork") {
    return (
      <g>
        <rect x={x + 1} y={y + 1.5} width={w} height={h} rx="1.5" fill="#000" opacity="0.07" />
        <rect x={x} y={y} width={w} height={h} rx="1.5" fill="#B08D69" />
        <rect x={x + 2} y={y + 2} width={w - 4} height={h - 4} fill="#D9BE98" />
        {children}
      </g>
    );
  }
  const border = kind === "wood" ? "#9C7B5E" : "#F4EEE6";
  return (
    <g>
      <rect x={x + 1} y={y + 1.5} width={w} height={h} rx="1" fill="#000" opacity="0.07" />
      <rect x={x} y={y} width={w} height={h} rx="1" fill={border} stroke={kind === "white" ? "#D8CBB9" : "none"} strokeWidth="0.6" />
      <rect x={x + 3} y={y + 3} width={w - 6} height={h - 6} fill="#FBF7F0" />
      {children}
    </g>
  );
}

function Person({ x, y, s = 1, hair = "#5A4A42", body = "#A9BBA8" }: { x: number; y: number; s?: number; hair?: string; body?: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M-5 14 Q-5 6 0 6 Q5 6 5 14 Z" fill={body} />
      <circle cx="0" cy="2.4" r="3.4" fill="#F1D9C6" />
      <path d="M-3.6 1.6 Q-3 -1.8 0 -1.6 Q3 -1.8 3.6 1.6 Q2 0 0 0.2 Q-2 0 -3.6 1.6 Z" fill={hair} />
    </g>
  );
}

export function QualityWorldWall() {
  const v = spot("values");
  const c = spot("clinic");
  const f = spot("family");
  const st = spot("staff");
  const hi = spot("history");
  const fu = spot("future");
  const wi = spot("wish");
  const vi = spot("vision");
  return (
    <g>
      {/* 大切にしている価値観（手書きの言葉） */}
      <Frame id="values" kind="white">
        <text x={v.x + v.w / 2} y={v.y + v.h / 2 + 2} textAnchor="middle" fontSize="6.2" fill="#6B5A4E" fontFamily="'Klee One','Hiragino Mincho ProN','Yu Mincho',serif">
          感謝・誠実・分かち愛
        </text>
      </Frame>

      {/* 南草津皮フ科クリニック */}
      <Frame id="clinic">
        <rect x={c.x + 3} y={c.y + 3} width={c.w - 6} height={c.h - 6} fill="#DCEAF2" />
        <rect x={c.x + 3} y={c.y + c.h - 12} width={c.w - 6} height="9" fill="#C9D3C3" />
        <rect x={c.x + 14} y={c.y + 13} width="32" height="22" fill="#FBF8F3" />
        <path d={`M${c.x + 11} ${c.y + 14} L${c.x + 30} ${c.y + 6} L${c.x + 49} ${c.y + 14} Z`} fill="#8FA88E" />
        {[0, 1, 2].map((i) => (
          <rect key={i} x={c.x + 17 + i * 9} y={c.y + 17} width="6" height="5" fill="#B9CFE0" />
        ))}
        <rect x={c.x + 27} y={c.y + 26} width="6" height="9" fill="#C2A09B" />
        <text x={c.x + c.w / 2} y={c.y + c.h - 5} textAnchor="middle" fontSize="4.4" fill="#4A5650">
          南草津皮フ科
        </text>
      </Frame>

      {/* 院長と奥様・お嬢様・チワワ（イラスト） */}
      <Frame id="family">
        <rect x={f.x + 3} y={f.y + 3} width={f.w - 6} height={f.h - 6} fill="#F6EEE4" />
        <Person x={f.x + 13} y={f.y + 12} s={1.15} hair="#3F3530" body="#8198AD" />
        <Person x={f.x + 25} y={f.y + 13} s={1.05} hair="#5A4238" body="#C2A09B" />
        <Person x={f.x + 35} y={f.y + 19} s={0.78} hair="#4A3A33" body="#E3C4A8" />
        {/* チワワ（小さく） */}
        <g transform={`translate(${f.x + 41} ${f.y + 27})`}>
          <ellipse cx="0" cy="2" rx="3.4" ry="2" fill="#3F3836" />
          <circle cx="-2.6" cy="-0.6" r="2" fill="#3F3836" />
          <path d="M-4 -2 L-3.6 -4.6 L-2.4 -2.4 Z M-1.6 -2.4 L-0.8 -4.6 L-0.4 -1.8 Z" fill="#3F3836" />
          <circle cx="-3" cy="0" r="0.6" fill="#D9A877" />
        </g>
      </Frame>

      {/* スタッフ・大切な仲間（イラスト） */}
      <Frame id="staff">
        <rect x={st.x + 3} y={st.y + 3} width={st.w - 6} height={st.h - 6} fill="#EEF2EC" />
        {[0, 1, 2, 3, 4].map((i) => (
          <Person key={`b${i}`} x={st.x + 12 + i * 11.5} y={st.y + 17} s={0.85} hair={i % 2 ? "#5A4238" : "#3F3530"} body={["#A9BBA8", "#C2A09B", "#9FB1C2", "#D8B7B3", "#B9A3C4"][i]} />
        ))}
        {[0, 1, 2, 3].map((i) => (
          <Person key={`f${i}`} x={st.x + 17.5 + i * 11.5} y={st.y + 24} s={0.85} hair={i % 2 ? "#3F3530" : "#6B5048"} body={["#E3C4A8", "#A9BBA8", "#C9B9A6", "#9FB1C2"][i]} />
        ))}
      </Frame>

      {/* クリニックの歴史（手描きの年表） */}
      <Frame id="history" kind="paper">
        <line x1={hi.x + 5} y1={hi.y + 18} x2={hi.x + hi.w - 5} y2={hi.y + 18} stroke="#8C7A68" strokeWidth="0.8" />
        {[0, 1, 2, 3].map((i) => (
          <circle key={i} cx={hi.x + 7 + i * 10} cy={hi.y + 18} r="1.6" fill={["#A9BBA8", "#9FB1C2", "#C2A09B", "#D9B86A"][i]} />
        ))}
        <text x={hi.x + hi.w / 2} y={hi.y + 10} textAnchor="middle" fontSize="5" fill="#6B5A4E">
          当院の歩み
        </text>
      </Frame>

      {/* 未来の美容棟（鉛筆の下描き） */}
      <Frame id="future" kind="paper">
        <g fill="none" stroke="#8C7A68" strokeWidth="0.7" strokeDasharray="1.6 1">
          <rect x={fu.x + 9} y={fu.y + 10} width="26" height="16" />
          <path d={`M${fu.x + 7} ${fu.y + 11} L${fu.x + 22} ${fu.y + 4} L${fu.x + 37} ${fu.y + 11}`} />
          <rect x={fu.x + 19} y={fu.y + 18} width="6" height="8" />
        </g>
        <path d={`M${fu.x + 36} ${fu.y + 4} l1.2 2.6 2.8 0.3 -2.1 1.9 0.6 2.8 -2.5 -1.4 -2.5 1.4 0.6 -2.8 -2.1 -1.9 2.8 -0.3 Z`} fill="#E8C76A" />
        <text x={fu.x + fu.w / 2} y={fu.y + fu.h - 2.5} textAnchor="middle" fontSize="4.6" fill="#6B5A4E">
          未来の美容棟
        </text>
      </Frame>

      {/* 実現したい願望（コルクボードの手書きメモ） */}
      <Frame id="wish" kind="cork">
        <rect x={wi.x + 4} y={wi.y + 5} width="12" height="11" fill="#F6E7A8" transform={`rotate(-5 ${wi.x + 10} ${wi.y + 10})`} />
        <rect x={wi.x + 17} y={wi.y + 7} width="11" height="10" fill="#F2D0CC" transform={`rotate(4 ${wi.x + 22} ${wi.y + 12})`} />
        <rect x={wi.x + 6} y={wi.y + 20} width="20" height="14" fill="#FFFDF8" transform={`rotate(-2 ${wi.x + 16} ${wi.y + 27})`} />
        <text x={wi.x + 10} y={wi.y + 13} textAnchor="middle" fontSize="5.5" fill="#8C6E58" fontFamily="'Klee One',serif">
          夢
        </text>
        <text x={wi.x + 16} y={wi.y + 29} textAnchor="middle" fontSize="4" fill="#6B5A4E" fontFamily="'Klee One',serif">
          ありがとう
        </text>
        {[[wi.x + 10, wi.y + 5], [wi.x + 22, wi.y + 7], [wi.x + 16, wi.y + 20]].map(([px, py], i) => (
          <circle key={i} cx={px} cy={py} r="1" fill={["#C27C7B", "#789480", "#8198AD"][i]} />
        ))}
      </Frame>

      {/* 将来のビジョン（クレヨンの絵：朝日に向かう道） */}
      <Frame id="vision" kind="paper">
        <rect x={vi.x + 2} y={vi.y + 2} width={vi.w - 4} height={vi.h - 4} fill="#FDF4E6" />
        <circle cx={vi.x + vi.w / 2} cy={vi.y + 16} r="5" fill="#F2C38B" />
        <path d={`M${vi.x + 2} ${vi.y + 20} Q${vi.x + 16} ${vi.y + 12} ${vi.x + 28} ${vi.y + 19} Q${vi.x + 42} ${vi.y + 11} ${vi.x + vi.w - 2} ${vi.y + 19} L${vi.x + vi.w - 2} ${vi.y + vi.h - 2} L${vi.x + 2} ${vi.y + vi.h - 2} Z`} fill="#A9BBA8" />
        <path d={`M${vi.x + vi.w / 2 - 1} ${vi.y + 20} L${vi.x + vi.w / 2 + 1} ${vi.y + 20} L${vi.x + vi.w / 2 + 8} ${vi.y + vi.h - 2} L${vi.x + vi.w / 2 - 8} ${vi.y + vi.h - 2} Z`} fill="#E9DFD0" />
      </Frame>
    </g>
  );
}
