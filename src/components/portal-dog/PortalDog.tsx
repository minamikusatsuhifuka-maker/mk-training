"use client";

// 第50便: ポータルのシンボル犬（院長の愛犬がモデルのブラックタンチワワ）を、全身で動かす。
// - いつも同じ子（固定）。月ごとの当番ではない
// - まばたき・しっぽふりふり・呼吸・耳ぴくっ
// - 第53便: 歩く・においをかぐ・伏せは横向きの体（進む向きを向く）。足は対角の2本ずつ交互に動かす（犬の歩き方）
//   顔はこちらを向いたまま（親しみやすさのため）。左へ進むときは呼ぶ側で左右反転する
// - 動きを控える設定の端末（prefers-reduced-motion）では止めて出す（globals.css）
// 絵は parts.ts（固定の絵だけ。外から入る文字は入れない）
import { DOG_PARTS as P } from "./parts";
import type { DogHat } from "@/lib/portal-dog-days";

// 第55便: 特別な日の帽子（耳のあいだ・顔の上には描かない）
const HATS: Record<DogHat, string> = {
  santa: '<path d="M38 40 Q50 18 64 38 Z" fill="#C9545A"/><rect x="36" y="37" width="30" height="5" rx="2.5" fill="#FBFAF7"/><circle cx="51" cy="20" r="3" fill="#FBFAF7"/>',
  newyear: '<path d="M40 38 Q50 32 60 38 L58 42 Q50 37 42 42 Z" fill="#C9545A"/><circle cx="50" cy="36" r="2.5" fill="#F2C46A"/>',
  witch: '<ellipse cx="50" cy="40" rx="16" ry="3.6" fill="#F0A04B"/><path d="M40 40 Q50 22 59 13 Q56 26 60 40 Z" fill="#F4B25E"/><rect x="41" y="34.5" width="18.5" height="3.4" fill="#9B7BC4"/>',
};

export type DogMood = "idle" | "happy" | "sleepy" | "sulky" | "curious";
export type DogPose = "sit" | "walk" | "sniff" | "lie";

const FACE: Record<DogMood, { eyes: keyof typeof P.eyes; mouth: keyof typeof P.mouth; brows: keyof typeof P.brows }> = {
  idle: { eyes: "base", mouth: "base", brows: "base" },
  happy: { eyes: "smile", mouth: "open", brows: "base" },
  sleepy: { eyes: "sleep", mouth: "small", brows: "soft" },
  sulky: { eyes: "base", mouth: "small", brows: "soft" },
  curious: { eyes: "big", mouth: "o", brows: "up" },
};

const C = "#6B615D";
const CL = "#575049";
const T = "#E2B488";
const DARK = "#5E5550";

/** 横向きの足（腰を軸に振る）。far=奥の足（少し暗い） */
function sideLeg(x: number, cls: string, far: boolean): string {
  const hx = x + 3.5;
  return `<g class="pd-leg ${cls}" style="transform-origin:${hx}px 106px"><rect x="${x}" y="104" width="7" height="20" rx="3.5" fill="${far ? DARK : C}" stroke="${CL}" stroke-width="1.2"/><ellipse cx="${hx + 0.8}" cy="124" rx="4.6" ry="2.6" fill="${T}"/></g>`;
}

function headSvg(f: (typeof FACE)[DogMood], hat: DogHat | null): string {
  return `<g class="pd-ear pd-ear-l">${P.earL}</g><g class="pd-ear pd-ear-r">${P.earR}</g>${P.face}${P.brows[f.brows]}<g class="pd-eyes">${P.eyes[f.eyes]}</g>${P.muzzle}${P.mouth[f.mouth]}${P.cheeks}${P.collar}${hat ? HATS[hat] : ""}`;
}

