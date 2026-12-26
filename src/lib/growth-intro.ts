// 第26便: ポートフォリオの「導入期」（はじめての年）
// 導入期のあいだ、スタッフのポートフォリオの入口は「今年のふりかえり（まず3問）→ 面談」だけにする。
// 目標・学びの欄はそのまま使えるが、道しるべには出さない（来年から少しずつ）。
// 切り替えるのは院長（管理画面「👁 スタッフに見せる画面（公開・準備中）」）。値が無いときは導入期（on）。
export const GROWTH_INTRO_KEY = "growth_intro_mode";

export type GrowthIntroConfig = { off?: boolean; updatedAt?: string };

export function isGrowthIntro(raw: unknown): boolean {
  if (!raw || typeof raw !== "object") return true;
  return (raw as GrowthIntroConfig).off !== true;
}
