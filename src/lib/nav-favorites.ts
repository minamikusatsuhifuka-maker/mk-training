"use client";

// 第14便: 左メニューの「⭐ よく使う」— 一人ひとりが自分で選べる（スタッフ画面・管理画面で別々）
//
// 院長の意向を優先する決まり:
//   - 選べるのは「院長が保存したメニュー構成で、その人に見えている項目」だけ（隠した項目は出せない）
//   - 院長のメニュー構成（分類・並び・非表示）はそのまま。よく使うは上に**写しを足すだけ**
//   - まだ選んでいない人には、立場ごとのおすすめ（下の既定）を出す
// 保存先: private_store（content_type "nav_favorites"・本人だけ）。端末にも写しを持ち、すぐ表示する。

import { useCallback, useEffect, useState } from "react";
import { getRecord, upsertRecord } from "@/lib/private-store-client";

export type FavScope = "staff" | "admin";

/** まだ選んでいない人へのおすすめ（立場ごと） */
export const DEFAULT_FAVORITES: Record<FavScope, string[]> = {
  // ホームは左上の「南草津皮フ科」と「ホーム」分類から行けるので、よく使うには入れない（同じ名前が2つ並ぶのを避ける）
  staff: ["/my-growth", "/tasks", "/notices", "/calendar", "/members", "/library"],
  admin: ["staff-members", "x:staff-growth", "one-on-one-slots", "presurvey-answers", "portal", "nav"],
};

export const MAX_FAVORITES = 10;
const TYPE = "nav_favorites";
const lsKey = (s: FavScope) => `mk-nav-fav-${s}`;

function readLocal(scope: FavScope): string[] | null {
  try {
    const v = JSON.parse(localStorage.getItem(lsKey(scope)) ?? "null");
    return Array.isArray(v) ? v.filter((k): k is string => typeof k === "string") : null;
  } catch {
    return null;
  }
}
function writeLocal(scope: FavScope, keys: string[] | null) {
  try {
    if (keys) localStorage.setItem(lsKey(scope), JSON.stringify(keys));
    else localStorage.removeItem(lsKey(scope));
  } catch {
    /* 端末に保存できなくても動く */
  }
}

export function useNavFavorites(scope: FavScope) {
  /** null = まだ自分で選んでいない（おすすめを出す） */
  const [mine, setMine] = useState<string[] | null>(null);

  useEffect(() => {
    let alive = true;
    const local = readLocal(scope);
    void Promise.resolve().then(() => alive && local && setMine(local));
    getRecord<{ keys?: string[] }>(TYPE, scope)
      .then((rec) => {
        if (!alive) return;
        const keys = rec?.data?.keys;
        if (Array.isArray(keys)) {
          setMine(keys);
          writeLocal(scope, keys);
        }
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [scope]);

  const save = useCallback(
    async (keys: string[] | null) => {
      const next = keys ? keys.slice(0, MAX_FAVORITES) : null;
      setMine(next);
      writeLocal(scope, next);
      await upsertRecord(TYPE, scope, { keys: next ?? undefined, updatedAt: new Date().toISOString() });
    },
    [scope]
  );

  return { keys: mine ?? DEFAULT_FAVORITES[scope], isDefault: mine === null, save };
}
