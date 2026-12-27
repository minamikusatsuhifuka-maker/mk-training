"use client";

// 第89便: 📰 A.I.R.通信 — 毎朝8時。AIが厳選した記事の要点・当院との関連・情報源・発表日・元記事へのリンク（全員に共通の内容）
import { useEffect, useState } from "react";
import { AirNewsList } from "@/components/AirNewsList";
import { AIR_AUDIENCES, type AirAudience, type AirDigest } from "@/lib/air-news";

export default function AirNewsPage() {
  const [d, setD] = useState<AirDigest | null | undefined>(undefined);
  const [aud, setAud] = useState<AirAudience | "すべて">("すべて");
  useEffect(() => {
    fetch("/api/air-news", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { digest?: AirDigest | null } | null) => setD(j?.digest ?? null))
      .catch(() => setD(null));
  }, []);
  return (
    <div className="mx-auto max-w-3xl space-y-4 p-4 md:p-6">
      <div>
        <h1 className="text-lg font-bold text-[#2F3A34]">📰 A.I.R.通信</h1>
        <p className="mt-1 text-sm text-[#4F5A54]">毎朝8時、AIが選んだ記事を短くまとめています。医療の判断は、必ず元の情報と医師の確認で。</p>
      </div>
      <div className="flex flex-wrap gap-1" role="tablist" aria-label="配信対象">
        {(["すべて", ...AIR_AUDIENCES] as const).map((a) => (
          <button key={a} type="button" role="tab" aria-selected={aud === a} onClick={() => setAud(a)} className={`rounded-full px-3 py-1 text-sm ${aud === a ? "bg-[#56705A] text-white" : "bg-[#F3F0EA] text-[#38443E]"}`}>
            {a}
          </button>
        ))}
      </div>
      {d === undefined ? (
        <p className="text-sm text-[#5F6B64]">読み込み中…</p>
      ) : d === null ? (
        <p className="rounded-2xl border border-dashed border-[#DDD6CB] bg-[#FAF8F4] p-4 text-sm text-[#5F6B64]">まだ配信はありません（準備中）。院長・事務長が開始すると、毎朝8時にここに届きます。</p>
      ) : (
        <>
          <p className="text-xs text-[#5F6B64]">
            {d.date} の配信（{d.items.length}件・候補 {d.candidates}件から）
          </p>
          <AirNewsList items={d.items} audience={aud} />
        </>
      )}
    </div>
  );
}
