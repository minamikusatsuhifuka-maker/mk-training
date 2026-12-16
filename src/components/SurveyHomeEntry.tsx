"use client";

// 第9便: ホームの入口「🧭 5つの基本的欲求サーベイ」→ マイプロフィールのサーベイ欄へ直接移動。
// 状態とボタン名はマイプロフィール・スタッフ管理と同じ表記（lib/needs-survey の surveyCompletion）。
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

  if (!c) return null;
  // 第10便: 本人の画面の「次にすること」と同じ文（1つ目だけ）
  // 第30便: 共有方法の確認が残っている人には、それをいちばん先に（1回押すだけで済むため）
  const ask = c.state === "partial" ? (c.policyPending ? SURVEY_TODO.policy : (c.todo[0] ?? "")) : "";
  return (
    <Link
      href={c.policyPending && c.state !== "none" ? "/profile#needs-survey-policy" : "/profile#needs-survey"}
      className="flex items-center justify-between gap-2 rounded-xl border border-teal-200 bg-white p-3 hover:bg-teal-50/40 min-h-[52px]"
      data-home-survey-entry
    >
      <span className="min-w-0 space-y-1">
        <span className="flex flex-wrap items-center gap-2 text-sm font-bold text-gray-900">
          🧭 5つの基本的欲求サーベイ
          <SurveyStateChip state={c.state} />
        </span>
        {ask && <span className="block text-[11px] text-amber-800">{ask}</span>}
      </span>
      <span className="shrink-0 text-xs text-teal-800 underline underline-offset-2">
        {c.policyPending && c.state !== "none" ? "確認する" : SURVEY_ACTION_LABEL[c.state]} →
      </span>
    </Link>
  );
}
