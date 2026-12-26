"use client";

// 第75便: 今日やること・お知らせは、まず件数だけ。押すと中身が開く（ホームの文字量を減らす）
// 中身は今までの部品のまま（数えるのは、表示されている知らせの数）
import { useEffect, useRef, useState } from "react";
import type React from "react";

export function TodaySummary({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [count, setCount] = useState<number | null>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => {
      const list = el.querySelector(".today-list");
      if (!list) return;
      const n = Array.from(list.children).filter((c) => (c.textContent ?? "").trim() !== "").length;
      setCount(n);
    };
    measure();
    const mo = new MutationObserver(measure);
    mo.observe(el, { childList: true, subtree: true, characterData: true });
    return () => mo.disconnect();
  }, []);
  return (
    <div className="h-full rounded-xl border border-teal-200 bg-teal-50/50" data-today-summary>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-2 px-3 py-3 text-left"
      >
        <span className="text-sm font-semibold text-teal-900">☀️ 今日やること</span>
        <span className="flex items-center gap-2">
          {count === null ? (
            <span className="text-xs text-gray-500">…</span>
          ) : count === 0 ? (
            <span className="text-xs text-gray-600">ありません</span>
          ) : (
            <span className="rounded-full bg-teal-700 px-2.5 py-0.5 text-xs font-bold text-white">{count}件</span>
          )}
          <span className={`text-teal-800 transition-transform ${open ? "rotate-90" : ""}`} aria-hidden="true">
            ›
          </span>
        </span>
      </button>
      <div ref={ref} hidden={!open} className="px-3 pb-3">
        {children}
      </div>
    </div>
  );
}

/** お知らせなど、ほかの欄も件数だけ先に出す */
export function CollapsedSection({ title, count, summary, children }: { title: string; count: number; summary?: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <section className="px-4 pt-3">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-2 rounded-xl border border-gray-200 bg-white px-3 py-3 text-left"
      >
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold text-[#38443E]">{title}</span>
          {summary && !open && <span className="block truncate text-xs text-[#4A5650]">{summary}</span>}
        </span>
        <span className="flex shrink-0 items-center gap-2">
          {count > 0 ? <span className="rounded-full bg-[#789480] px-2.5 py-0.5 text-xs font-bold text-white">{count}件</span> : <span className="text-xs text-gray-600">ありません</span>}
          <span className={`text-[#789480] transition-transform ${open ? "rotate-90" : ""}`} aria-hidden="true">
            ›
          </span>
        </span>
      </button>
      {open && <div className="mt-1">{children}</div>}
    </section>
  );
}
