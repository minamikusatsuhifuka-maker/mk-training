"use client";

// 第87便: ✨ AIの管理（院長・河村）— AIの設定と使われ方を1か所で
// できること：AIアシスタントを使う／使わない、文章のひな形の追加・変更、利用回数とエラーの確認
// 確認できること：院内で使っているAIの一覧、AIの種類（AI設定）、個人情報の歯止め、外部サービスとのつながり、定期実行
import Link from "next/link";
import { useEffect, useState } from "react";
import type { AiAssistantSettings, AiTemplate } from "@/lib/ai-assistant";
import { FEATURE_LABEL, costYen, type AiBudgetSettings, type AiFeatureKey, type AiMeter } from "@/lib/ai-budget";

type View = { settings: AiAssistantSettings; budget: AiBudgetSettings; meter: (AiMeter & { month: string })[]; provider: string; model: string };
const yen = (n: number) => `${Math.round(n).toLocaleString("ja-JP")}円`;

const FEATURES: { name: string; where: string }[] = [
  { name: "🤖 AI院長（院長の知識・考え方・院内方針）", where: "別のアプリ（そのまま）" },
  { name: "💊 くすり・算定AI（薬剤・年齢制限・レセプト）", where: "スタッフ画面「🤖 AI院長」› くすり・算定（いつでも使えます）" },
  { name: "✍️ 文章づくり（AIアシスタント）", where: "スタッフ画面「🤖 AI院長」› 文章づくり（このページで開始・対象者・上限を決める）" },
  { name: "📝 文章を整える・タスクを読み取る・資料の取り込み", where: "各画面の「AIで整える」など" },
  { name: "🌱 可能性ノート・1on1の書き起こし・学びの下書き", where: "人材育成の画面" },
  { name: "📇 名刺・はがきの読み取り", where: "関係先の名簿・スタッフ連絡先" },
  { name: "🔬 ディープリサーチ", where: "管理画面（人材育成）" },
];

