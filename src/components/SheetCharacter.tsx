// 第27便: 個人シートのキャラクター（当院オリジナルの簡単な絵・SVG）
// ink = 選んだ色、soft = その薄い色。顔は共通（目・ほっぺ・口）で、耳や形だけを変える。
import type { SheetCharacter as CharacterId } from "@/lib/sheet-theme";

export function SheetCharacter({
  id,
  ink,
  soft,
  size = 72,
  happy = false,
}: {
  id: CharacterId;
  ink: string;
  soft: string;
  size?: number;
  /** できたときは目を笑顔に */
  happy?: boolean;
}) {
  const eyes = happy ? (
    <>
      <path d="M24 34 q3 -4 6 0" stroke="#1f2937" strokeWidth="2.2" fill="none" strokeLinecap="round" />
      <path d="M34 34 q3 -4 6 0" stroke="#1f2937" strokeWidth="2.2" fill="none" strokeLinecap="round" />
    </>
  ) : (
    <>
      <circle cx="27" cy="34" r="2.4" fill="#1f2937" />
      <circle cx="37" cy="34" r="2.4" fill="#1f2937" />
    </>
  );
  const face = (
    <>
      {eyes}
      <circle cx="22" cy="40" r="2.6" fill="#fda4af" opacity="0.8" />
      <circle cx="42" cy="40" r="2.6" fill="#fda4af" opacity="0.8" />
      <path d="M29 41 q3 3 6 0" stroke="#1f2937" strokeWidth="2" fill="none" strokeLinecap="round" />
    </>
  );
  let body: React.ReactNode;
  switch (id) {
    case "neko":
      body = (
        <>
          <path d="M14 24 L18 8 L28 18 Z" fill={ink} />
          <path d="M50 24 L46 8 L36 18 Z" fill={ink} />
          <circle cx="32" cy="36" r="20" fill={soft} stroke={ink} strokeWidth="3" />
          <path d="M10 38 h8 M10 43 h8 M46 38 h8 M46 43 h8" stroke={ink} strokeWidth="1.6" strokeLinecap="round" />
        </>
      );
      break;
    case "usagi":
      body = (
        <>
          <ellipse cx="24" cy="14" rx="5" ry="11" fill={soft} stroke={ink} strokeWidth="3" />
          <ellipse cx="40" cy="14" rx="5" ry="11" fill={soft} stroke={ink} strokeWidth="3" />
          <circle cx="32" cy="38" r="19" fill={soft} stroke={ink} strokeWidth="3" />
        </>
      );
      break;
    case "kotori":
      body = (
        <>
          <path d="M32 8 q4 4 0 8" stroke={ink} strokeWidth="3" fill="none" strokeLinecap="round" />
          <circle cx="32" cy="36" r="20" fill={soft} stroke={ink} strokeWidth="3" />
          <path d="M12 40 q-6 4 0 10 M52 40 q6 4 0 10" stroke={ink} strokeWidth="3" fill="none" strokeLinecap="round" />
          <path d="M30 43 l2 3 l2 -3 z" fill="#f59e0b" />
        </>
      );
      break;
    case "kuma":
      body = (
        <>
          <circle cx="16" cy="20" r="7" fill={ink} />
          <circle cx="48" cy="20" r="7" fill={ink} />
          <circle cx="32" cy="36" r="20" fill={soft} stroke={ink} strokeWidth="3" />
          <ellipse cx="32" cy="43" rx="7" ry="5" fill="#ffffff" opacity="0.8" />
        </>
      );
      break;
    case "hoshi":
      body = (
        <path
          d="M32 4 L39.5 22 L59 23.5 L44 36 L48.5 55 L32 45 L15.5 55 L20 36 L5 23.5 L24.5 22 Z"
          fill={soft}
          stroke={ink}
          strokeWidth="3"
          strokeLinejoin="round"
        />
      );
      break;
    default: // めばえ（芽）
      body = (
        <>
          <path d="M32 16 V8" stroke={ink} strokeWidth="3" strokeLinecap="round" />
          <path d="M32 9 q-10 -6 -14 2 q8 4 14 -2 Z" fill={ink} />
          <path d="M32 9 q10 -6 14 2 q-8 4 -14 -2 Z" fill={ink} />
          <circle cx="32" cy="37" r="20" fill={soft} stroke={ink} strokeWidth="3" />
        </>
      );
  }
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" role="img" aria-label="わたしのキャラクター">
      {body}
      {face}
    </svg>
  );
}
