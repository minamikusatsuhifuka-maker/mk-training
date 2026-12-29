"use client";

// 第27便→第28便: ポートフォリオのいちばん上「わたしのシート」の帯
// - キャラクターは院内にもともといる24体から本人が選ぶ（並びは院長が決めた順）。
//   選んでいないときは、その月の当番キャラ（月替わりマスコット）。
// - キャラクターはそれぞれの動き（ぴょんぴょん・波乗り・ふわふわ…）で動き、状況に合わせて声をかける。
//   キャラクターを押すと、跳ねて別のひとことを話す。
// - 色は本人が選ぶ。選んだものは本人の画面だけに出る。
// - 「学びを記録する」はここから1回で開ける。
import { useEffect, useState } from "react";
import { SHEET_COLORS, sheetColorStyle, type SheetColor, type SheetTheme } from "@/lib/sheet-theme";
import { CharacterSVG, MotionCharacter } from "@/components/CharacterNotification";
import { CHARACTER_CHOICES, PORTFOLIO_CHOICES, RETIRED_CHARACTER_LABELS } from "@/lib/character-order";
import { autoMascotForYm, currentYm, loadMascotDuty } from "@/lib/mascot-duty";
import { PortalDog } from "@/components/portal-dog/PortalDog";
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
  const [picking, setPicking] = useState(false);
  // 第142便: 選べるのは決まった9種（＋ちわわ）。並び替えの設定は使わない
  const choices = PORTFOLIO_CHOICES;
  const [duty, setDuty] = useState<CharacterSvgType>(() => autoMascotForYm(currentYm()));
  const [tap, setTap] = useState(-1);
  const [bounce, setBounce] = useState(0);

  useEffect(() => {
    let alive = true;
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
  const label = theme.character ? (choices.find((x) => x.type === type)?.label ?? CHARACTER_CHOICES.find((x) => x.type === type)?.label ?? RETIRED_CHARACTER_LABELS[type as CharacterSvgType] ?? "") : "";
  const said = tap < 0 ? message : TAP_LINES[tap % TAP_LINES.length];
  const onTap = () => {
    setTap((t) => t + 1);
    setBounce((b) => b + 1);
  };

  return (
    <section className="rounded-2xl border border-[var(--sheet-border)] bg-[var(--sheet-band)] p-3" style={sheetColorStyle(theme.color)} data-sheet-hero>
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
            {theme.character ? <MotionCharacter svgType={type} size={68} /> : <PortalDog size={64} label="当院のチワワ" />}
          </div>
        </button>
        <div className="min-w-0 flex-1">
          <p className="text-base font-bold text-[var(--sheet-text)]">{name ? `${name}さんのシート` : "わたしのシート"}</p>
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
                  {s.label} <b className="text-[var(--sheet-text)]">{s.value}</b>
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
          className="min-h-[44px] flex-1 rounded-full px-4 text-sm font-medium text-white bg-[var(--sheet-btn)] hover:bg-[var(--sheet-btn-hover)]"
          data-add-learning
        >
          ＋ 学びを記録する
        </button>
        <button
          type="button"
          onClick={() => setPicking((v) => !v)}
          aria-expanded={picking}
          className="min-h-[44px] rounded-full border border-[var(--sheet-border)] bg-white px-4 text-sm text-[var(--sheet-text)] hover:bg-[var(--sheet-band)]"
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
                className={`flex flex-col items-center rounded-xl border p-1.5 ${theme.character === "" ? "border-2 border-[var(--sheet-btn)] bg-[var(--sheet-band)]" : "border-gray-100 hover:bg-gray-50"}`}
              >
                <PortalDog size={40} label="ちわわ" />
                <span className="text-[11px] leading-tight text-gray-700">ちわわ</span>
              </button>
              {/* いま選んでいるキャラが一覧にないときも、そのまま残して表示する */}
              {[...(theme.character && !choices.some((c) => c.type === theme.character) ? [{ type: theme.character as CharacterSvgType, label }] : []), ...choices].map((ch) => {
                const on = ch.type === theme.character;
                return (
                  <button
                    key={ch.type}
                    type="button"
                    aria-pressed={on}
                    onClick={() => onTheme({ ...theme, character: ch.type })}
                    className={`flex flex-col items-center rounded-xl border p-1.5 ${on ? "border-2 border-[var(--sheet-btn)] bg-[var(--sheet-band)]" : "border-gray-100 hover:bg-gray-50"}`}
                  >
                    <CharacterSVG type={ch.type} size={44} />
                    <span className={`whitespace-pre-line text-center leading-tight text-gray-700 ${ch.label.length > 10 ? "text-[10px]" : "text-[11px]"}`}>{ch.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
          <div>
            <p className="mb-1.5 text-xs font-medium text-gray-700">色</p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3" role="radiogroup" aria-label="色">
              {(Object.keys(SHEET_COLORS) as SheetColor[]).map((k) => {
                const on = k === theme.color;
                const p = SHEET_COLORS[k];
                return (
                  <button
                    key={k}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => onTheme({ ...theme, color: k })}
                    style={{ backgroundColor: p.band, borderColor: on ? p.button : p.border, color: p.text }}
                    className={`flex min-h-[48px] items-center gap-2 rounded-xl px-3 text-left text-sm ${on ? "border-2 font-medium" : "border"}`}
                  >
                    <span
                      className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full"
                      style={{ backgroundColor: on ? p.button : p.dot }}
                      aria-hidden="true"
                    >
                      {on && (
                        <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="#ffffff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M3.5 8.5 L6.5 11.5 L12.5 4.5" />
                        </svg>
                      )}
                    </span>
                    {p.label}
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