export default function AdminAiHubPage() {
  const [v, setV] = useState<View | null>(null);
  const [msg, setMsg] = useState("");
  useEffect(() => {
    fetch("/api/admin/ai-assistant", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j: View | null) => j && setV(j))
      .catch(() => setMsg("読み込めませんでした"));
  }, []);
  if (!v) return <p className="p-6 text-sm text-[#4A5650]">{msg || "読み込み中…"}</p>;
  const s = v.settings;
  const b = v.budget;
  const set = (p: Partial<AiAssistantSettings>) => setV({ ...v, settings: { ...s, ...p } });
  const setB = (p: Partial<AiBudgetSettings>) => setV({ ...v, budget: { ...b, ...p } });
  const setT = (i: number, p: Partial<AiTemplate>) => set({ templates: s.templates.map((t, k) => (k === i ? { ...t, ...p } : t)) });
  const save = async () => {
    setMsg("");
    const r = await fetch("/api/admin/ai-assistant", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ settings: s, budget: b }) }).catch(() => null);
    setMsg(r?.ok ? "保存しました" : "保存できませんでした");
  };
  const card = "rounded-2xl border border-[#E3DED6] bg-white p-4";
  return (
    <div className="mx-auto max-w-3xl space-y-4 p-4 md:p-6">
      <h1 className="text-lg font-bold text-[#2F3A34]">✨ AIの管理</h1>

      {/* 第88便: 費用管理（予算・上限・機能ごとの開始／停止・利用対象者）。判定はサーバー側 */}
      {(() => {
        const now = v.meter[0];
        const pct = b.monthlyBudgetYen > 0 ? (now.total.yen / b.monthlyBudgetYen) * 100 : 0;
        return (
          <section className={card}>
            <h2 className="text-sm font-semibold">今月のAIの利用（{now.month}）</h2>
            <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-[#EFEAE2]" aria-label={`予算の${Math.round(pct)}%`}>
              <div className={`h-full ${pct >= 100 ? "bg-[#B8423A]" : pct >= b.warnPercent ? "bg-[#D08C2E]" : "bg-[#56705A]"}`} style={{ width: `${Math.min(100, pct)}%` }} />
            </div>
            <p className="mt-1 text-sm">
              概算 <b>{yen(now.total.yen)}</b> ／ 予算 {yen(b.monthlyBudgetYen)}（{Math.round(pct)}%）・{now.total.calls}回・エラー {now.total.errors}回
            </p>
            <p className="mt-1 text-xs text-[#5F6B64]">予算の{b.warnPercent}%と100%を超えたときは、管理者にメールでも知らせます（月に1回ずつ）。</p>
            {pct >= b.warnPercent && pct < 100 && <p className="mt-1 rounded-md bg-[#FBF1E0] px-2 py-1 text-sm text-[#7A5418]">予算の{b.warnPercent}%を超えました</p>}
            {pct >= 100 && <p className="mt-1 rounded-md bg-[#FBEDEC] px-2 py-1 text-sm text-[#A9443C]">予算に達しました。新しいAI機能は来月まで止まっています{b.stopAllAtLimit ? "（既存のAI機能も止めています）" : ""}</p>}
            <table className="mt-2 w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-[#5F6B64]">
                  <th className="py-1">機能</th>
                  <th>回数</th>
                  <th>概算</th>
                  <th>役に立った・減った時間</th>
                </tr>
              </thead>
              <tbody>
                {Object.entries(now.byFeature).map(([k, r]) => (
                  <tr key={k} className="border-t border-[#EFEAE2]">
                    <td className="py-1.5">{FEATURE_LABEL[k as AiFeatureKey] ?? FEATURE_LABEL.other}</td>
                    <td>
                      {r.calls}
                      {r.errors > 0 && <span className="ml-1 text-xs text-[#A9443C]">（エラー{r.errors}）</span>}
                    </td>
                    <td>{yen(r.yen)}</td>
                    <td>{r.helpful ? `${r.helpful}回・約${Math.round((r.minutesSaved ?? 0) / 60 * 10) / 10}時間` : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-1 text-xs text-[#5F6B64]">
              先月（{v.meter[1].month}）：概算 {yen(v.meter[1].total.yen)}・{v.meter[1].total.calls}回。金額はトークン数×単価の目安です（正確な請求は Google AI Studio の請求画面で）。だれが何を聞いたかは記録しません。
            </p>
          </section>
        );
      })()}

      <section className={card}>
        <h2 className="text-sm font-semibold">機能ごとの開始・停止・利用対象者・上限</h2>
        <div className="mt-2 space-y-2">
          {(Object.keys(b.features) as AiFeatureKey[]).map((k) => {
            const f = b.features[k];
            const setF = (p: Partial<typeof f>) => setB({ features: { ...b.features, [k]: { ...f, ...p } } });
            return (
              <div key={k} className="flex flex-wrap items-center gap-3 rounded-xl border border-[#EFEAE2] p-2 text-sm">
                <span className="min-w-[12rem] flex-1 font-medium">{FEATURE_LABEL[k]}</span>
                <label className="flex items-center gap-1">
                  <input type="checkbox" checked={f.enabled} onChange={(e) => setF({ enabled: e.target.checked })} />
                  開始する
                </label>
                <select value={f.audience} onChange={(e) => setF({ audience: e.target.value as "admins" | "all" })} className="rounded-md border border-[#DDD6CB] px-2 py-1 text-xs">
                  <option value="admins">管理者だけ（試験運用）</option>
                  <option value="all">全スタッフ</option>
                </select>
                <label className="flex items-center gap-1 text-xs">
                  月の上限
                  <input type="number" min={0} step={100} value={f.monthlyLimitYen} onChange={(e) => setF({ monthlyLimitYen: Number(e.target.value) })} className="w-24 rounded-md border border-[#DDD6CB] px-2 py-1" />円
                </label>
                {k === "air-news" && (
                  <Link href="/admin/air-news" className="text-xs underline">
                    情報源・配信の管理
                  </Link>
                )}
              </div>
            );
          })}
        </div>
      </section>

      <section className={card}>
        <h2 className="text-sm font-semibold">AI全体の予算と料金の単価</h2>
        <div className="mt-2 grid gap-2 text-sm sm:grid-cols-2">
          <label>
            月の予算（円）
            <input type="number" min={0} step={500} value={b.monthlyBudgetYen} onChange={(e) => setB({ monthlyBudgetYen: Number(e.target.value) })} className="mt-0.5 w-full rounded-md border border-[#DDD6CB] px-2 py-1" />
          </label>
          <label>
            知らせる割合（%）
            <input type="number" min={10} max={100} value={b.warnPercent} onChange={(e) => setB({ warnPercent: Number(e.target.value) })} className="mt-0.5 w-full rounded-md border border-[#DDD6CB] px-2 py-1" />
          </label>
          <label>
            入力 100万トークンあたり（ドル）
            <input type="number" min={0} step={0.05} value={b.usdInPerM} onChange={(e) => setB({ usdInPerM: Number(e.target.value) })} className="mt-0.5 w-full rounded-md border border-[#DDD6CB] px-2 py-1" />
          </label>
          <label>
            出力 100万トークンあたり（ドル・思考を含む）
            <input type="number" min={0} step={0.05} value={b.usdOutPerM} onChange={(e) => setB({ usdOutPerM: Number(e.target.value) })} className="mt-0.5 w-full rounded-md border border-[#DDD6CB] px-2 py-1" />
          </label>
          <label>
            為替（1ドル＝円）
            <input type="number" min={50} max={500} value={b.yenPerUsd} onChange={(e) => setB({ yenPerUsd: Number(e.target.value) })} className="mt-0.5 w-full rounded-md border border-[#DDD6CB] px-2 py-1" />
          </label>
          <label className="sm:col-span-2">
            クリニック全体の実際の請求額（AI院長など、ほかのアプリも含む。Googleの請求画面の金額を月ごとに入れる）
            <span className="mt-1 flex flex-wrap gap-2">
              {[v.meter[1].month, v.meter[0].month].map((m) => (
                <span key={m} className="inline-flex items-center gap-1 text-xs">
                  {m}
                  <input type="number" min={0} step={10} value={b.billed[m] ?? ""} onChange={(e) => setB({ billed: { ...b.billed, [m]: Number(e.target.value) } })} className="w-28 rounded-md border border-[#DDD6CB] px-2 py-1" placeholder="円" />
                  円
                  {b.billed[m] !== undefined && <span className="text-[#5F6B64]">（ポータル分の概算 {yen(v.meter.find((x) => x.month === m)?.total.yen ?? 0)}）</span>}
                </span>
              ))}
            </span>
          </label>
          <label className="flex items-center gap-2 sm:col-span-2">
            <input type="checkbox" checked={b.stopAllAtLimit} onChange={(e) => setB({ stopAllAtLimit: e.target.checked })} />
            予算に達したら、これまでのAI機能（医療・研修AIなど）も止める
          </label>
        </div>
        <p className="mt-1 text-xs text-[#5F6B64]">
          いまのAI：{v.provider === "claude" ? "Claude" : "Gemini"}（{v.model}）。単価の既定は Gemini 3.8 Flash の 2027年1月からの標準料金（入力 $1.50・出力 $7.50）。1回の目安：AIアシスタント 約{yen(costYen(b, 4000, 1300))}。
        </p>
      </section>

      <section className={card}>
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold">文章のひな形（スタッフの画面にボタンで出ます）</h2>
          <button type="button" onClick={() => set({ templates: [...s.templates, { id: `t${Date.now().toString(36)}`, title: "新しいひな形", prompt: "" }] })} className="rounded-md border border-[#CCD8CA] px-2 py-1 text-xs">
            ＋ 追加
          </button>
        </div>
        <div className="mt-2 space-y-2">
          {s.templates.map((t, i) => (
            <div key={t.id} className="rounded-xl border border-[#EFEAE2] p-2">
              <div className="flex gap-2">
                <input value={t.title} maxLength={30} onChange={(e) => setT(i, { title: e.target.value })} className="flex-1 rounded-md border border-[#DDD6CB] px-2 py-1 text-sm" aria-label="ひな形の名前" />
                <button type="button" onClick={() => set({ templates: s.templates.filter((_, k) => k !== i) })} className="rounded-md px-2 text-xs text-[#A9443C] hover:bg-[#FBEDEC]">
                  削除
                </button>
              </div>
              <textarea value={t.prompt} maxLength={1500} rows={2} onChange={(e) => setT(i, { prompt: e.target.value })} className="mt-1 w-full rounded-md border border-[#DDD6CB] px-2 py-1 text-sm" aria-label="AIへのお願いの文" />
            </div>
          ))}
        </div>
      </section>

      <section className={card}>
        <h2 className="text-sm font-semibold">院内で使っているAI</h2>
        <ul className="mt-2 space-y-1 text-sm">
          {FEATURES.map((f) => (
            <li key={f.name} className="flex flex-wrap justify-between gap-2 border-t border-[#EFEAE2] pt-1">
              <span>{f.name}</span>
              <span className="text-xs text-[#5F6B64]">{f.where}</span>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-xs text-[#5F6B64]">
          AIの種類（Gemini／Claude）とモデルは
          <Link href="/admin/settings" className="mx-1 underline">
            AI設定
          </Link>
          で、AIが参照する理念・背景情報は
          <Link href="/admin/ai-background" className="mx-1 underline">
            背景情報・理念管理
          </Link>
          と
          <Link href="/admin/knowledge-system" className="mx-1 underline">
            組織知識ベース
          </Link>
          で決めます。
        </p>
      </section>

      <section className={card}>
        <h2 className="text-sm font-semibold">個人情報・機密情報の歯止め</h2>
        <ul className="mt-1 list-disc space-y-0.5 pl-5 text-sm text-[#38443E]">
          <li>AIアシスタントは、電話番号・メール・長い番号（患者番号など）・生年月日・患者さんの診療情報らしい文が入っていると、送らずに置き換えをお願いします</li>
          <li>医療の判断はしません（医療・研修AIで情報源を確かめ、最終的には医師へ）</li>
          <li>メール・Chatworkの文章は下書きだけ。送るのは本人が確かめてから</li>
          <li>だれが何を聞いたかは保存しません（回数・金額の目安・役に立った回数だけ）</li>
          <li>AIアシスタントが参照するのは理念・背景情報だけ。スタッフの記録・面談・連絡先・患者さんの情報は渡しません</li>
        </ul>
      </section>

      <section className={card}>
        <h2 className="text-sm font-semibold">外部サービス・定期実行</h2>
        <ul className="mt-1 space-y-1 text-sm">
          <li>Gmail・Chatwork・Googleカレンダー／Drive：<span className="text-[#8A6420]">未接続</span>（接続の前に、権限・費用・安全性をご相談）</li>
          <li>毎朝8時（日本時間）の定期実行：書類進捗・事前アンケート・お知らせの通知（動いています）／A.I.R.通信：準備中</li>
          <li>AIの回答へのフィードバック：AIアシスタントの「役に立った・減った時間」を数えています</li>
        </ul>
      </section>

      <div className="sticky bottom-0 flex items-center gap-3 border-t border-[#E3DED6] bg-[#FAF8F4]/95 py-3">
        <button type="button" onClick={save} className="rounded-lg bg-[#56705A] px-4 py-2 text-sm font-semibold text-white">
          保存する
        </button>
        {msg && <p className="text-sm text-[#4F5A54]">{msg}</p>}
      </div>
    </div>
  );
}
