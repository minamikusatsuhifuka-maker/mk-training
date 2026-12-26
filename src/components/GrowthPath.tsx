"use client";

// 第25便: 私のポートフォリオの入口「成長の道のり」（案B）
// 人生ピラミッドの順番（目的 → 1年 → ふりかえり → 今月 → 学びと分かち合い）で、
// 「次にやる1つ」だけを光らせる。5つそろったら1行にたたみ、タブ（目標／学び／面談とふりかえり）が主役になる。
// 中身は院長が作った土台（目標の段・ふりかえりの問い・学びの記録）をそのまま使う。ここは入口だけ。
import { useEffect, useState } from "react";
import type { Goal, LearningRecord } from "@/lib/staff-growth";
import {
  YEAR_REVIEW_CORE_IDS,
  answeredCount,
  coreAnsweredCount,
  isYearReviewSeason,
  yearReviewQuestions,
  type YearReview,
} from "@/lib/year-review";

export type PathTarget = { tab: "goals" | "learning" | "one_on_one"; anchor?: string };

type Step = { key: string; title: string; hint: string; done: boolean; doneText: string; action: string; target: PathTarget };

export function GrowthPath({
  goals,
  records,
  today,
  onGo,
  intro = false,
}: {
  goals: Goal[];
  records: LearningRecord[];
  today: string;
  onGo: (t: PathTarget) => void;
  /** 第26便: 導入期（はじめての年）。ふりかえり3問 → 面談だけの道しるべにする */
  intro?: boolean;
}) {
  const [review, setReview] = useState<{ done: number; total: number; core: number; comment: boolean } | null>(null);
  const [open, setOpen] = useState(false);
  const season = isYearReviewSeason(today);

  useEffect(() => {
    if (!season && !intro) return;
    let alive = true;
    fetch("/api/growth/year-review", { cache: "no-store", credentials: "same-origin" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { review: YearReview | null; year: number } | null) => {
        if (!alive || !j) return;
        setReview({
          done: answeredCount(j.review),
          total: yearReviewQuestions(j.year).length,
          core: coreAnsweredCount(j.review),
          comment: !!j.review?.comment,
        });
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [season, intro]);

  if (intro) return <IntroPath review={review} onGo={onGo} />;

  const has = (lv: Goal["level"]) => goals.some((g) => g.level === lv);
  const steps: Step[] = [
    {
      key: "purpose",
      title: "目的・価値観を書く",
      hint: "何のために働くのか。人生ピラミッドの土台です",
      done: has("purpose"),
      doneText: "できています",
      action: "書く",
      target: { tab: "goals", anchor: '[data-goal-level="purpose"]' },
    },
    {
      key: "annual",
      title: "1年の目標を決める",
      hint: "目的に向かって、この1年で何をできるようになるか",
      done: has("annual"),
      doneText: "できています",
      action: "決める",
      target: { tab: "goals", anchor: '[data-goal-level="annual"]' },
    },
    {
      key: "review",
      title: "今年をふりかえる",
      hint: "12〜1月に書きます。評価には使いません",
      // ふりかえりの時期（12〜1月）だけ数える。時期の外は、できている扱い
      done: !season || (review !== null && review.done >= review.total),
      doneText: season ? "できています" : "12〜1月に書きます",
      action: review && review.done > 0 ? `続きを書く（${review.done}/${review.total}）` : "書く",
      target: { tab: "one_on_one", anchor: "#year-review" },
    },
    {
      key: "monthly",
      title: "今月の行動を決める",
      hint: "1年の目標を、今月の行動まで小さくします",
      done: has("monthly"),
      doneText: "できています",
      action: "決める",
      target: { tab: "goals", anchor: '[data-goal-level="monthly"]' },
    },
    {
      key: "learn",
      title: "学んで、分かち合う",
      hint: "学ぶ → 実践 → 分かち合う。分かち合う場は自分で選べます",
      done: records.length > 0,
      doneText: "できています",
      action: "学びを記録する",
      target: { tab: "learning" },
    },
  ];
  const doneCount = steps.filter((s) => s.done).length;
  const next = steps.find((s) => !s.done);
  if (!next && !open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="w-full rounded-xl border border-[var(--sheet-border,#99f6e4)] bg-[var(--sheet-band,#f0fdfa)] px-3 py-2 text-left text-xs text-[var(--sheet-text,#134e4a)]"
      >
        成長の道のり 5/5 できています（見る）
      </button>
    );
  }

  return (
    <section className="rounded-xl border border-[var(--sheet-border,#99f6e4)] bg-white p-3" data-growth-path aria-label="成長の道のり">
      <div className="mb-2 flex items-center justify-between">
        <h2 className="text-sm font-bold text-[var(--sheet-text,#111827)]">成長の道のり</h2>
        <span className="text-xs text-gray-500">{doneCount}/5</span>
      </div>
      <ol className="space-y-0">
        {steps.map((s, i) => {
          const isNext = next?.key === s.key;
          return (
            <li key={s.key} className="flex gap-3">
              <div className="flex flex-col items-center">
                <span
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-medium ${
                    s.done
                      ? "bg-[var(--sheet-btn,#0d9488)] text-white"
                      : isNext
                        ? "bg-[var(--sheet-btn-hover,#f59e0b)] text-white ring-4 ring-[var(--sheet-band,#fef3c7)]"
                        : "border-2 border-gray-300 text-gray-400"
                  }`}
                  aria-hidden="true"
                >
                  {s.done ? "✓" : i + 1}
                </span>
                {i < steps.length - 1 && <span className="w-px flex-1 bg-gray-200" aria-hidden="true" />}
              </div>
              <div className={`min-w-0 flex-1 ${i < steps.length - 1 ? "pb-3" : ""}`}>
                <p className={`text-sm font-medium ${s.done || isNext ? "text-gray-900" : "text-gray-500"}`}>{s.title}</p>
                {s.done ? (
                  <p className="text-xs text-[var(--sheet-text,#0f766e)]">{s.doneText}</p>
                ) : isNext ? (
                  <>
                    <p className="text-xs text-gray-600">{s.hint}</p>
                    <button
                      type="button"
                      onClick={() => onGo(s.target)}
                      className="mt-1.5 min-h-[36px] rounded-full bg-[var(--sheet-btn,#f59e0b)] px-4 text-xs font-medium text-white hover:bg-[var(--sheet-btn-hover,#d97706)]"
                    >
                      {s.action}
                    </button>
                  </>
                ) : null}
              </div>
            </li>
          );
        })}
      </ol>
      {!next && (
        <button type="button" onClick={() => setOpen(false)} className="mt-2 text-xs text-gray-500 underline underline-offset-2">
          たたむ
        </button>
      )}
    </section>
  );
}

// ─── 第26便: 導入期の道しるべ（はじめての年は、ここだけで大丈夫） ───
function IntroPath({
  review,
  onGo,
}: {
  review: { core: number; comment: boolean } | null;
  onGo: (t: PathTarget) => void;
}) {
  const coreTotal = YEAR_REVIEW_CORE_IDS.length;
  const s1 = (review?.core ?? 0) >= coreTotal;
  const s2 = s1 && !!review?.comment;
  const steps = [
    {
      key: "write",
      title: `今年のふりかえりを書く（まず${coreTotal}問）`,
      hint: "今年うれしかったこと・1年後の自分・来年の目標。短くて大丈夫です。書いたら「保存」",
      done: s1,
      doneText: "書けています（ほかの問いは書けたらで大丈夫）",
      action: (review?.core ?? 0) > 0 ? `続きを書く（${review?.core}/${coreTotal}）` : "書く",
    },
    {
      key: "talk",
      title: "面談で、院長と一緒に見る",
      hint: "院長が読んで、ひとことを返します。日時は院長・事務長から連絡があります",
      done: s2,
      doneText: "院長からひとことが届いています",
      action: "",
    },
  ];
  const next = steps.find((x) => !x.done);
  return (
    <section className="rounded-xl border border-[var(--sheet-border,#fde68a)] bg-white p-3" data-growth-path="intro" aria-label="今年の面談までにすること">
      <div className="mb-1 flex items-center justify-between">
        <h2 className="text-sm font-bold text-[var(--sheet-text,#111827)]">今年の面談までにすること</h2>
        <span className="text-xs text-gray-500">{steps.filter((x) => x.done).length}/{steps.length}</span>
      </div>
      <p className="mb-2 text-xs text-gray-600">はじめての年は、これだけで大丈夫です。</p>
      <ol>
        {steps.map((st, i) => {
          const isNext = next?.key === st.key;
          return (
            <li key={st.key} className="flex gap-3">
              <div className="flex flex-col items-center">
                <span
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-medium ${
                    st.done ? "bg-[var(--sheet-btn,#0d9488)] text-white" : isNext ? "bg-[var(--sheet-btn-hover,#f59e0b)] text-white ring-4 ring-[var(--sheet-band,#fef3c7)]" : "border-2 border-gray-300 text-gray-400"
                  }`}
                  aria-hidden="true"
                >
                  {st.done ? "✓" : i + 1}
                </span>
                {i < steps.length - 1 && <span className="w-px flex-1 bg-gray-200" aria-hidden="true" />}
              </div>
              <div className={`min-w-0 flex-1 ${i < steps.length - 1 ? "pb-3" : ""}`}>
                <p className={`text-sm font-medium ${st.done || isNext ? "text-gray-900" : "text-gray-500"}`}>{st.title}</p>
                {st.done ? (
                  <p className="text-xs text-[var(--sheet-text,#0f766e)]">{st.doneText}</p>
                ) : isNext ? (
                  <>
                    <p className="text-xs text-gray-600">{st.hint}</p>
                    {st.action && (
                      <button
                        type="button"
                        onClick={() => onGo({ tab: "one_on_one", anchor: "#year-review" })}
                        className="mt-1.5 min-h-[36px] rounded-full bg-[var(--sheet-btn,#f59e0b)] px-4 text-xs font-medium text-white hover:bg-[var(--sheet-btn-hover,#d97706)]"
                      >
                        {st.action}
                      </button>
                    )}
                  </>
                ) : null}
              </div>
            </li>
          );
        })}
      </ol>
      <p className="mt-2 border-t border-gray-100 pt-2 text-[11px] text-gray-500">
        下のタブ（目標・学び）は来年から少しずつ使います。今は書かなくて大丈夫です。
      </p>
    </section>
  );
}
