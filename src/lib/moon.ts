// 第78便: 月齢（0〜29.5）。2000-01-06 18:14 UTC の新月からの経過で計算（±半日ほどの近似）
const SYNODIC = 29.530588853;
const NEW_MOON = Date.UTC(2000, 0, 6, 18, 14);
export function moonAge(d: Date): number {
  const days = (d.getTime() - NEW_MOON) / 86400000;
  return ((days % SYNODIC) + SYNODIC) % SYNODIC;
}
/** 月の明るい部分の形（中心 cx,cy・半径 r の円の中）。新月に近いときは null（描かない） */
export function moonPath(age: number, cx: number, cy: number, r: number): string | null {
  const phase = age / SYNODIC; // 0新月 0.5満月
  if (phase < 0.03 || phase > 0.97) return null;
  const waxing = phase < 0.5;
  // 明暗の境目の楕円の横半径（-r〜r）
  const k = Math.cos(phase * 2 * Math.PI) * r;
  const top = `${cx} ${cy - r}`;
  const bot = `${cx} ${cy + r}`;
  // 右側が明るい（満ちていく）／左側が明るい（欠けていく）。北半球の見え方
  const outer = waxing ? 1 : 0;
  const inner = k > 0 ? (waxing ? 0 : 1) : waxing ? 1 : 0;
  return `M${top} A${r} ${r} 0 0 ${outer} ${bot} A${Math.abs(k).toFixed(1)} ${r} 0 0 ${inner} ${top} Z`;
}
