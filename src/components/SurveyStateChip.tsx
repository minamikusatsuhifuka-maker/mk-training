// 第9便: サーベイの入力状態の表示（スタッフ画面・管理画面で同じ見た目・同じ表記）
import { SURVEY_STATE_LABEL, type SurveyInputState } from "@/lib/needs-survey";

const STYLE: Record<SurveyInputState, string> = {
  none: "bg-slate-100 text-slate-700 border-slate-300",
  partial: "bg-amber-50 text-amber-800 border-amber-300",
  done: "bg-teal-50 text-teal-800 border-teal-300",
};
const ICON: Record<SurveyInputState, string> = { none: "⬜", partial: "🟡", done: "✅" };

export function SurveyStateChip({ state, className = "" }: { state: SurveyInputState; className?: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap ${STYLE[state]} ${className}`}
      data-survey-state={state}
    >
      {ICON[state]} {SURVEY_STATE_LABEL[state]}
    </span>
  );
}
