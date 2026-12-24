"use client";

// 第40便: ホームのいちばん上に「📨 連絡 未読n件」（未読があるときだけ）。1分ごとに読み直す
import { useEffect, useState } from "react";
import Link from "next/link";

type T = { key: string; title: string; unread: number; lastText: string };

export function MessagesHomeEntry() {
  const [list, setList] = useState<T[]>([]);
  useEffect(() => {
    let alive = true;
    const load = () =>
      fetch("/api/messages", { cache: "no-store", credentials: "same-origin" })
        .then((r) => (r.ok ? r.json() : null))
        .then((j: { threads?: T[] } | null) => alive && setList((j?.threads ?? []).filter((t) => t.unread > 0)))
        .catch(() => {});
    void load();
    const t = setInterval(() => document.visibilityState === "visible" && void load(), 60000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, []);
  const total = list.reduce((s, t) => s + t.unread, 0);
  if (total === 0) return null;
  return (
    <Link
      href={list.length === 1 ? `/messages?t=${encodeURIComponent(list[0].key)}` : "/messages"}
      className="mx-4 mt-3 flex items-center gap-3 rounded-xl border border-[#E6D3CC] bg-[#F8F1EE] px-4 py-3 hover:bg-[#F3E7E2]"
      data-messages-home
    >
      <span className="text-2xl" aria-hidden="true">
        📨
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold text-[#6A4840]">連絡が {total}件 届いています</span>
        <span className="block truncate text-xs text-[#6A4840]/80">
          {list
            .slice(0, 3)
            .map((t) => `${t.title}（${t.unread}）`)
            .join("・")}
        </span>
      </span>
      <span className="text-sm text-[#6A4840]">開く →</span>
    </Link>
  );
}
