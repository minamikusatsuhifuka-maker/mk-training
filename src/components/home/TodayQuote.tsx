"use client";

// 第84便: 今日の格言（ホームの見出し・朝礼）。登録済みの格言から毎日1件・全員同じ（日本時間0時に切り替え）
// 押すと格言のページへ。☆ は格言ページのお気に入りと同じもの（本人だけの保存）
import Link from "next/link";
import { useEffect, useState } from "react";
import { getRecord, upsertRecord } from "@/lib/private-store-client";

type Q = { id: number; text: string; author: string };

export function TodayQuote({ variant = "line" }: { variant?: "line" | "card" }) {
  const [q, setQ] = useState<Q | null>(null);
  const [favs, setFavs] = useState<number[] | null>(null);
  useEffect(() => {
    let alive = true;
    fetch("/api/quotes/today", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { quote?: Q } | null) => alive && j?.quote && setQ(j.quote))
      .catch(() => {});
    getRecord<{ ids?: number[] }>("quote_favorites", "favorites")
      .then((rec) => alive && setFavs(Array.isArray(rec?.data?.ids) ? rec!.data!.ids!.filter((v) => typeof v === "number") : []))
      .catch(() => alive && setFavs([]));
    return () => {
      alive = false;
    };
  }, []);
  if (!q) return null;
  const fav = !!favs?.includes(q.id);
  const toggle = async () => {
    if (favs === null) return;
    const next = fav ? favs.filter((x) => x !== q.id) : [...favs, q.id];
    setFavs(next);
    try {
      await upsertRecord("quote_favorites", "favorites", { ids: [...next].sort((a, b) => a - b), updatedAt: new Date().toISOString() });
    } catch {
      setFavs(favs);
    }
  };
  const star = (
    <button type="button" onClick={toggle} aria-label={fav ? "お気に入りから外す" : "お気に入りに追加"} title={fav ? "お気に入りから外す" : "お気に入りに追加"} className="shrink-0 px-1 text-base leading-none text-[#C9A55A]">
      {fav ? "★" : "☆"}
    </button>
  );
  if (variant === "card") {
    return (
      <div className="rounded-xl border border-[#E3DED6] bg-[#FBF8F3] p-3">
        <div className="flex items-start gap-2">
          <Link href="/quotes" className="min-w-0 flex-1">
            <p className="text-[11px] font-semibold tracking-wider text-[#5F6B64]">今日の格言</p>
            <p className="mt-0.5 text-[15px] font-semibold text-[#2F3A34]">{q.text}</p>
            <p className="text-xs text-[#5F6B64]">— {q.author}</p>
          </Link>
          {star}
        </div>
      </div>
    );
  }
  return (
    <p className="mt-1 flex min-w-0 items-center gap-1 text-[13px] text-[#38443E]">
      <Link href="/quotes" className="min-w-0 truncate hover:underline" title={`${q.text} — ${q.author}`}>
        <span className="mr-1 rounded bg-[#EEF2EC] px-1.5 py-0.5 text-[11px] font-semibold text-[#3F5442]">今日の格言</span>
        「{q.text}」<span className="text-[#5F6B64]">— {q.author}</span>
      </Link>
      {star}
    </p>
  );
}
