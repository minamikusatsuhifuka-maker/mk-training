// 第127便: 外部のサポートメンバー（都筑さん・長谷川さん・事務長代行の神前さん など）の判定 — 純関数（proxy・サーバー・画面で共通）
//
// - 外部メンバーは app_metadata.role === "external"（service-role のサーバーからしか書けない＝本人は変えられない）
// - 外部メンバーが開けるのは「🤝 プロジェクト（外部用の入口 /partner）」と、その API（/api/projects）だけ。
//   それ以外のページは /partner へ、API は実在しないAPIと同じ応答にする（proxy.ts）
// - さらに getSessionUser は外部メンバーを「ログインしていない人」として返す（各APIの判定でも素通りさせない＝二重の守り）
// - 管理者（isAdminUser）には絶対にならない（role は "external" なので）
import type { User } from "@supabase/supabase-js";

export function isExternalUser(user: User | null | undefined): boolean {
  if (!user) return false;
  const app = user.app_metadata as Record<string, unknown> | null;
  return app?.role === "external";
}

/** 外部メンバーが開けるページ（ログイン関係を除く） */
export const PARTNER_PAGE = "/partner";
/** 外部メンバーが呼べるAPI（この前方一致だけ） */
export const PARTNER_API_PREFIX = "/api/projects";

export function partnerCanOpen(pathname: string): boolean {
  return pathname === PARTNER_PAGE || pathname.startsWith(`${PARTNER_PAGE}/`);
}
export function partnerCanCall(pathname: string): boolean {
  return pathname === PARTNER_API_PREFIX || pathname.startsWith(`${PARTNER_API_PREFIX}/`) || pathname.startsWith(`${PARTNER_API_PREFIX}?`);
}
