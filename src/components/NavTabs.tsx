"use client";

// 第22便: 左のメニューの上の切り替え「よく使う｜すべて」と、下の「表示のしかた」
// ・すべてのメニューが下に隠れて気付きにくい → 2つを同じ高さのタブにして、押せば入れ替わる
// ・絵文字が多い → 「シンプル（既定）／アイコンあり」を本人が選べる
// ・準備中が見える人（院長・検証用）→「スタッフと同じ見え方」で準備中を隠して確かめられる
import { useEffect, useState } from "react";
import { useNavTab, useStaffView, useUiLook, type NavTab } from "@/lib/ui-mode";
import { fetchViewerFlags } from "@/lib/viewer-flags";

export function NavTabSwitch({ large = false }: { large?: boolean }) {
  const [tab, setTab] = useNavTab();
  const btn = (key: NavTab, label: string) => (
    <button
      type="button"
      role="tab"
      aria-selected={tab === key}
      onClick={() => setTab(key)}
      className={`flex-1 rounded-md px-2 ${large ? "min-h-[40px]" : "min-h-[32px]"} text-xs font-medium transition-colors ${
        tab === key ? "bg-white text-teal shadow-sm" : "text-muted-foreground hover:text-foreground"
      }`}
    >
      {label}
    </button>
  );
  return (
    <div data-nav-tabs-wrap>
      <div role="tablist" aria-label="メニューの切り替え" className="flex gap-1 rounded-lg bg-muted p-1" data-nav-tabs>
        {btn("fav", "⭐ お気に入り")}
        {btn("all", "📂 全メニュー")}
      </div>
      {/* 第123便: 2つの違いを一言で（押したほうの説明が出る） */}
      <p className="mt-1 px-1 text-[11px] leading-snug text-muted-foreground" data-nav-tab-hint>
        {tab === "fav" ? "よく使う画面だけ（「選ぶ」で自分用に変えられます）" : "ホームと同じ9つのカテゴリーで、すべての画面"}
      </p>
    </div>
  );
}

export function useNavTabValue(): NavTab {
  return useNavTab()[0];
}

/** 「すべてのメニュー」へ切り替えるリンク（よく使うの一覧の下に置く） */
export function ShowAllMenusLink() {
  const [, setTab] = useNavTab();
  return (
    <button
      type="button"
      onClick={() => setTab("all")}
      className="mt-2 w-full rounded-md border border-dashed border-border px-2 py-2 text-left text-xs text-muted-foreground hover:text-foreground hover:bg-accent"
    >
      ほかの画面は「すべてのメニュー」から →
    </button>
  );
}

/** 表示のしかた（シンプル／アイコンあり）＋ 準備中が見える人だけ「スタッフと同じ見え方」 */
export function DisplaySettings() {
  const [look, setLook] = useUiLook();
  // 準備中が見える人か（院長・検証用）はサーバーの判定を受け取るだけ
  const [canPreview, setCanPreview] = useState(false);
  useEffect(() => {
    let alive = true;
    fetchViewerFlags()
      .then((v) => alive && setCanPreview(v.preview === true))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);
  const [staffView, setStaffView] = useStaffView();
  return (
    <div className="space-y-2 pt-1.5">
      <div>
        <p className="mb-1 px-1 text-[11px] text-muted-foreground">表示のしかた</p>
        <div className="flex gap-1 rounded-lg bg-muted p-1">
          {(
            [
              ["simple", "シンプル"],
              ["icons", "アイコンあり"],
            ] as const
          ).map(([k, l]) => (
            <button
              key={k}
              type="button"
              aria-pressed={look === k}
              onClick={() => setLook(k)}
              className={`flex-1 rounded-md min-h-[30px] text-xs ${
                look === k ? "bg-white text-teal font-medium shadow-sm" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {l}
            </button>
          ))}
        </div>
      </div>
      {canPreview && (
        <label className="flex items-start gap-2 px-1 text-[11px] text-muted-foreground cursor-pointer">
          <input
            type="checkbox"
            checked={staffView}
            onChange={(e) => setStaffView(e.target.checked)}
            className="mt-0.5"
          />
          <span>
            スタッフと同じ見え方にする（「準備中」の項目を隠す）
          </span>
        </label>
      )}
    </div>
  );
}
