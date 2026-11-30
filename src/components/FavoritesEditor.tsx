"use client";

// 第14便: 「⭐ よく使う」を選ぶ・並べ替える（スタッフ画面・管理画面で共通）
import { useState } from "react";
import { MAX_FAVORITES } from "@/lib/nav-favorites";

export function FavoritesEditor({
  items,
  keys,
  dark = false,
  onSave,
  onClose,
}: {
  items: { key: string; label: string }[];
  keys: string[];
  dark?: boolean;
  onSave: (keys: string[] | null) => Promise<void> | void;
  onClose: () => void;
}) {
  const [sel, setSel] = useState<string[]>(keys.filter((k) => items.some((i) => i.key === k)));
  const labelOf = (k: string) => items.find((i) => i.key === k)?.label ?? k;
  const move = (i: number, d: -1 | 1) => {
    const j = i + d;
    if (j < 0 || j >= sel.length) return;
    const n = [...sel];
    [n[i], n[j]] = [n[j], n[i]];
    setSel(n);
  };
  const box = dark ? "bg-slate-700 text-slate-100 border-slate-600" : "bg-white text-gray-800 border-gray-200";
  const sub = dark ? "text-slate-300" : "text-gray-500";
  return (
    <div className={`rounded-lg border p-2 space-y-2 text-xs ${box}`} data-fav-editor>
      <p className="font-medium">⭐ よく使うを選ぶ（{sel.length}/{MAX_FAVORITES}）</p>
      <p className={sub}>院長が決めたメニューの中から、自分がよく使うものを上に出せます（自分だけの設定です）。</p>
      {sel.length > 0 && (
        <ol className="space-y-1">
          {sel.map((k, i) => (
            <li key={k} className="flex items-center gap-1">
              <span className="flex-1 truncate">{labelOf(k)}</span>
              <button type="button" onClick={() => move(i, -1)} className="px-1.5 min-h-[28px]" aria-label="上へ">
                ↑
              </button>
              <button type="button" onClick={() => move(i, 1)} className="px-1.5 min-h-[28px]" aria-label="下へ">
                ↓
              </button>
              <button
                type="button"
                onClick={() => setSel(sel.filter((x) => x !== k))}
                className="px-1.5 min-h-[28px]"
                aria-label="外す"
              >
                ✕
              </button>
            </li>
          ))}
        </ol>
      )}
      <details>
        <summary className="cursor-pointer select-none">＋ 項目を足す</summary>
        <ul className="mt-1 max-h-60 overflow-y-auto space-y-0.5">
          {items
            .filter((it) => !sel.includes(it.key))
            .map((it) => (
              <li key={it.key}>
                <button
                  type="button"
                  disabled={sel.length >= MAX_FAVORITES}
                  onClick={() => setSel([...sel, it.key])}
                  className="w-full truncate rounded px-1.5 py-1 text-left hover:bg-black/5 disabled:opacity-40"
                >
                  ☆ {it.label}
                </button>
              </li>
            ))}
        </ul>
      </details>
      <div className="flex flex-wrap gap-1.5 pt-1">
        <button
          type="button"
          onClick={async () => {
            await onSave(sel);
            onClose();
          }}
          className="rounded-full bg-teal-600 px-3 py-1.5 text-white min-h-[32px]"
        >
          💾 保存
        </button>
        <button
          type="button"
          onClick={async () => {
            await onSave(null);
            onClose();
          }}
          className={`rounded-full border px-3 py-1.5 min-h-[32px] ${dark ? "border-slate-500" : "border-gray-300"}`}
        >
          おすすめに戻す
        </button>
        <button type="button" onClick={onClose} className={`px-2 min-h-[32px] ${sub}`}>
          閉じる
        </button>
      </div>
    </div>
  );
}
