"use client";

// 第50便: ポータルのシンボル犬（院長の愛犬がモデルのブラックタンチワワ）を、全身で動かす。
// - いつも同じ子（固定）。月ごとの当番ではない
// - まばたき・しっぽふりふり・呼吸・耳ぴくっ。歩くときは4本の足を交互に動かす
// - 動きを控える設定の端末（prefers-reduced-motion）では止めて出す（globals.css）
// 絵は parts.ts（固定の絵だけ。外から入る文字は入れない）
import { DOG_PARTS as P } from "./parts";

export type DogMood = "idle" | "happy" | "sleepy" | "sulky" | "curious";
export type DogPose = "sit" | "walk";

const FACE: Record<DogMood, { eyes: keyof typeof P.eyes; mouth: keyof typeof P.mouth; brows: keyof typeof P.brows }> = {
  idle: { eyes: "base", mouth: "base", brows: "base" },
  happy: { eyes: "smile", mouth: "open", brows: "base" },
  sleepy: { eyes: "sleep", mouth: "small", brows: "soft" },
  sulky: { eyes: "base", mouth: "small", brows: "soft" },
  curious: { eyes: "big", mouth: "o", brows: "up" },
};

function build(mood: DogMood, pose: DogPose): string {
  const f = FACE[mood];
  const body =
    pose === "walk"
      ? `<g class="pd-leg pd-leg-a">${P.standBackL}</g><g class="pd-leg pd-leg-b">${P.standBackR}</g>${P.standBody}<g class="pd-leg pd-leg-b">${P.standFrontL}</g><g class="pd-leg pd-leg-a">${P.standFrontR}</g>`
      : P.sit;
  const lower = `<g transform="translate(0 -7)"><g class="pd-tail">${P.tail}</g><g class="pd-body">${body}</g></g>`;
  const head = `<g class="pd-head"><g class="pd-ear pd-ear-l">${P.earL}</g><g class="pd-ear pd-ear-r">${P.earR}</g>${P.face}${P.brows[f.brows]}<g class="pd-eyes">${P.eyes[f.eyes]}</g>${P.muzzle}${P.mouth[f.mouth]}${P.cheeks}${P.collar}</g>`;
  const extra =
    mood === "happy"
      ? `<g class="pd-hearts"><g transform="translate(80 26) scale(0.8)">${P.heart}</g><g transform="translate(16 36) scale(0.6)">${P.heart}</g></g>`
      : mood === "sleepy"
        ? `<text class="pd-zz" x="74" y="30" font-size="10" font-weight="700" fill="#3C4F3D">z</text>`
        : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 4 100 128" width="100%" height="100%" style="overflow:visible">${lower}${head}${extra}</svg>`;
}

export function PortalDog({
  mood = "idle",
  pose = "sit",
  size = 96,
  label = "ポータルのチワワ",
}: {
  mood?: DogMood;
  pose?: DogPose;
  /** 横の大きさ（px）。縦は 1.28 倍 */
  size?: number;
  label?: string;
}) {
  return (
    <span
      role="img"
      aria-label={label}
      className={`pd-root pd-${mood} pd-${pose}`}
      style={{ display: "inline-block", width: size, height: Math.round(size * 1.28) }}
      // 固定の絵（parts.ts）だけを組み立てている
      dangerouslySetInnerHTML={{ __html: build(mood, pose) }}
    />
  );
}
