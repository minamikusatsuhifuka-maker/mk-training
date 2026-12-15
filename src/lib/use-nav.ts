"use client";

import { useEffect, useMemo, useState } from "react";
import { PREPARING_KEY, normalizePreparing } from "@/lib/preparing";
import { plainLabel, useStaffView, useUiLook } from "@/lib/ui-mode";
import { getContentObject } from "@/lib/content-store";
import {
  NAV_CONFIG_KEY,
  resolveNav,
  navLabelOverride,
  type NavConfig,
  type ResolvedCategory,
} from "@/lib/nav";
import { DEFAULT_FEATURE_FLAGS } from "@/lib/feature-flags";
// 203 §1: 機能フラグは「自分の立場で」サーバーに解決してもらう（院長・検証用アカウントは準備中も開ける）
import { fetchViewerFlags } from "@/lib/viewer-flags";

// スタッフ側サイドバー用。まず既定（マスター）で即描画し、その後 content_store の設定を反映する。
// 取得失敗・未設定・不正時は既定にフォールバックするため、メニューが消えない。
// 103: 機能フラグも併読し、OFFの機能項目をナビから除外する。
//   初期描画・取得失敗時は既定（全OFF）＝フラグ付き項目は出ない向きのフェイルセーフ。
// ページ見出しのナビ連動（指示書123）: 管理「サイドバー構成」の「表示名の上書き」を
// ページの見出しにも反映する。上書き解決は navLabelOverride（nav.ts・ナビと同じ正本）。
// フェイルセーフは useResolvedNav と同じ流儀: ロード前・未設定・空・取得失敗は
// defaultTitle（各ページの既定見出し）をそのまま表示し、ブランクにしない。
export function usePageTitle(navKey: string, defaultTitle: string): string {
  const [title, setTitle] = useState(defaultTitle);

  useEffect(() => {
    let active = true;
    getContentObject<NavConfig>(NAV_CONFIG_KEY)
      .then((cfg) => {
        if (!active) return;
        const override = navLabelOverride(cfg, navKey);
        if (override) setTitle(override);
      })
      .catch(() => {
        /* 既定タイトルのまま */
      });
    return () => {
      active = false;
    };
  }, [navKey]);

  return title;
}

export function useResolvedNav(): ResolvedCategory[] {
  const [categories, setCategories] = useState<ResolvedCategory[]>(() =>
    resolveNav(null, DEFAULT_FEATURE_FLAGS)
  );
  const [look] = useUiLook();
  const [staffView] = useStaffView();

  useEffect(() => {
    let active = true;
    Promise.all([
      getContentObject<NavConfig>(NAV_CONFIG_KEY).catch(() => null),
      fetchViewerFlags().catch(() => ({ flags: DEFAULT_FEATURE_FLAGS, previewIds: [] as string[], preview: false })),
      getContentObject<unknown>(PREPARING_KEY).catch(() => null),
    ])
      .then(([cfg, viewer, prepRaw]) => {
        if (!active) return;
        // 203: 院長・検証用アカウントには、準備中の項目もメニューに出す（印つき）
        const resolved = resolveNav(cfg, viewer.flags, new Set(viewer.previewIds));
        // 第22便: 項目ごとの「準備中」。スタッフには出さない／院長・検証用には印つきで出す
        const prep = new Set(normalizePreparing(prepRaw).items);
        const canPreview = viewer.preview === true;
        setCategories(
          prep.size === 0
            ? resolved
            : resolved
                .map((c) => ({
                  ...c,
                  items: c.items.flatMap((i) =>
                    !prep.has(i.key) ? [i] : canPreview ? [{ ...i, preview: true as const }] : []
                  ),
                }))
                .filter((c) => c.items.length > 0)
        );
      })
      .catch(() => {
        /* フォールバック維持 */
      });
    return () => {
      active = false;
    };
  }, []);

  // 第22便: 「スタッフと同じ見え方」なら準備中を外す／「シンプル」なら先頭の絵文字を外す
  return useMemo(() => {
    let list = categories;
    if (staffView) {
      list = list
        .map((c) => ({ ...c, items: c.items.filter((i) => !i.preview) }))
        .filter((c) => c.items.length > 0);
    }
    if (look === "simple") {
      list = list.map((c) => ({
        ...c,
        label: plainLabel(c.label),
        items: c.items.map((i) => ({ ...i, label: plainLabel(i.label) })),
      }));
    }
    return list;
  }, [categories, look, staffView]);
}
