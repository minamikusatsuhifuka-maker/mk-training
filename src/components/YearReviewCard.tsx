"use client";

// 第22便⑥: 今年のふりかえりと来年に向けて
//  mode="self"  … 本人が書く（私のポートフォリオ）
//  mode="staff" … 院長・担当の方が読む＋ひとことを書く（スタッフのポートフォリオ）
// 見られないとき（404/403）は何も出さない。
import { markActivityToday } from "@/lib/my-indicators";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  YEAR_REVIEW_INTRO,
  YEAR_REVIEW_PARTS,
  YEAR_REVIEW_CORE_IDS,
  answeredCount,
  coreAnsweredCount,
  yearReviewQuestions,
  type YearReview,
  type YearReviewQuestion,
} from "@/lib/year-review";

type Loaded = { review: YearReview | null; year: number; canEdit: boolean; canComment: boolean };

export function YearReviewCard({ mode, userId, defaultOpen = false }: { mode: "self" | "staff"; userId?: string; defaultOpen?: boolean }) {
  const [data, setData] = useState<Loaded | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [score, setScore] = useState<number | null>(null);
  const [comment, setComment] = useState("");
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const boxRef = useRef<HTMLDetailsElement>(null);

  // ホームの「書く ›」（/my-growth#year-review）から来たら、開いてそこまで動かす
  useEffect(() => {
    if (!data || typeof window === "undefined" || window.location.hash !== "#year-review") return;
    const el = boxRef.current;
    if (!el) return;
    el.open = true;
    el.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [data]);

  useEffect(() => {
    let alive = true;
    const q = mode === "staff" && userId ? `?user=${encodeURIComponent(userId)}` : "";
    fetch(`/api/growth/year-review${q}`, { cache: "no-store", credentials: "same-origin" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j: Loaded | null) => {
        if (!alive || !j) return;
        setData(j);
        setAnswers(j.review?.answers ?? {});
        setScore(j.review?.score ?? null);
        setComment(j.review?.comment ?? "");
        setEditing(mode === "self" && answeredCount(j.review) === 0);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [mode, userId]);

  const year = data?.year ?? new Date().getFullYear();
  const questions = useMemo(() => yearReviewQuestions(year), [year]);
  if (!data) return null;
  const review = data.review;
  const done = answeredCount(review);
  const total = questions.length;

  const flash = (m: string) => {
    setMsg(m);
    setErr("");
    setTimeout(() => setMsg(""), 4000);
  };

  const saveSelf = async () => {
    setSaving(true);
    setErr("");
    try {
      const r = await fetch("/api/growth/year-review", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ year, answers, score }),
      });
      const j = (await r.json().catch(() => null)) as { review?: YearReview; error?: string } | null;
      if (!r.ok || !j?.review) throw new Error(j?.error || "保存できませんでした");
      setData({ ...data, review: j.review });
      setEditing(false);
      flash("✅ 保存しました。面談のときに一緒にふりかえります");
      if (mode === "self") void markActivityToday();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "保存できませんでした");
    } finally {
      setSaving(false);
    }
  };

  const saveComment = async () => {
    if (!userId) return;
    setSaving(true);
    setErr("");
    try {
      const r = await fetch("/api/growth/year-review", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ user: userId, year, comment }),
      });
      const j = (await r.json().catch(() => null)) as { review?: YearReview; error?: string } | null;
      if (!r.ok || !j?.review) throw new Error(j?.error || "保存できませんでした");
      setData({ ...data, review: j.review });
      flash("✅ ひとことを保存しました（本人のポートフォリオに出ます）");
    } catch (e) {
      setErr(e instanceof Error ? e.message : "保存できませんでした");
    } finally {
      setSaving(false);
    }
  };

  const coreDone = coreAnsweredCount(review);
  const renderQ = (q: YearReviewQuestion) => (
      <div key={q.id} className="rounded-lg border border-gray-100 bg-white p-2.5">
        <p className="text-sm font-medium text-gray-900">{q.text}</p>
        {q.book && (
          <p className="mt-0.5 text-[11px] text-amber-800">📕 {q.book}</p>
        )}
        {editing ? (
          <>
            <p className="mt-0.5 text-[11px] text-gray-500">{q.hint}</p>
            {q.choices && (
              <div className="mt-1.5 flex flex-wrap gap-1" role="radiogroup" aria-label="選ぶ">
                {q.choices.map((c) => {
                  const key = `${q.id}_pick`;
                  const on = answers[key] === c;
                  return (
                    <button
                      key={c}
                      type="button"
                      role="radio"
                      aria-checked={on}
                      onClick={() => setAnswers((a) => ({ ...a, [key]: on ? "" : c }))}
                      className={`min-h-[32px] rounded-full border px-2.5 text-xs ${
                        on ? "border-amber-500 bg-amber-500 text-white" : "border-gray-200 bg-white text-gray-700 hover:bg-amber-50"
                      }`}
                    >
                      {c}
                    </button>
                  );
                })}
              </div>
            )}
            {q.score && (
              <div className="mt-1.5 flex flex-wrap gap-1" role="radiogroup" aria-label="点数">
                {Array.from({ length: 11 }, (_, n) => (
                  <button
                    key={n}
                    type="button"
                    role="radio"
                    aria-checked={score === n}
                    onClick={() => setScore(score === n ? null : n)}
                    className={`h-8 w-8 rounded-full border text-xs ${
                      score === n ? "border-amber-500 bg-amber-500 text-white" : "border-gray-200 bg-white text-gray-700 hover:bg-amber-50"
                    }`}
                  >
                    {n}
                  </button>
                ))}
              </div>
            )}
            {q.examples && q.examples.length > 1 && (
              <details className="mt-1.5 rounded-md bg-amber-50/70 px-2 py-1">
                <summary className="cursor-pointer select-none text-[11px] text-amber-900">ほかの例を見る（{q.examples.length}つ）</summary>
                <ul className="mt-1 space-y-1 text-[11px] leading-relaxed text-gray-700">
                  {q.examples.map((ex) => (
                    <li key={ex}>・{ex}</li>
                  ))}
                </ul>
              </details>
            )}
            <textarea
              value={answers[q.id] ?? ""}
              onChange={(e) => setAnswers((a) => ({ ...a, [q.id]: e.target.value }))}
              placeholder={q.example}
              rows={3}
              className="mt-1.5 w-full rounded-md border border-gray-200 px-2.5 py-2 text-sm focus:border-amber-400 focus:outline-none"
            />
          </>
        ) : (
          <p className="mt-1 text-sm text-gray-700 whitespace-pre-wrap">
            {q.score && review?.score !== null && review?.score !== undefined && (
              <span className="mr-1 font-semibold text-amber-800">{review.score}点</span>
            )}
            {q.choices && review?.answers[`${q.id}_pick`] && (
              <span className="mr-1 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-900">
                {review.answers[`${q.id}_pick`]}
              </span>
            )}
            {review?.answers[q.id] ||
              (!(q.choices && review?.answers[`${q.id}_pick`]) &&
                !(q.score && review?.score !== null && review?.score !== undefined) && (
                  <span className="text-gray-400">（まだ書いていません）</span>
                ))}
          </p>
        )}
      </div>
  );

  const vision = review?.answers.n1;
  const goal = review?.answers.n2;

  return (
    <details
      ref={boxRef}
      id={mode === "self" ? "year-review" : undefined}
      className="group scroll-mt-20 rounded-xl border border-amber-200 bg-amber-50/40"
      open={defaultOpen || undefined}
      data-year-review
    >
      <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-3 py-3">
        <span className="text-sm font-semibold text-amber-950">
          {year}年のふりかえりと、{year + 1}年に向けて
        </span>
        <span
          className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] ${
            done === total ? "bg-emerald-100 text-emerald-800" : done > 0 ? "bg-amber-100 text-amber-800" : "bg-white text-gray-600 border border-gray-200"
          }`}
        >
          {done === total
            ? "全部書けています"
            : coreDone >= YEAR_REVIEW_CORE_IDS.length
              ? "3問 書けています"
              : coreDone > 0
                ? `3問のうち ${coreDone}`
                : "まだです"}
        </span>
      </summary>

      <div className="space-y-3 border-t border-amber-100 px-3 pb-3 pt-2">
        <p className="text-[11px] leading-relaxed text-gray-700">{YEAR_REVIEW_INTRO}</p>

        {/* 来年の自分（書けたら大きく出す＝イメージを持ち続ける） */}
        {(vision || goal) && !editing && (
          <div className="rounded-lg border border-amber-200 bg-white p-3">
            <p className="text-[11px] font-medium text-amber-800">{year + 1}年のわたし</p>
            {vision && <p className="mt-1 text-base font-semibold leading-snug text-gray-900 whitespace-pre-wrap">{vision}</p>}
            {goal && (
              <p className="mt-1.5 text-sm text-gray-700 whitespace-pre-wrap">
                <span className="text-[11px] text-gray-500">目標：</span>
                {goal}
              </p>
            )}
          </div>
        )}

        {msg && <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">{msg}</p>}
        {err && <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">{err}</p>}

        {/* 第26便: 導入期。まずは3問だけ（今年うれしかったこと・1年後の自分・来年の目標）。ほかの7問は任意でたたむ */}
        <section className="space-y-2">
          <h3 className="text-xs font-semibold text-amber-900">
            まずはこの3問（{coreDone}/{YEAR_REVIEW_CORE_IDS.length}）
          </h3>
          {questions.filter((q) => YEAR_REVIEW_CORE_IDS.includes(q.id)).map(renderQ)}
        </section>
        <details className="group rounded-lg border border-dashed border-amber-200 bg-white/60" open={(done - coreDone > 0) || undefined}>
          <summary className="cursor-pointer select-none px-2.5 py-2 text-xs text-amber-900">
            書けたら、もっと書く（任意・{total - YEAR_REVIEW_CORE_IDS.length}問）
          </summary>
          <div className="space-y-3 px-2.5 pb-2.5">
            {([1, 2] as const).map((part) => (
              <section key={part} className="space-y-2">
                <h3 className="text-xs font-semibold text-amber-900">{YEAR_REVIEW_PARTS[part](year)}</h3>
                {questions.filter((q) => q.part === part && !YEAR_REVIEW_CORE_IDS.includes(q.id)).map(renderQ)}
              </section>
            ))}
          </div>
        </details>

        {/* 院長・担当の方からのひとこと */}
        {mode === "staff" && data.canComment ? (
          <div className="space-y-1.5 rounded-lg border border-teal-200 bg-teal-50/50 p-2.5">
            <p className="text-sm font-medium text-teal-900">院長・担当からのひとこと（本人のポートフォリオに出ます）</p>
            <textarea
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              rows={3}
              placeholder="例：今年は〇〇に挑戦してくれてありがとう。来年の目標、一緒に進めていきましょう"
              className="w-full rounded-md border border-teal-200 bg-white px-2.5 py-2 text-sm focus:outline-none"
            />
            <div className="flex justify-end">
              <button
                type="button"
                onClick={saveComment}
                disabled={saving}
                className="min-h-[40px] rounded-full bg-teal-600 px-4 text-sm text-white hover:bg-teal-700 disabled:opacity-50"
              >
                {saving ? "保存中..." : "💾 ひとことを保存"}
              </button>
            </div>
          </div>
        ) : (
          review?.comment && (
            <div className="rounded-lg border border-teal-200 bg-teal-50/50 p-2.5">
              <p className="text-[11px] font-medium text-teal-800">{review.commentBy || "院長・担当"}からのひとこと</p>
              <p className="mt-1 text-sm text-gray-800 whitespace-pre-wrap">{review.comment}</p>
            </div>
          )
        )}

        {mode === "self" && data.canEdit && (
          <div className="flex justify-end gap-2">
            {editing ? (
              <>
                {done > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setAnswers(review?.answers ?? {});
                      setScore(review?.score ?? null);
                      setEditing(false);
                    }}
                    className="min-h-[40px] rounded-full border border-gray-300 px-4 text-sm text-gray-700"
                  >
                    やめる
                  </button>
                )}
                <button
                  type="button"
                  onClick={saveSelf}
                  disabled={saving}
                  className="min-h-[40px] rounded-full bg-amber-600 px-5 text-sm text-white hover:bg-amber-700 disabled:opacity-50"
                >
                  {saving ? "保存中..." : "💾 保存"}
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => setEditing(true)}
                className="min-h-[40px] rounded-full border border-amber-300 bg-white px-4 text-sm text-amber-900 hover:bg-amber-50"
              >
                ✏️ 書き足す・直す
              </button>
            )}
          </div>
        )}
      </div>
    </details>
  );
}
