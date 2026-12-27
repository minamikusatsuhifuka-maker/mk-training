// 第22便: メニューの項目ごとの「準備中」（院長が管理画面「👁 スタッフに見せる画面（公開・準備中）」で選ぶ）
//
// - 機能スイッチ（portal_feature_flags）がある項目は、そちらで公開／準備中を切り替える（今までどおり）。
// - 機能スイッチの無い項目は、ここ（content_store `portal_preparing`）に入れた分が「準備中」。
// - 準備中の項目は、スタッフのメニュー・ホームの検索・よく使うに出ない。
//   院長・検証用アカウントには「準備中」の印つきで出る（今までの機能スイッチと同じ見え方）。
// - 書けるのは院長だけ（content-store-policy の ADMIN_ONLY_KEYS）。

export const PREPARING_KEY = "portal_preparing";

export type PreparingConfig = { items: string[]; updatedAt?: string };

export function normalizePreparing(raw: unknown): PreparingConfig {
  const src = raw && typeof raw === "object" ? (raw as Record<string, unknown>).items : null;
  const items = Array.isArray(src)
    ? Array.from(new Set(src.filter((k): k is string => typeof k === "string" && k.length > 0 && k.length < 200))).slice(0, 300)
    : [];
  const u = raw && typeof raw === "object" ? (raw as Record<string, unknown>).updatedAt : undefined;
  return { items, updatedAt: typeof u === "string" ? u : undefined };
}

// 第107便: 院長・河村さんの判断で「準備中」に固定した機能（上の画面での切り替えとは別に、入口とホームのお知らせを閉じる）。
// データは消さない。再開するときは、ここから外すだけで元どおりに出る。
export const PREPARING_PATHS = ["/doc-tasks"] as const;
export const isPreparing = (path: string) => (PREPARING_PATHS as readonly string[]).some((p) => path === p || path.startsWith(`${p}/`));
