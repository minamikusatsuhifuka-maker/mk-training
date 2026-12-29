"use client";

// 第14便: スタッフ画面の左メニュー（PC・スマホ）上部の「⭐ よく使う」
// 院長のメニュー構成で**この人に見えている項目だけ**から選ぶ（隠された項目は出ない）。
import { useEffect, useState } from "react";
import Link from "next/link";
import type { ResolvedItem } from "@/lib/nav";
import { GatedNavLink, type GatedAccess } from "@/components/GatedNavLinks";
import { useNavFavorites } from "@/lib/nav-favorites";
import { FavoritesEditor } from "@/components/FavoritesEditor";

let roleCache = "";

export function FavoritesNavSection({
  items,
  pathname,
  gatedAccess,
  variant,
  onNavigate,
}: {
  /** この人に見えている項目（院長の構成・権限で絞った後） */
  items: ResolvedItem[];
  pathname: string;
  gatedAccess: GatedAccess;
  variant: "sidebar" | "drawer";
  onNavigate?: () => void;
}) {
  // 第19便: 職種ごとのおすすめ（看護師／マルチタスク医療事務）。職種は本人のプロフィールから
  const [role, setRole] = useState(roleCache);
  useEffect(() => {
    if (roleCache) return;
    let alive = true;
    fetch("/api/profile", { cache: "no-store", credentials: "same-origin" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { profile?: { role?: string } } | null) => {
        const r = j?.profile?.role ?? "";
        roleCache = r;
        if (alive && r) setRole(r);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);
  const { keys, isDefault, save } = useNavFavorites("staff", role);
  const [editing, setEditing] = useState(false);
  // 第83便: 名前のメニューの「お気に入りの設定」から開く
  useEffect(() => {
    const open = () => setEditing(true);
    window.addEventListener("portal:edit-favorites", open);
    return () => window.removeEventListener("portal:edit-favorites", open);
  }, []);
  // 第137便: ホームはお気に入りのいちばん上に固定（保存しているお気に入りは変えない・重ねて出さない）
  const favs = keys
    .filter((k) => k !== "/")
    .map((k) => items.find((i) => i.key === k))
    .filter((i): i is ResolvedItem => !!i);
  const homeActive = pathname === "/";

  return (
    <div data-nav-favorites>
      <div className="flex items-center justify-between px-2 mb-1.5">
        <span className="text-[11px] font-semibold tracking-wider text-teal">
          ⭐ お気に入り
          {isDefault && (
            <span className="ml-1 font-normal text-muted-foreground">（{role ? `${role}のおすすめ` : "おすすめ"}）</span>
          )}
        </span>
        <button
          type="button"
          onClick={() => setEditing((v) => !v)}
          className="text-[11px] text-muted-foreground hover:text-foreground underline underline-offset-2 min-h-[28px]"
        >
          {editing ? "閉じる" : "✏️ 選ぶ"}
        </button>
      </div>
      {editing ? (
        <FavoritesEditor
          items={items.map((i) => ({ key: i.key, label: i.label }))}
          keys={keys}
          onSave={save}
          onClose={() => setEditing(false)}
        />
      ) : (
        <ul className="space-y-0.5">
          <li>
            <Link
              href="/"
              onClick={onNavigate}
              aria-current={homeActive ? "page" : undefined}
              data-pinned-home
              className={`flex items-center gap-1.5 rounded-md px-2 ${variant === "drawer" ? "py-2.5 min-h-[44px]" : "py-1.5"} text-sm font-semibold transition-colors ${
                homeActive ? "bg-teal-light text-teal" : "text-foreground hover:bg-accent"
              }`}
            >
              <span aria-hidden="true">🏠</span>ホーム
              <span className="ml-auto text-[10px] font-normal text-muted-foreground" title="いつもいちばん上に出ます">固定</span>
            </Link>
          </li>
          {favs.map((item) => {
            if (item.gated) {
              return (
                <li key={item.key}>
                  <GatedNavLink
                    item={item}
                    badge={gatedAccess[item.key]?.badge}
                    variant={variant === "drawer" ? "drawer" : "sidebar"}
                    onNavigate={onNavigate}
                  />
                </li>
              );
            }
            const cls = `block rounded-md px-2 ${variant === "drawer" ? "py-2.5 min-h-[44px]" : "py-1.5"} text-sm transition-colors ${
              pathname === item.href ? "bg-teal-light text-teal font-medium" : "text-foreground hover:bg-accent"
            }`;
            return (
              <li key={item.key}>
                {item.external ? (
                  <a href={item.href} target="_blank" rel="noopener noreferrer" className={cls} onClick={onNavigate}>
                    {item.label} <span className="text-[11px] text-muted-foreground">↗</span>
                  </a>
                ) : (
                  <Link href={item.href} className={cls} onClick={onNavigate}>
                    {item.label}
                  </Link>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
