// 第73便: 左のメニューの設定を読む（新しい保存 → なければ前の保存を新しい分け方に引き継いで）
import { getContentObject } from "@/lib/content-store";
import { LEGACY_NAV_CONFIG_KEY, NAV_CONFIG_KEY, migrateLegacyNavConfig, type NavConfig } from "@/lib/nav";

export async function loadNavConfig(): Promise<NavConfig | null> {
  const v2 = await getContentObject<NavConfig>(NAV_CONFIG_KEY).catch(() => null);
  if (v2) return v2;
  const old = await getContentObject<unknown>(LEGACY_NAV_CONFIG_KEY).catch(() => null);
  return migrateLegacyNavConfig(old);
}
