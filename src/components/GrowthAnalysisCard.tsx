"use client";

// 第33便: 面談の成長分析（AI）— 院長・担当の幹部だけ
// 面談で話したこと（メモ）＋これまでの面談の記録＋今年のふりかえり＋目標＋サーベイを材料に、
// アチーブメントピラミッド・アチーブメントゾーン・5つの基本的欲求で整理し、成長にフォーカスしたフィードバックの案を出す。
// 保存はしない（使う文はコピーして、記録・ひとことへ）。評価・等級には使わない。
import { useState } from "react";
import type { GrowthAnalysis } from "@/lib/growth-analysis";
import type { YearReview } from "@/lib/year-review";
import { yearReviewQuestions } from "@/lib/year-review";
import { entryRecordsMaterial, loadEntryRecords } from "@/lib/entry-records";

const STATUS_STYLE: Record<string, string> = {
  明確: "bg-emerald-50 text-emerald-800 border-emerald-200",
  一部: "bg-amber-50 text-amber-900 border-amber-200",
  まだ: "bg-gray-50 text-gray-600 border-gray-200",
};

export function GrowthAnalysisCard({
  userId,
  name,
  pastNotes,
  goalsText,
  surveyText,
}: {
  userId: string;
  name: string;
  /** これまでの面談の記録（新しい順・本文） */
  pastNotes: { date: string; body: string }[];
  /** 目標（段の名前：目標） */
  goalsText: string;
  /** サーベイの値（あれば） */
  surveyText: string;
}) {
  const [memo, setMemo] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [result, setResult] = useState<GrowthAnalysis | null>(null);
  const [copied, setCopied] = useState(false);

  const run = async () => {
    setBusy(true);
    setErr("");
    setCopied(false);
    try {
      // 今年のふりかえり（見られる人だけ取れる）
      let reviewText = "";
      try {
        const r = await fetch(`/api/growth/year-review?user=${encodeURIComponent(userId)}`, { cache: "no-store", credentials: "same-origin" });
        if (r.ok) {
          const j = (await r.json()) as { review: YearReview | null; year: number };
          if (j.review) {
            const qs = yearReviewQuestions(j.year);
            reviewText = qs
              .map((q) => {
                const pick = j.review!.answers[`${q.id}_pick`];
                const a = j.review!.answers[q.id];
                const score = q.score && j.review!.score !== null ? `${j.review!.score}点 ` : "";
                return a || pick || score ? `・${q.text}：${pick ? `［${pick}］` : ""}${score}${a ?? ""}` : "";
              })
              .filter(Boolean)
              .join("\n");
          }
        }
      } catch {
        /* ふりかえりが無くても続ける */
      }
      // 第34便: 入職時の想い・スカウターのポイント（見られる人だけ取れる）
      const entryText = entryRecordsMaterial(await loadEntryRecords(userId));
      const material = [
        `対象：${name}さん（当院のスタッフ）`,
        memo.trim() ? `【今日の面談で話したこと（院長のメモ）】\n${memo.trim()}` : "",
        pastNotes.length ? `【これまでの面談の記録（新しい順）】\n${pastNotes.slice(0, 3).map((n) => `（${n.date}）${n.body}`).join("\n")}` : "",
        reviewText ? `【本人の今年のふりかえり】\n${reviewText}` : "",
        goalsText ? `【本人の目標】\n${goalsText}` : "",
        surveyText ? `【5つの基本的欲求サーベイ】\n${surveyText}` : "",
        entryText ? `【入職時の記録（想い・資格・適性検査のポイント）】\n${entryText}` : "",
      ]
        .filter(Boolean)
        .join("\n\n");
      const res = await fetch("/api/growth/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ userId, material }),
      });
      const j = (await res.json().catch(() => null)) as { analysis?: GrowthAnalysis; error?: string } | null;
      if (!res.ok || !j?.analysis) throw new Error(j?.error || "分析できませんでした");
      setResult(j.analysis);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "分析できませんでした");
    } finally {
      setBusy(false);
    }
  };

  const copyFeedback = async () => {
    if (!result) return;
    const f = result.feedback;
    const text = [
      "【できていること】",
      ...f.acknowledge.map((x) => `・${x}`),
      "",
      "【期待していること】",
      f.expectation,
      "",
      "【次の一歩（選んでね）】",
      ...f.nextSteps.map((x) => `・${x}`),
      "",
      "【一緒にできること】",
      ...f.support.map((x) => `・${x}`),
    ].join("\n");
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 3000);
    } catch {
      setErr("コピーできませんでした。文を選んでコピーしてください");
    }
  };

  return (
    <section className="space-y-3 rounded-xl border border-indigo-200 bg-indigo-50/30 p-3" data-growth-analysis>
      <div>
        <h2 className="text-sm font-semibold text-indigo-950">🧭 成長の分析とフィードバックの案（AI）</h2>
        <p className="mt-0.5 text-[11px] leading-relaxed text-gray-600">
          面談の記録・今年のふりかえり・目標・サーベイを、アチーブメントピラミッド・アチーブメントゾーン・5つの基本的欲求で整理し、寄り添い型のフィードバックの案を出します。
          院長と担当の方だけが使えます。保存されません（使う文はコピーして、記録や「ひとこと」へ）。評価には使いません。
        </p>
      </div>
      <label className="block">
        <span className="text-xs text-gray-700">今日の面談で話したこと（メモ・箇条書きで大丈夫）</span>
        <textarea
          value={memo}
          onChange={(e) => setMemo(e.target.value)}
          rows={4}
          placeholder="例：患者さんの説明に自信がついてきた。来年は後輩に教えられるようになりたい。家族との時間も大切にしたい…"
          className="mt-1 w-full rounded-md border border-gray-200 bg-white px-2.5 py-2 text-sm focus:border-indigo-400 focus:outline-none"
        />
      </label>
      <p className="text-[11px] text-gray-500">
        一緒に使う材料：面談の記録 {Math.min(pastNotes.length, 3)}件・今年のふりかえり・目標{goalsText ? "" : "（未記入）"}・サーベイ{surveyText ? "" : "（未登録）"}。本人が何も書いていなくても、メモだけで分析できます。
      </p>
      <button
        type="button"
        onClick={run}
        disabled={busy}
        className="min-h-[44px] w-full rounded-full bg-indigo-700 px-4 text-sm font-medium text-white hover:bg-indigo-800 disabled:opacity-50"
      >
        {busy ? "分析しています…（30秒ほど）" : result ? "もう一度分析する" : "分析する"}
      </button>
      {err && <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">{err}</p>}

      {result && (
        <div className="space-y-3">
          {result.wants.length > 0 && (
            <div className="rounded-lg border border-gray-100 bg-white p-2.5">
              <p className="text-xs font-semibold text-gray-800">本人の想い・願望</p>
              <ul className="mt-1 space-y-0.5 text-sm text-gray-800">
                {result.wants.map((w) => (
                  <li key={w}>・{w}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="rounded-lg border border-gray-100 bg-white p-2.5">
            <p className="text-xs font-semibold text-gray-800">アチーブメントピラミッドで見ると（下が土台）</p>
            <ol className="mt-1.5 flex flex-col-reverse gap-1.5">
              {result.pyramid.map((p) => (
                <li key={p.stage} className="rounded-md border border-gray-100 p-2">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-gray-900">{p.stage}</span>
                    <span className={`rounded-full border px-2 py-0.5 text-[11px] ${STATUS_STYLE[p.status]}`}>{p.status}</span>
                  </div>
                  {p.note && <p className="mt-0.5 text-xs text-gray-700">{p.note}</p>}
                  {p.question && <p className="mt-0.5 text-xs text-indigo-900">問いかけ：{p.question}</p>}
                </li>
              ))}
            </ol>
          </div>

          <div className="rounded-lg border border-gray-100 bg-white p-2.5">
            <p className="text-xs font-semibold text-gray-800">
              アチーブメントゾーン（目標の高さ）：<span className="text-indigo-900">{result.zone.level}</span>
            </p>
            {result.zone.reason && <p className="mt-0.5 text-xs text-gray-700">{result.zone.reason}</p>}
            {result.zone.suggestion && <p className="mt-0.5 text-xs text-indigo-900">言い直しの案：{result.zone.suggestion}</p>}
          </div>

          {result.needs && (
            <div className="rounded-lg border border-gray-100 bg-white p-2.5">
              <p className="text-xs font-semibold text-gray-800">5つの基本的欲求から見た関わり方</p>
              <p className="mt-0.5 text-xs text-gray-700">{result.needs}</p>
            </div>
          )}

          <div className="rounded-lg border border-teal-200 bg-white p-2.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-teal-900">成長にフォーカスしたフィードバックの案</p>
              <button type="button" onClick={copyFeedback} className="rounded-full border border-teal-300 px-3 py-1 text-[11px] text-teal-800 hover:bg-teal-50">
                {copied ? "✓ コピーしました" : "まとめてコピー"}
              </button>
            </div>
            <p className="mt-1.5 text-[11px] font-medium text-gray-600">できていること（承認）</p>
            <ul className="text-sm text-gray-800">{result.feedback.acknowledge.map((x) => <li key={x}>・{x}</li>)}</ul>
            {result.feedback.expectation && (
              <>
                <p className="mt-1.5 text-[11px] font-medium text-gray-600">期待していること</p>
                <p className="text-sm text-gray-800">{result.feedback.expectation}</p>
              </>
            )}
            <p className="mt-1.5 text-[11px] font-medium text-gray-600">次の一歩（本人が選べる案）</p>
            <ul className="text-sm text-gray-800">{result.feedback.nextSteps.map((x) => <li key={x}>・{x}</li>)}</ul>
            <p className="mt-1.5 text-[11px] font-medium text-gray-600">院長・先輩ができるサポート</p>
            <ul className="text-sm text-gray-800">{result.feedback.support.map((x) => <li key={x}>・{x}</li>)}</ul>
          </div>
          <p className="text-[11px] text-gray-500">AIの案です。本人の言葉と院長の判断を大切にして使ってください。</p>
        </div>
      )}
    </section>
  );
}
