"use client";

// バイオスコア：はじめてガイド（最初に一度だけ流れを案内する。あとから何度でも開ける）
// 見たかどうかはこのPCのブラウザ内にだけ記録する（外部には送らない）。
import { useEffect, useState } from "react";
import { btn } from "@/components/bioscore/ui";
import { DECISION_RULES } from "@/data/bioscore/rules";

const KEY = "bioscore-first-guide-v1";

export function firstGuideSeen(): boolean {
  try {
    return localStorage.getItem(KEY) === "seen";
  } catch {
    return false;
  }
}
function markSeen() {
  try {
    localStorage.setItem(KEY, "seen");
  } catch {
    /* 保存できない環境では毎回表示する */
  }
}

type Slide = { title: string; body: React.ReactNode };

const SLIDES: Slide[] = [
  {
    title: "この画面でやること",
    body: (
      <>
        <p>診察の前に、患者さんの皮膚を見て点数をつけ、<b>看護記録にコピー</b>します。</p>
        <p className="mt-2">流れは3つだけです：<b>① 疾患・薬剤を選ぶ → ② 観察して採点する → ③ 看護記録をコピー</b>。</p>
        <p className="mt-2 text-sm text-slate-600">投与するかどうか・量は医師が決めます。この画面は採点と記録のためのものです。</p>
      </>
    ),
  },
  {
    title: "① 疾患・薬剤を選ぶ",
    body: (
      <>
        <p>疾患（アトピー性皮膚炎・結節性痒疹・乾癬）と、予定の薬剤を選びます。<b>選んだ内容で、採点する項目が決まります。</b></p>
        <p className="mt-2">薬剤が分からないときは、選ばずに進んでかまいません。患者さんの名前やIDは入力しません。</p>
      </>
    ),
  },
  {
    title: "② 観察して採点する",
    body: (
      <>
        <ul className="ml-5 list-disc space-y-1">
          <li>画面の<b>いちばん下</b>に「いま何をしているか」と「次にすること」が出ます。<b>大きなボタンを押すと、次の入力欄へ移動</b>します。</li>
          <li>点数のボタンには、程度と目安の文が書いてあります。右側の<b>見本の図</b>と見比べて選びます。</li>
          <li>EASIは「頭頸部 → 上肢 → 体幹 → 下肢」の順に、面積と4つの症状を入れます。</li>
          <li>BSAは<b>体の図を押して</b>、手のひら何枚分かを足して数えます。</li>
          <li>見ていない・判断できない項目は<b>空欄（未評価）</b>のまま。0は「観察して所見がなかった」ときだけです。</li>
        </ul>
      </>
    ),
  },
  {
    title: "迷ったときの決まり",
    body: (
      <ul className="ml-5 list-disc space-y-1">
        {DECISION_RULES.map((r) => (
          <li key={r.id}>
            <b>{r.when}</b>：{r.rule}
          </li>
        ))}
        <li className="list-none text-sm text-slate-600">採点画面の上にも、いつでも出ています。</li>
      </ul>
    ),
  },
  {
    title: "③ 看護記録をコピー",
    body: (
      <>
        <p>全部入ると、下のボタンが<b>「看護記録を確認してコピー」</b>になります。</p>
        <p className="mt-2">記録の画面で<b>「自分で確認するチェックリスト」</b>を見て、見落としがないか確かめてから、［コピー］を押して看護記録に貼り付けます。</p>
        <p className="mt-2 text-sm text-slate-600">このガイドは、画面の上の「はじめてガイド」ボタンでいつでも見直せます。</p>
      </>
    ),
  },
];

export function FirstGuide({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [i, setI] = useState(0);
  const close = () => {
    markSeen();
    setI(0);
    onClose();
  };
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });
  if (!open) return null;
  const s = SLIDES[i];
  const last = i === SLIDES.length - 1;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-label="はじめてガイド" data-testid="first-guide">
      <div className="w-full max-w-2xl space-y-4 rounded-2xl bg-white p-5 shadow-xl">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-bold text-teal-800">
            はじめてガイド　{i + 1} / {SLIDES.length}
          </p>
          <button type="button" className={btn.small} onClick={close} data-testid="first-guide-skip">
            閉じる
          </button>
        </div>
        <h3 className="text-xl font-bold text-slate-900" data-testid="first-guide-title">
          {s.title}
        </h3>
        <div className="min-h-[9rem] text-base leading-relaxed text-slate-800">{s.body}</div>
        <ol className="flex justify-center gap-1.5" aria-hidden>
          {SLIDES.map((_, k) => (
            <li key={k} className={`h-2 w-2 rounded-full ${k === i ? "bg-teal-700" : "bg-slate-300"}`} />
          ))}
        </ol>
        <div className="flex items-center justify-between gap-2">
          <button type="button" className={btn.secondary} disabled={i === 0} onClick={() => setI(i - 1)}>
            ← 前へ
          </button>
          {last ? (
            <button type="button" className={btn.primary} onClick={close} data-testid="first-guide-done">
              はじめる
            </button>
          ) : (
            <button type="button" className={btn.primary} onClick={() => setI(i + 1)} data-testid="first-guide-next">
              次へ →
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
