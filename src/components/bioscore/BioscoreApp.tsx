"use client";

// バイオスコア（看護師用）：教育・採点練習・投与要件確認・保険請求補助をまとめたアプリ
// ホームの6つの入口：①新規導入 ②バイオスイッチ ③継続投与・経過評価 ④基礎から学ぶ ⑤写真で練習する ⑥薬剤別投与要件・保険算定ガイド
// 入力途中のデータは、このPCのブラウザ内（localStorage）だけに自動保存する。外部には送らない。患者名・IDの欄は作らない。
import { useEffect, useState, useSyncExternalStore } from "react";
import { CaseFlow } from "@/components/bioscore/CaseFlow";
import { Learn, type LearnTab } from "@/components/bioscore/Learn";
import { Practice, emptyPractice, type PracticeState } from "@/components/bioscore/Practice";
import { DrugGuide } from "@/components/bioscore/DrugGuide";
import { ConfirmButton, btn } from "@/components/bioscore/ui";
import { emptyCase, newCourse, type CaseState } from "@/lib/bioscore/case";
import { EVENT_LABEL } from "@/lib/bioscore/engine";
import { eventOf } from "@/lib/bioscore/case";

type Screen = "home" | "case" | "learn" | "practice" | "guide";
type AppState = { screen: Screen; c: CaseState | null; step: number; learnTab: LearnTab; practice: PracticeState; savedAt?: string };

const KEY = "bioscore-draft-v2";
const INITIAL: AppState = { screen: "home", c: null, step: 0, learnTab: "terms", practice: emptyPractice() };

function readDraft(): string | null {
  try {
    return window.localStorage.getItem(KEY);
  } catch {
    return null;
  }
}
const subscribe = (cb: () => void) => {
  window.addEventListener("storage", cb);
  return () => window.removeEventListener("storage", cb);
};

const ENTRIES: { id: string; no: string; title: string; desc: string; does: string; color: string }[] = [
  { id: "new", no: "①", title: "新規導入", desc: "はじめて生物学的製剤を使う人", does: "条件 → 薬剤 → 採点 → 基準との比較 → チェック → 記録", color: "border-teal-600" },
  { id: "switch", no: "②", title: "バイオスイッチ", desc: "別の薬剤に切り替える人（再切替・4剤目以降も）", does: "治療歴を行で追加 → 初回・前回・現在・予定を比較", color: "border-sky-600" },
  { id: "continue", no: "③", title: "継続投与・経過評価", desc: "今の薬剤を続ける人・一時中止から再開する人", does: "今回のスコア → 初回からの変化とグラフ", color: "border-emerald-600" },
  { id: "learn", no: "④", title: "基礎から学ぶ", desc: "用語・面積とBSA・点数の見本・EASIの計算", does: "ふりがな付きで、見るところと根拠を確認", color: "border-amber-500" },
  { id: "practice", no: "⑤", title: "写真で練習する", desc: "初級・中級。模範スコアとの差と解説", does: "自分で採点 → 答え合わせ → 復習リスト", color: "border-violet-500" },
  { id: "guide", no: "⑥", title: "薬剤別投与要件・保険算定ガイド", desc: "対象・用量・基準・検査・摘要欄・出典", does: "資料の種類と確認状況を分けて表示", color: "border-rose-500" },
];

const SCREEN_TITLE: Record<Screen, string> = { home: "ホーム", case: "", learn: "④ 基礎から学ぶ", practice: "⑤ 写真で練習する", guide: "⑥ 薬剤別投与要件・保険算定ガイド" };

function startCase(entry: CaseState["entry"]): CaseState {
  const c = emptyCase(entry);
  if (entry !== "new") c.courses = [newCourse()];
  return c;
}

