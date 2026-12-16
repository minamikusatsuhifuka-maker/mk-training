"use client";

// 第27便: 個人シートのいちばん上「わたしのシート」の帯
// キャラクターと色は本人が選べる（着せかえ）。キャラクターがその時の状況に合わせて声をかける。
// 「学びを記録する」はここから1回で開ける（どの画面からでも分かる入口）。
import { useState } from "react";
import {
  SHEET_CHARACTERS,
  SHEET_COLORS,
  type SheetColor,
  type SheetTheme,
} from "@/lib/sheet-theme";
import { SheetCharacter } from "@/components/SheetCharacter";

export function SheetHero({
  name,
  theme,
  onTheme,
  message,
  happy,
  stats,
  onAddLearning,
}: {
  name: string;
  theme: SheetTheme;
  onTheme: (t: SheetTheme) => void;
  message: string;
  happy: boolean;
  stats: { label: string; value: string }[];
  onAddLearning: () => void;
}) {
  const c = SHEET_COLORS[theme.color];
  const [picking, setPicking] = useState(false);
  return (
    <section className={`rounded-2xl border ${c.border} ${c.band} p-3`} data-sheet-hero>
      <div className="flex items-start gap-3">
        <div className="shrink-0">
          <SheetCharacter id={theme.character} ink={c.ink} soft={c.soft} size={72} happy={happy} />
        </div>
        <div className="min-w-0 flex-1">
          <p className={`text-base font-bold ${c.text}`}>{name ? `${name}さんのシート` : "わたしのシート"}</p>
          <p className="relative mt-1 inline-block rounded-xl bg-white px-3 py-1.5 text-sm text-gray-800 shadow-sm">
            {message}
          </p>
          {stats.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {stats.map((s) => (
                <span key={s.label} className="rounded-full bg-white/80 px-2.5 py-0.5 text-xs text-gray-700">
                  {s.label} <b className={c.text}>{s.value}</b>
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={onAddLearning}
          className={`min-h-[44px] flex-1 rounded-full px-4 text-sm font-medium text-white ${c.button}`}
          data-add-learning
        >
          ＋ 学びを記録する
        </button>
        <button
          type="button"
          onClick={() => setPicking((v) => !v)}
          aria-expanded={picking}
          className="min-h-[44px] rounded-full border border-gray-200 bg-white px-4 text-sm text-gray-700 hover:bg-gray-50"
        >
          {picking ? "閉じる" : "着せかえ"}
        </button>
      </div>
      {picking && (
        <div className="mt-3 space-y-3 rounded-xl bg-white p-3">
          <div>
            <p className="mb-1.5 text-xs font-medium text-gray-700">キャラクター</p>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
              {SHEET_CHARACTERS.map((ch) => {
                const on = ch.id === theme.character;
                return (
                  <button
                    key={ch.id}
                    type="button"
                    aria-pressed={on}
                    onClick={() => onTheme({ ...theme, character: ch.id })}
                    className={`flex flex-col items-center rounded-xl border p-1.5 ${on ? `${c.border} ${c.band}` : "border-gray-100 hover:bg-gray-50"}`}
                  >
                    <SheetCharacter id={ch.id} ink={c.ink} soft={c.soft} size={44} />
                    <span className="text-[11px] text-gray-700">{ch.name}</span>
                  </button>
                );
              })}
            </div>
          </div>
          <div>
            <p className="mb-1.5 text-xs font-medium text-gray-700">色</p>
            <div className="flex flex-wrap gap-2">
              {(Object.keys(SHEET_COLORS) as SheetColor[]).map((k) => {
                const on = k === theme.color;
                return (
                  <button
                    key={k}
                    type="button"
                    aria-pressed={on}
                    onClick={() => onTheme({ ...theme, color: k })}
                    className={`flex min-h-[36px] items-center gap-1.5 rounded-full border px-3 text-xs ${on ? "border-gray-800 font-medium" : "border-gray-200"}`}
                  >
                    <span className={`h-3.5 w-3.5 rounded-full ${SHEET_COLORS[k].dot}`} aria-hidden="true" />
                    {SHEET_COLORS[k].label}
                  </button>
                );
              })}
            </div>
          </div>
          <p className="text-[11px] text-gray-500">選んだものは自分の画面だけに出ます。</p>
        </div>
      )}
    </section>
  );
}
