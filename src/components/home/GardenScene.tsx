// 第35便: みんなで育てる庭（マスコットの舞台の背景）
// レベルが上がるほど、芝生が広がり、花・木・家がふえる。色はやわらかいセージ系でそろえる。
export function GardenScene({ level }: { level: number }) {
  const L = Math.max(1, Math.min(9, level));
  const grassW = Math.min(400, 120 + (L - 1) * 40); // 芝生の幅（まん中から広がる）
  const gx = (400 - grassW) / 2;
  const flowers = Array.from({ length: Math.min(14, (L - 1) * 2) }, (_, i) => {
    const x = gx + 10 + ((i * 53) % Math.max(20, grassW - 20));
    const y = 168 + ((i * 7) % 14);
    const c = ["#E6B7C1", "#F3D98B", "#C9B6E4", "#F2C6A8"][i % 4];
    return { x, y, c };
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
      className="pointer-events-none absolute inset-0 h-full w-full"
      aria-hidden="true"
    >
      <rect x="0" y="0" width="400" height="190" fill="#EFF3EE" />
      {L >= 2 && <circle cx="365" cy="70" r="14" fill="#F6E3A6" />}
      {/* 地面と芝生 */}
      <rect x="0" y="160" width="400" height="30" fill="#E3DCCF" />
      <rect x={gx} y="156" width={grassW} height="34" rx="10" fill="#BFD3B9" style={{ transition: "all 1s ease" }} />
      {/* 家 */}
      {houses.map((h, i) => (
        <g key={`h${i}`}>
          <rect x={h.x - 16} y="130" width="32" height="28" fill="#FBF8F3" stroke="#DCD6CC" />
          <polygon points={`${h.x - 21},131 ${h.x},114 ${h.x + 21},131`} fill={h.roof} />
          <rect x={h.x - 4} y="144" width="8" height="14" fill="#A69E92" />
        </g>
      ))}
      {/* 木 */}
      {trees.map((t, i) => (
        <g key={`t${i}`}>
          <rect x={t.x - 3} y="138" width="6" height="22" fill="#A88C77" />
          <circle cx={t.x} cy="132" r="15" fill="#8FA38C" />
        </g>
      ))}
      {/* 花 */}
      {flowers.map((f, i) => (
        <g key={`f${i}`}>
          <line x1={f.x} y1={f.y} x2={f.x} y2={f.y + 6} stroke="#8FA38C" strokeWidth="1.5" />
          <circle cx={f.x} cy={f.y} r="3" fill={f.c} />
        </g>
      ))}
    </svg>
  );
}
