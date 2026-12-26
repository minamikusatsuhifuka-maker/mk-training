"use client";

// 第24便: 人生ピラミッド（アチーブメントピラミッド）を、ポートフォリオの目標から図にする
// 土台＝目的（価値観・人生の目的）→ 3年後 → 年間 → 半期 → 月 → 週（上へ行くほど今日に近い）。
// 横に「当院の理念」を並べ、個人の願望と理念が重なる所を意識できるようにする。
// 書き込みはしない（各段は下の「目標」の欄で書く）。
import type { Goal, GoalLevel } from "@/lib/staff-growth";

const LAYERS: { level: GoalLevel; label: string; width: string; tone: string }[] = [
  { level: "weekly", label: "週の実践", width: "w-[40%]", tone: "bg-teal-50 border-teal-200" },
  { level: "monthly", label: "月の行動目標", width: "w-[52%]", tone: "bg-teal-50 border-teal-200" },
  { level: "half", label: "半期目標", width: "w-[64%]", tone: "bg-sky-50 border-sky-200" },
  { level: "annual", label: "年間目標", width: "w-[76%]", tone: "bg-sky-50 border-sky-200" },
  { level: "three_year", label: "3年後のありたい姿", width: "w-[88%]", tone: "bg-amber-50 border-amber-200" },
  { level: "purpose", label: "目的・価値観（土台）", width: "w-full", tone: "bg-amber-100 border-amber-300" },
];

function latest(goals: Goal[], level: GoalLevel): Goal | undefined {
  return goals
    .filter((g) => g.level === level)
    .sort((a, b) => (b.updatedAt || b.createdAt || "").localeCompare(a.updatedAt || a.createdAt || ""))[0];
}

export function LifePyramid({
  goals,
  mode,
  onPick,
}: {
  goals: Goal[];
  mode: "self" | "staff";
  /** 第25便: 段を押すと、その段の目標の欄へ（本人の画面） */
  onPick?: (level: GoalLevel) => void;
}) {
  const filled = LAYERS.filter((l) => latest(goals, l.level)).length;
  return (
    <details className="group rounded-xl border border-gray-200 bg-white" open={filled > 0 || undefined} data-life-pyramid>
      <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-3 py-2.5">
        <span className="text-sm font-semibold text-gray-900">人生ピラミッド（目的から今日の行動まで）</span>
        <span className="shrink-0 text-[11px] text-gray-500">
          {filled}/{LAYERS.length} 段 <span className="inline-block transition-transform group-open:rotate-90">›</span>
        </span>
      </summary>
      <div className="space-y-3 border-t border-gray-100 px-3 pb-3 pt-2">
        <p className="text-[11px] leading-relaxed text-gray-600">
          いちばん下の「目的・価値観」が土台です。土台がはっきりするほど、上の目標と毎日の行動がぶれなくなります。
          {mode === "self" ? "段を押すと、その段の目標を書けます。" : ""}
        </p>
        <div className="flex flex-col items-center gap-1" role="list" aria-label="人生ピラミッド">
          {LAYERS.map((l) => {
            const g = latest(goals, l.level);
            const cls = `${l.width} rounded-md border px-2.5 py-1.5 text-center ${g ? l.tone : "border-dashed border-gray-200 bg-gray-50"}`;
            const inner = (
              <>
                <p className="text-[10px] font-medium text-gray-500">{l.label}</p>
                <p className={`text-xs leading-snug ${g ? "text-gray-900" : "text-gray-400"}`}>
                  {g ? g.title : onPick ? "まだ書いていません　書く ›" : "まだ書いていません"}
                </p>
              </>
            );
            return onPick ? (
              <button key={l.level} type="button" role="listitem" onClick={() => onPick(l.level)} className={`${cls} hover:ring-2 hover:ring-teal-200`}>
                {inner}
              </button>
            ) : (
              <div key={l.level} role="listitem" className={cls}>
                {inner}
              </div>
            );
          })}
        </div>
        {/* 当院の理念（ブック P.4）と重ねる */}
        <div className="rounded-lg border border-teal-200 bg-teal-50/60 p-2.5">
          <p className="text-[11px] font-medium text-teal-900">土台と重ねる：当院の理念（コーポレートデザインブック）</p>
          <p className="mt-0.5 text-sm font-semibold text-teal-950">感謝・誠実・分かち愛</p>
          <p className="text-xs text-teal-900">変化を楽しむ最高のチーム医療の追求 ／ 患者さんの人生好転 ／ 四方よしの信頼関係</p>
          <p className="mt-1 text-[11px] text-gray-600">
            「自分の目的と、クリニックの理念が重なり合う部分を大切に育てていきましょう。」（フィロソフィー③）
          </p>
        </div>
      </div>
    </details>
  );
}
