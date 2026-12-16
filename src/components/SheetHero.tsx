"use client";

// 第27便→第28便: 個人シートのいちばん上「わたしのシート」の帯
// - キャラクターは院内にもともといる24体から本人が選ぶ（並びは院長が決めた順）。
//   選んでいないときは、その月の当番キャラ（月替わりマスコット）。
// - キャラクターはそれぞれの動き（ぴょんぴょん・波乗り・ふわふわ…）で動き、状況に合わせて声をかける。
//   キャラクターを押すと、跳ねて別のひとことを話す。
// - 色は本人が選ぶ。選んだものは本人の画面だけに出る。
// - 「学びを記録する」はここから1回で開ける。
import { useEffect, useState } from "react";
import { SHEET_COLORS, type SheetColor, type SheetTheme } from "@/lib/sheet-theme";
import { CharacterSVG, MotionCharacter } from "@/components/CharacterNotification";
import { CHARACTER_CHOICES, loadCharacterOrderedChoices, type CharacterChoice } from "@/lib/character-order";
import { autoMascotForYm, currentYm, loadMascotDuty } from "@/lib/mascot-duty";
import type { CharacterSvgType } from "@/types/portal";

// 押したときに話すひとこと（ブックと学びの3ステップから）
const TAP_LINES = [
  "書いたら、院長がひとこと返してくれるよ",
  "事実は一つ、解釈は無数。できたことから書こう",
  "学ぶ → やってみる → 分かち合う、の3つだよ",
  "小さな一歩が、大きな変化になるよ",
  "今日もおつかれさま！",
  "目標・目的なきところに成長無し、だね",
];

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
  const [choices, setChoices] = useState<CharacterChoice[]>(CHARACTER_CHOICES);
  const [duty, setDuty] = useState<CharacterSvgType>(() => autoMascotForYm(currentYm()));
  const [tap, setTap] = useState(-1);
  const [bounce, setBounce] = useState(0);

  useEffect(() => {
    let alive = true;
    loadCharacterOrderedChoices()
      .then((cs) => alive && setChoices(cs))
      .catch(() => {});
    loadMascotDuty()
      .then((d) => {
        const ym = currentYm();
        if (alive) setDuty(d.overrides[ym] ?? autoMascotForYm(ym));
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const type: CharacterSvgType = theme.character || duty;
  const label = choices.find((x) => x.type === type)?.label ?? "";
  const said = tap < 0 ? message : TAP_LINES[tap % TAP_LINES.length];
  const onTap = () => {
    setTap((t) => t + 1);
    setBounce((b) => b + 1);
  };

  return (
    <section className={`rounded-2xl border ${c.border} ${c.band} p-3`} data-sheet-hero>
      <div className="flex items-start gap-3">
        <button
          type="button"
          onClick={onTap}
          className="relative shrink-0 rounded-xl pb-2 pl-5 pr-2 pt-7 focus:outline-none focus-visible:ring-2 focus-visible:ring-gray-400"
          aria-label={`${label || "キャラクター"}を押して、ひとことを聞く`}
          title="押すと、ひとこと話します"
        >
          {/* 押したときは一度大きく跳ねる（key を変えてアニメーションをやり直す） */}
          <div key={bounce} style={bounce > 0 ? { animation: "sheetHeroJump 0.5s ease-out" } : undefined}>
            <MotionCharacter svgType={type} size={68} />
          </div>
        </button>
        <div className="min-w-0 flex-1">
          <p className={`text-base font-bold ${c.text}`}>{name ? `${name}さんのシート` : "わたしのシート"}</p>
          <p
            className={`relative mt-1 inline-block rounded-xl bg-white px-3 py-1.5 text-sm text-gray-800 shadow-sm ${happy && tap < 0 ? "font-medium" : ""}`}
            aria-live="polite"
          >
            {label && <span className="mr-1 text-xs text-gray-500">{label}</span>}
            {said}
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
          {picking ? "閉じる" : "キャラ・色を選ぶ"}
        </button>
      </div>
      {picking && (
        <div className="mt-3 space-y-3 rounded-xl bg-white p-3">
          <div>
            <p className="mb-1.5 text-xs font-medium text-gray-700">キャラクター（押すと、すぐ変わります）</p>
            <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-6">
              <button
                type="button"
                aria-pressed={theme.character === ""}
                onClick={() => onTheme({ ...theme, character: "" })}
                className={`flex flex-col items-center rounded-xl border p-1.5 ${theme.character === "" ? `${c.border} ${c.band}` : "border-gray-100 hover:bg-gray-50"}`}
              >
                <CharacterSVG type={duty} size={44} />
                <span className="text-[11px] leading-tight text-gray-700">今月の当番</span>
              </button>
              {choices.map((ch) => {
                const on = ch.type === theme.character;
                return (
                  <button
                    key={ch.type}
                    type="button"
                    aria-pressed={on}
                    onClick={() => onTheme({ ...theme, character: ch.type })}
                    className={`flex flex-col items-center rounded-xl border p-1.5 ${on ? `${c.border} ${c.band}` : "border-gray-100 hover:bg-gray-50"}`}
                  >
                    <CharacterSVG type={ch.type} size={44} />
                    <span className="text-[11px] leading-tight text-gray-700">{ch.label}</span>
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