function build(mood: DogMood, pose: DogPose, hat: DogHat | null): string {
  const f = FACE[pose === "lie" ? "sleepy" : mood];
  let body: string;
  if (pose === "sit") {
    const lower = `<g transform="translate(0 -7)"><g class="pd-tail" style="transform-origin:64px 112px">${P.tail}</g><g class="pd-body">${P.sit}</g></g>`;
    body = `${lower}<g class="pd-head" style="transform-origin:50px 84px">${headSvg(f, hat)}</g>`;
  } else if (pose === "lie") {
    // 伏せ：体を低く、前足を前へのばして、あごをのせて眠る
    const tail = `<g class="pd-tail" style="transform-origin:28px 114px"><path d="M28 114 Q14 116 12 124" stroke="${C}" stroke-width="4.5" fill="none" stroke-linecap="round"/></g>`;
    const trunk = `<g class="pd-body" style="transform-origin:48px 124px"><ellipse cx="34" cy="121" rx="10" ry="6.5" fill="${C}" stroke="${CL}" stroke-width="1.4"/><ellipse cx="48" cy="114" rx="23" ry="11" fill="${C}" stroke="${CL}" stroke-width="1.5"/><ellipse cx="64" cy="118" rx="6.5" ry="5.5" fill="${T}"/><ellipse cx="29" cy="126" rx="6" ry="2.6" fill="${T}"/></g>`;
    const paws = `<rect x="62" y="119" width="22" height="7" rx="3.5" fill="${C}" stroke="${CL}" stroke-width="1.2"/><ellipse cx="84" cy="123" rx="4.4" ry="3" fill="${T}"/>`;
    body = `${tail}${trunk}<g class="pd-head" style="transform-origin:70px 110px"><g transform="translate(72 96) scale(0.7) translate(-50 -62)">${headSvg(f, hat)}</g></g>${paws}`;
  } else {
    // 横向きで立つ（歩く・においをかぐ）
    const legs = pose === "walk";
    const tail = `<g class="pd-tail" style="transform-origin:28px 98px"><path d="M28 98 Q15 95 16 83 Q17 76 24 79" stroke="${C}" stroke-width="5" fill="none" stroke-linecap="round"/></g>`;
    const trunk = `<ellipse cx="48" cy="100" rx="23" ry="13" fill="${C}" stroke="${CL}" stroke-width="1.5"/><ellipse cx="64" cy="104" rx="7.5" ry="7.5" fill="${T}"/>`;
    const head = `<g class="pd-head pd-head-side" style="transform-origin:64px 92px"><g transform="translate(72 74) scale(0.74) translate(-50 -62)">${headSvg(f, hat)}</g></g>`;
    body =
      `<g class="pd-body-side" style="transform-origin:48px 124px">` +
      tail +
      sideLeg(31, legs ? "pd-leg-b" : "", true) +
      sideLeg(60, legs ? "pd-leg-a" : "", true) +
      trunk +
      sideLeg(37, legs ? "pd-leg-a" : "", false) +
      sideLeg(66, legs ? "pd-leg-b" : "", false) +
      head +
      `</g>`;
  }
  const extra =
    mood === "happy"
      ? `<g class="pd-hearts"><g transform="translate(80 26) scale(0.8)">${P.heart}</g><g transform="translate(16 36) scale(0.6)">${P.heart}</g></g>`
      : mood === "sleepy" || pose === "lie"
        ? `<text class="pd-zz" x="84" y="${pose === "lie" ? 78 : 30}" font-size="10" font-weight="700" fill="#3C4F3D">z</text>`
        : pose === "sniff"
          ? `<g class="pd-sniff" fill="#8A9DAD"><circle cx="93" cy="116" r="1.2"/><circle cx="97" cy="112" r="0.9"/></g>`
          : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 4 100 128" width="100%" height="100%" style="overflow:visible">${body}${extra}</svg>`;
}

/** 第87便: キャラクターの絵そのもの（SVGの中身）。家族の額・街・わたしの部屋などで、同じチワワを縮小して使う */
export function dogSvgInner(mood: DogMood = "happy", pose: DogPose = "sit"): string {
  return build(mood, pose, null).replace(/^<svg[^>]*>/, "").replace(/<\/svg>$/, "");
}

export function PortalDog({
  mood = "idle",
  pose = "sit",
  size = 96,
  label = "ポータルのチワワ",
  hat = null,
  fill = false,
}: {
  /** 第78便: 親の幅いっぱいに描く（舞台の割合で大きさを決めるとき） */
  fill?: boolean;
  hat?: DogHat | null;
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
      style={fill ? { display: "block", width: "100%", aspectRatio: "100 / 128" } : { display: "inline-block", width: size, height: Math.round(size * 1.28) }}
      // 固定の絵（parts.ts）だけを組み立てている
      dangerouslySetInnerHTML={{ __html: build(mood, pose, hat) }}
    />
  );
}

/** 第78便: ひとことの横に出す顔アイコン（同じチワワの顔。動かない） */
export function DogFace({ size = 28, mood = "idle" }: { size?: number; mood?: DogMood }) {
  const f = FACE[mood];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="14 10 72 80" width="100%" height="100%">${headSvg(f, null).replace(/class="[^"]*"/g, "")}</svg>`;
  return (
    <span
      aria-hidden="true"
      className="inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-[#E3DED6] bg-[#F7F3EC] align-middle"
      style={{ width: size, height: size }}
    >
      <span style={{ display: "block", width: size * 0.92, height: size * 0.92 }} dangerouslySetInnerHTML={{ __html: svg }} />
    </span>
  );
}