export default function BioscoreApp() {
  const [s, setS] = useState<AppState>(INITIAL);
  const [dirty, setDirty] = useState(false);
  const [pending, setPending] = useState<CaseState["entry"] | null>(null);
  const draft = useSyncExternalStore(subscribe, readDraft, () => null);

  // 自動保存（このPCのブラウザ内だけ）
  useEffect(() => {
    if (!dirty) return;
    try {
      window.localStorage.setItem(KEY, JSON.stringify(s));
    } catch {
      /* 保存できない環境では何もしない */
    }
  }, [s, dirty]);

  const update = (f: (p: AppState) => AppState) => {
    setDirty(true);
    setS(f);
  };
  const go = (screen: Screen) => {
    update((p) => ({ ...p, screen }));
    window.scrollTo({ top: 0 });
  };
  const begin = (entry: CaseState["entry"]) => {
    update((p) => ({ ...p, screen: "case", c: startCase(entry), step: 0 }));
    setPending(null);
    window.scrollTo({ top: 0 });
  };
  const restore = () => {
    try {
      const v = JSON.parse(draft ?? "") as AppState;
      setS({ ...INITIAL, ...v, practice: { ...emptyPractice(), ...v.practice } });
      setDirty(true);
    } catch {
      /* 壊れたデータは使わない */
    }
  };
  const clearAll = () => {
    try {
      window.localStorage.removeItem(KEY);
    } catch {
      /* noop */
    }
    setDirty(false);
    setS(INITIAL);
    window.dispatchEvent(new StorageEvent("storage"));
  };

  const inProgress = s.c;
  const draftInfo = (() => {
    if (dirty || !draft) return null;
    try {
      const v = JSON.parse(draft) as AppState;
      return v.c ? `${{ new: "① 新規導入", switch: "② バイオスイッチ", continue: "③ 継続投与" }[v.c.entry]}の入力途中` : "練習・学習の途中";
    } catch {
      return null;
    }
  })();

  return (
    <div className="space-y-4" data-testid="bioscore-app">
      {s.screen !== "home" && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2">
          <div className="flex items-center gap-2">
            <button type="button" className={btn.secondary} onClick={() => go("home")} data-testid="go-home">
              🏠 ホーム
            </button>
            <h2 className="text-lg font-bold text-slate-900">
              {s.screen === "case" && s.c ? `${{ new: "① 新規導入", switch: "② バイオスイッチ", continue: "③ 継続投与・経過評価" }[s.c.entry]}` : SCREEN_TITLE[s.screen]}
            </h2>
            {s.screen === "case" && s.c && eventOf(s.c) && <span className="rounded bg-sky-100 px-2 py-0.5 text-xs font-bold text-sky-900">判定：{EVENT_LABEL[eventOf(s.c)!]}</span>}
          </div>
          <span className="text-xs text-slate-500">💾 入力はこのPCのブラウザ内に自動保存（外部に送りません）</span>
        </div>
      )}

      {s.screen === "home" && (
        <div className="space-y-4" data-testid="home">
          {draftInfo && (
            <div className="flex flex-wrap items-center gap-2 rounded-xl border-2 border-teal-500 bg-teal-50 px-4 py-3 text-sm">
              <span>💾 前回の「{draftInfo}」がこのPCに残っています。</span>
              <button type="button" className={btn.primary} onClick={restore} data-testid="restore">
                続きから
              </button>
              <ConfirmButton label="消して新しく始める" question="保存されている入力途中のデータを消しますか？" className={btn.secondary} onConfirm={clearAll} />
            </div>
          )}
          {inProgress && (
            <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm">
              入力中：{{ new: "① 新規導入", switch: "② バイオスイッチ", continue: "③ 継続投与" }[inProgress.entry]}
              <button type="button" className={btn.small} onClick={() => go("case")} data-testid="resume-case">
                続ける
              </button>
            </div>
          )}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {ENTRIES.map((e) => {
              const isCase = e.id === "new" || e.id === "switch" || e.id === "continue";
              return (
                <div key={e.id} className={`flex flex-col rounded-2xl border-l-8 ${e.color} border-y border-r border-slate-200 bg-white p-4 shadow-sm`}>
                  <button
                    type="button"
                    data-testid={`entry-${e.id}`}
                    className="flex-1 text-left"
                    onClick={() => {
                      if (isCase) {
                        if (inProgress) setPending(e.id as CaseState["entry"]);
                        else begin(e.id as CaseState["entry"]);
                      } else go(e.id as Screen);
                    }}
                  >
                    <span className="block text-xl font-bold text-slate-900">
                      {e.no} {e.title}
                    </span>
                    <span className="mt-1 block text-sm text-slate-700">{e.desc}</span>
                    <span className="mt-2 block text-xs text-slate-500">{e.does}</span>
                  </button>
                  {pending === e.id && (
                    <div className="mt-2 flex flex-wrap items-center gap-2 rounded-lg bg-amber-50 p-2 text-xs text-amber-900">
                      入力中の症例を消して新しく始めますか？
                      <button type="button" className="rounded bg-amber-700 px-2 py-1 font-bold text-white" onClick={() => begin(e.id as CaseState["entry"])} data-testid="begin-new">
                        はい
                      </button>
                      <button type="button" className="rounded border border-slate-300 bg-white px-2 py-1" onClick={() => setPending(null)}>
                        いいえ
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          <div className="grid gap-3 text-xs text-slate-600 md:grid-cols-3">
            <p className="rounded-lg bg-slate-50 p-3">
              <b>はじめての人は ④ から。</b>用語と点数の見本を見てから ⑤ で練習すると、採点の差が小さくなります。
            </p>
            <p className="rounded-lg bg-slate-50 p-3">
              <b>空欄は「未評価」</b>で、0点とは別です。分からないときは「医師確認」を選びます。
            </p>
            <p className="rounded-lg bg-slate-50 p-3">
              <b>基準値との比較は、採点を確定した後</b>に出ます。「数値基準を満たす」と「投与・算定してよい」は別で、医師・医事が判断します。
            </p>
          </div>
        </div>
      )}

      {s.screen === "case" && s.c && (
        <CaseFlow
          c={s.c}
          up={(f) => update((p) => ({ ...p, c: p.c ? f(p.c) : p.c }))}
          step={s.step}
          setStep={(n) => update((p) => ({ ...p, step: n }))}
        />
      )}
      {s.screen === "learn" && <Learn tab={s.learnTab} setTab={(t) => update((p) => ({ ...p, learnTab: t }))} />}
      {s.screen === "practice" && <Practice s={s.practice} set={(f) => update((p) => ({ ...p, practice: f(p.practice) }))} />}
      {s.screen === "guide" && <DrugGuide />}
    </div>
  );
}
