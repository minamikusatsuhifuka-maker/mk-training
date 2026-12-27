"use client";

// 第89便: A.I.R.通信の記事の一覧（スタッフの画面と管理画面で共通）
// 要点（事実）と当院との関連（AIの考察）を分けて表示。医療情報は院長・医師の確認が済むまで「確認待ち」
import type { AirAudience, AirItem } from "@/lib/air-news";

export function AirNewsList({ items, audience, onReview }: { items: AirItem[]; audience: AirAudience | "すべて"; onReview?: (id: string) => void }) {
  const shown = items.filter((it) => audience === "すべて" || it.audiences.includes(audience) || it.audiences.includes("全スタッフ"));
  if (shown.length === 0) return <p className="text-sm text-[#5F6B64]">この配信対象の記事はありません。</p>;
  return (
    <ul className="space-y-3">
      {shown.map((it) => (
        <li key={it.id} className="rounded-2xl border border-[#E3DED6] bg-white p-4">
          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            <span className="rounded-full bg-[#EEF2EC] px-2 py-0.5 text-[#3F5442]">{it.category}</span>
            {it.audiences.map((a) => (
              <span key={a} className="rounded-full border border-[#E3DED6] px-2 py-0.5 text-[#4F5A54]">
                {a}
              </span>
            ))}
            {it.medical &&
              (it.reviewedAt ? (
                <span className="rounded-full bg-[#E6ECE3] px-2 py-0.5 text-[#3F5442]">✓ 院長・医師が確認済み</span>
              ) : (
                <span className="rounded-full bg-[#FBF1E0] px-2 py-0.5 text-[#7A5418]">医療情報・院長／医師の確認待ち</span>
              ))}
          </div>
          <h3 className="mt-1.5 text-[15px] font-semibold leading-snug text-[#2F3A34]">{it.title}</h3>
          {it.points.length > 0 && (
            <div className="mt-1.5">
              <p className="text-[11px] font-semibold text-[#5F6B64]">要点（元記事の内容）</p>
              <ul className="list-disc pl-5 text-sm text-[#38443E]">
                {it.points.map((p, i) => (
                  <li key={i}>{p}</li>
                ))}
              </ul>
            </div>
          )}
          {it.relevance && (
            <p className="mt-1.5 rounded-lg bg-[#F7F5F0] px-3 py-1.5 text-sm text-[#38443E]">
              <span className="mr-1 text-[11px] font-semibold text-[#5F6B64]">当院との関連（AIの考察）</span>
              {it.relevance}
            </p>
          )}
          <p className="mt-1.5 flex flex-wrap items-center gap-x-3 text-xs text-[#5F6B64]">
            <span>情報源：{it.source}</span>
            {it.publishedAt && <span>発表日：{it.publishedAt}</span>}
            <a href={it.url} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">
              元記事を読む ↗
            </a>
            {onReview && it.medical && !it.reviewedAt && (
              <button type="button" onClick={() => onReview(it.id)} className="ml-auto rounded-md border border-[#CCD8CA] px-2 py-0.5 text-[#3F5442]">
                確認済みにする
              </button>
            )}
          </p>
        </li>
      ))}
    </ul>
  );
}
