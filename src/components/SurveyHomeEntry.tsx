"use client";

// 第9便: ホームの入口「🧭 5つの基本的欲求サーベイ」→ マイプロフィールのサーベイ欄へ直接移動。
// 状態とボタン名はマイプロフィール・スタッフ管理と同じ表記（lib/needs-survey の surveyCompletion）。
// 第31便: 修正が必要な人には、直し終わるまで毎回「修正が必要です」とやることの一覧を出す。
//   そろった人（done）には出さない。まだ入れていない人には、やさしい入口だけ。
// プロフィールが取れない（未ログインなど）ときは何も出さない。

import { useEffect, useState } from "react";
import Link from "next/link";
import { surveyCompletion, SURVEY_ACTION_LABEL, SURVEY_TODO, type SurveyCompletion } from "@/lib/needs-survey";
import type { StaffProfile } from "@/lib/staff-profiles";
import { SurveyStateChip } from "@/components/SurveyStateChip";

export function SurveyHomeEntry() {
  const [c, setC] = useState<SurveyCompletion | null>(null);

  useEffect(() => {
    let alive = true;
    fetch("/api/profile", { cache: "no-store", credentials: "same-origin" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { profile?: StaffProfile } | null) => {
        if (alive && j?.profile) setC(surveyCompletion(j.profile.needsSurvey ?? null));
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  if (!c || c.state === "done") return null;

  if (c.state === "partial") {
    // 共有方法の確認は1回押すだけなので、いちばん先に
    const todos = c.policyPending ? [SURVEY_TODO.policy, ...c.todo.filter((t) => t !== SURVEY_TODO.policy)] : c.todo;
    return (
      <Link
        href={c.policyPending ? "/profile#needs-survey-policy" : "/profile#needs-survey"}
        className="block rounded-xl border-2 border-amber-300 bg-amber-50 p-3 hover:bg-amber-100/60"
        data-home-survey-entry="fix"
      >
        <span className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm font-bold text-amber-950">🧭 サーベイの修正が必要です（あと{todos.length}つ）</span>
          <span className="rounded-full bg-amber-600 px-3 py-1 text-xs font-medium text-white">修正する →</span>
        </span>
        <ul className="mt-1.5 space-y-0.5 text-xs text-amber-900">
          {todos.map((t) => (
            <li key={t}>・{t}</li>
          ))}
        </ul>
        <span className="mt-1 block text-[11px] text-amber-800">直し終わると、この知らせは消えます。</span>
      </Link>
    );
  }

  return (
    <Link
      href="/profile#needs-survey"
      className="flex items-center justify-between gap-2 rounded-xl border border-teal-200 bg-white p-3 hover:bg-teal-50/40 min-h-[52px]"
      data-home-survey-entry
    >
      <span className="flex flex-wrap items-center gap-2 text-sm font-bold text-gray-900">
        🧭 5つの基本的欲求サーベイ
        <SurveyStateChip state={c.state} />
      </span>
      <span className="shrink-0 text-xs text-teal-800 underline underline-offset-2">{SURVEY_ACTION_LABEL[c.state]} →</span>
    </Link>
  );
}
