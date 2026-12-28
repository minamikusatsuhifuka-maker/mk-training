"use client";

// 第75便: 今日やること・お知らせは、まず件数だけ。押すと中身が開く（ホームの文字量を減らす）
// 中身は今までの部品のまま（数えるのは、表示されている知らせの数）
import { useEffect, useRef, useState } from "react";
import type React from "react";

export function TodaySummary({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [count, setCount] = useState<number | null>(null);
  const [heads, setHeads] = useState<string[]>([]);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => {
      const list = el.querySelector(".today-list");
      if (!list) return;
      const items = Array.from(list.children).filter((c) => (c.textContent ?? "").trim() !== "");
      setCount(items.length);
      // 第78便: 閉じていても、はじめの2件の名前を出す
      setHeads(items.slice(0, 2).map((c) => ((c.querySelector("a,button,p,span")?.textContent ?? c.textContent) || "").replace(/\s+/g, " ").trim().slice(0, 40)));
    };
    measure();
    const mo = new MutationObserver(measure);
    mo.observe(el, { childList: true, subtree: true, characterData: true });
    return () => mo.disconnect();
  }, []);
  return (
    <div className="rounded-xl border border-[#CCD8CA] bg-[#F4F7F2]" data-today-summary>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full items-start justify-between gap-2 px-3 py-2.5 text-left"
      >
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold text-[#38443E]">☀️ 今日やること</span>
          {!open &&
            heads.map((t, i) => (
              <span key={i} className="block truncate text-xs text-[#4A5650]">
                ・{t}
              </span>
            ))}
        </span>
        <span className="flex items-center gap-2">
          {count === null ? (
            <span className="text-xs text-gray-500">…</span>
          ) : count === 0 ? (
            <span className="text-xs text-gray-600">ありません</span>
          ) : (
            <span className="rounded-full bg-[#5F735D] px-2.5 py-0.5 text-xs font-bold text-white">{count}件</span>
          )}
          <span className={`text-[#5F735D] transition-transform ${open ? "rotate-90" : ""}`} aria-hidden="true">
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
  // 第123便: 0件のときは細い1行に（場所を取らない）。押せば今までどおり一覧と「＋ 共有」が開く
  const quiet = count === 0 && !open;
  return (
    <section className={quiet ? "px-4 pt-2" : "px-4 pt-3"}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className={`flex w-full items-center justify-between gap-2 rounded-xl border text-left ${quiet ? "min-h-[40px] border-dashed border-[#E3DED6] bg-[#FBFAF8] px-3 py-1.5" : "border-gray-200 bg-white px-3 py-3"}`}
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
