"use client";

// 第22便⑥: 12月〜1月だけ、ホームの「今日やること」に「今年のふりかえり」を出す（書き終えたら消える）
import { useEffect, useState } from "react";
import Link from "next/link";
import { answeredCount, isYearReviewSeason, yearReviewQuestions, type YearReview } from "@/lib/year-review";
import { jstTodayYmd } from "@/lib/library";

export function YearReviewHomeEntry() {
  const [state, setState] = useState<{ year: number; done: number; total: number } | null>(null);
  useEffect(() => {
    if (!isYearReviewSeason(jstTodayYmd())) return;
    let alive = true;
    fetch("/api/growth/year-review", { cache: "no-store", credentials: "same-origin" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { review: YearReview | null; year: number; canEdit: boolean } | null) => {
        if (!alive || !j || !j.canEdit) return;
        setState({ year: j.year, done: answeredCount(j.review), total: yearReviewQuestions(j.year).length });
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);
  if (!state || state.done >= state.total) return null;
  return (
    <Link
      href="/my-growth#year-review"
      className="mt-2 flex items-center gap-3 rounded-xl border border-amber-200 bg-white p-3 hover:bg-amber-50"
    >
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-gray-900">
          {state.year}年のふりかえりと、{state.year + 1}年に向けて
        </p>
        <p className="text-xs text-gray-600">
          年末の1on1の前に書いておきましょう（{state.done}/{state.total}）
        </p>
      </div>
      <span className="shrink-0 rounded-full bg-amber-600 px-3 py-1 text-xs text-white">書く ›</span>
    </Link>
  );
}
