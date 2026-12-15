"use client";

// 第21便: はじめて開いた人への3ステップ（閉じたら出ない。いつでも「❓ 使い方」から読める）
import { useEffect, useState } from "react";
import Link from "next/link";

const LS = "home_first_guide_closed_v1";

export function FirstTimeGuide() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => {
      try {
        setShow(localStorage.getItem(LS) !== "1");
      } catch {
        setShow(false);
      }
    }, 0);
    return () => clearTimeout(t);
  }, []);
  if (!show) return null;
  const close = () => {
    setShow(false);
    try {
      localStorage.setItem(LS, "1");
    } catch {
      /* ignore */
    }
  };
  return (
    <section className="px-4 pt-4">
      <div className="rounded-xl border border-sky-200 bg-sky-50 p-3">
        <div className="flex items-start justify-between gap-2">
          <p className="text-sm font-semibold text-sky-900">👋 このポータルの使い方（3つだけ）</p>
          <button
            type="button"
            onClick={close}
            className="min-h-[32px] shrink-0 rounded-md px-2 text-xs text-sky-800 hover:bg-sky-100"
          >
            わかった ✕
          </button>
        </div>
        <ol className="mt-1.5 space-y-1 text-xs leading-relaxed text-sky-950">
          <li>① まず「☀️ 今日やること」を見ます。知らせがあれば、押すとその画面が開きます。</li>
          <li>② よく使う画面は「⭐ よく使う」の大きなボタンから。自分用に選び直せます。</li>
          <li>③ 迷ったら「🔎 何をしますか？」に言葉を入れます（例：住所、タスク、薬）。</li>
        </ol>
        <p className="mt-1.5 text-xs text-sky-900">
          くわしくは右上の
          <Link href="/guide" className="mx-0.5 font-medium underline underline-offset-2">
            ❓ 使い方
          </Link>
          へ。
        </p>
      </div>
    </section>
  );
}
