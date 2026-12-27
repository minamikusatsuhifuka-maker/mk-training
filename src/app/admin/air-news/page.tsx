"use client";

// 第89便: 📰 A.I.R.通信の管理（院長・事務長）
// 情報源（利用条件のメモつき）・件数、今すぐ作る、医療情報の確認、最新の配信と取得できなかった情報源
// 開始・停止・上限は「✨ AIの管理」で（費用の管理を1か所に）
import Link from "next/link";
import { useEffect, useState } from "react";
import { AirNewsList } from "@/components/AirNewsList";
import { AIR_CATEGORIES, type AirDigest, type AirSettings, type AirSource } from "@/lib/air-news";

type View = { settings: AirSettings; latest: AirDigest | null; blocked: string | null };

export default function AdminAirNewsPage() {
  const [v, setV] = useState<View | null>(null);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const load = () =>
    fetch("/api/admin/air-news", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j: View | null) => j && setV(j))
      .catch(() => setMsg("読み込めませんでした"));
  useEffect(() => {
    void load();
  }, []);
  if (!v) return <p className="p-6 text-sm text-[#4A5650]">{msg || "読み込み中…"}</p>;
  const s = v.settings;
  const setS = (p: Partial<AirSettings>) => setV({ ...v, settings: { ...s, ...p } });
  const setSrc = (i: number, p: Partial<AirSource>) => setS({ sources: s.sources.map((x, k) => (k === i ? { ...x, ...p } : x)) });
  const save = async () => {
    const r = await fetch("/api/admin/air-news", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ settings: s }) }).catch(() => null);
    setMsg(r?.ok ? "保存しました" : "保存できませんでした");
  };
  const post = async (body: object) => {
    setBusy(true);
    setMsg("");
    const r = await fetch("/api/admin/air-news", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
    const j = r ? ((await r.json().catch(() => null)) as { latest?: AirDigest; error?: string } | null) : null;
    setBusy(false);
    if (r?.ok && j?.latest) setV({ ...v, latest: j.latest });
    else setMsg(j?.error ?? "できませんでした");
  };
  const card = "rounded-2xl border border-[#E3DED6] bg-white p-4";
  return (
    <div className="mx-auto max-w-3xl space-y-4 p-4 md:p-6">
      <h1 className="text-lg font-bold text-[#2F3A34]">📰 A.I.R.通信</h1>
      <section className={card}>
        <p className="text-sm">
          状態：{v.blocked ? <span className="text-[#8A6420]">{v.blocked}</span> : <span className="text-[#3F5442]">開始しています（毎朝8時に作ります）</span>}
        </p>
        <p className="mt-1 text-xs text-[#5F6B64]">
          開始・停止・月の上限は
          <Link href="/admin/ai-hub" className="mx-1 underline">
            ✨ AIの管理
          </Link>
          で決めます。AIを使うのは1日1回だけで、全員に同じ内容を配ります（目安：月200〜400円）。
        </p>
        <button type="button" disabled={busy || !!v.blocked} onClick={() => post({ action: "run" })} className="mt-2 rounded-lg border border-[#CCD8CA] px-3 py-1.5 text-sm disabled:opacity-50">
          {busy ? "作っています…" : "今すぐ作る（AIの費用がかかります）"}
        </button>
      </section>

      <section className={card}>
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold">情報源</h2>
          <button type="button" onClick={() => setS({ sources: [...s.sources, { id: `s${Date.now().toString(36)}`, name: "新しい情報源", kind: "rss", target: "https://", category: AIR_CATEGORIES[0], enabled: false, terms: "" }] })} className="rounded-md border border-[#CCD8CA] px-2 py-1 text-xs">
            ＋ 追加
          </button>
        </div>
        <p className="mt-1 text-xs text-[#5F6B64]">再配布を禁じている情報源は使いません。有効にする前に、利用条件を確認してメモに残してください。</p>
        <div className="mt-2 space-y-2">
          {s.sources.map((x, i) => (
            <div key={x.id} className={`rounded-xl border p-2 text-sm ${x.enabled ? "border-[#CCD8CA]" : "border-[#EFEAE2] opacity-80"}`}>
              <div className="flex flex-wrap items-center gap-2">
                <label className="flex items-center gap-1">
                  <input type="checkbox" checked={x.enabled} onChange={(e) => setSrc(i, { enabled: e.target.checked })} />
                  使う
                </label>
                <input value={x.name} onChange={(e) => setSrc(i, { name: e.target.value })} className="min-w-[10rem] flex-1 rounded-md border border-[#DDD6CB] px-2 py-1" aria-label="名前" />
                <select value={x.kind} onChange={(e) => setSrc(i, { kind: e.target.value as AirSource["kind"] })} className="rounded-md border border-[#DDD6CB] px-1 py-1 text-xs">
                  <option value="rss">RSS</option>
                  <option value="pubmed">PubMed検索</option>
                </select>
                <select value={x.category} onChange={(e) => setSrc(i, { category: e.target.value })} className="rounded-md border border-[#DDD6CB] px-1 py-1 text-xs">
                  {AIR_CATEGORIES.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
                <button type="button" onClick={() => setS({ sources: s.sources.filter((_, k) => k !== i) })} className="rounded-md px-2 text-xs text-[#A9443C] hover:bg-[#FBEDEC]">
                  削除
                </button>
              </div>
              <input value={x.target} onChange={(e) => setSrc(i, { target: e.target.value })} className="mt-1 w-full rounded-md border border-[#DDD6CB] px-2 py-1 text-xs" aria-label={x.kind === "pubmed" ? "検索の式" : "フィードのURL"} />
              <input value={x.terms} onChange={(e) => setSrc(i, { terms: e.target.value })} placeholder="利用条件のメモ" className="mt-1 w-full rounded-md border border-[#DDD6CB] px-2 py-1 text-xs" />
            </div>
          ))}
        </div>
        <label className="mt-2 flex items-center gap-2 text-sm">
          1日の件数
          <input type="number" min={3} max={10} value={s.maxItems} onChange={(e) => setS({ maxItems: Number(e.target.value) })} className="w-20 rounded-md border border-[#DDD6CB] px-2 py-1" />件まで
        </label>
        <button type="button" onClick={save} className="mt-2 rounded-lg bg-[#56705A] px-4 py-2 text-sm font-semibold text-white">
          保存する
        </button>
      </section>

      <section className="space-y-2">
        <h2 className="text-sm font-semibold">最新の配信</h2>
        {msg && <p className="text-sm text-[#4F5A54]">{msg}</p>}
        {!v.latest ? (
          <p className="text-sm text-[#5F6B64]">まだありません</p>
        ) : (
          <>
            <p className="text-xs text-[#5F6B64]">
              {v.latest.date}・{v.latest.items.length}件（候補 {v.latest.candidates}件）
            </p>
            {v.latest.errors.length > 0 && (
              <ul className="rounded-lg bg-[#FBF1E0] px-3 py-2 text-xs text-[#7A5418]">
                {v.latest.errors.map((e) => (
                  <li key={e}>{e}</li>
                ))}
              </ul>
            )}
            <AirNewsList items={v.latest.items} audience="すべて" onReview={(id) => post({ action: "review", date: v.latest!.date, id })} />
          </>
        )}
      </section>
    </div>
  );
}
