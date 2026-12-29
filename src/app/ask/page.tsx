"use client";

// 第148便: 🤖 AI院長 — 入口はひとつ。聞いたことに合わせて、答えるAIを自動で選ぶ
// - 理念・判断・考え方 → AI院長（院長の判断基準で答える）
// - 薬・禁忌・算定 → くすり・算定（医療・研修AI）
// - 文章づくり → 文章づくり（AIアシスタント）
// 患者さん・スタッフの個人情報は入れない
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AI_INCHO_URL } from "@/lib/external-links";
import { ROUTE_LABEL, routeOf, type AskRoute } from "@/lib/ask-route";

const EXAMPLES = ["患者さんにどう声をかけたらよいか迷う", "プロトピックは何歳から使える？", "お知らせの文章を整えて", "忙しいときの優先順位の考え方は？"];

export default function AskPage() {
  const router = useRouter();
  const [q, setQ] = useState("");
  // 第151便: 打つ手が止まったら、AIが係を選ぶ（名前などは伏せて送る）。AIが使えないときは、いつもの言葉の判定
  const [ai, setAi] = useState<{ q: string; route: AskRoute; reason: string } | null>(null);
  useEffect(() => {
    const text = q.trim();
    if (text.length < 6) return;
    const ctl = new AbortController();
    const t = setTimeout(() => {
      fetch("/api/ask/sort", { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "same-origin", body: JSON.stringify({ q: text }), signal: ctl.signal })
        .then((r) => (r.ok ? r.json() : null))
        .then((j: { ai?: boolean; route?: AskRoute; reason?: string } | null) => {
          if (j?.ai && j.route) setAi({ q: text, route: j.route, reason: j.reason ?? "" });
        })
        .catch(() => {});
    }, 1200);
    return () => {
      clearTimeout(t);
      ctl.abort();
    };
  }, [q]);
  const aiNow = ai && ai.q === q.trim() ? ai : null;
  const route: AskRoute | null = q.trim() ? (aiNow?.route ?? routeOf(q)) : null;
  const go = (r: AskRoute) => {
    const text = q.trim();
    const enc = encodeURIComponent(text);
    if (r === "incho") {
      window.open(text ? `${AI_INCHO_URL}?q=${enc}` : AI_INCHO_URL, "_blank", "noopener,noreferrer");
      return;
    }
    router.push(`${r === "medical" ? "/ai-chat" : "/assistant"}${text ? `?q=${enc}` : ""}`);
  };
  return (
    <div className="mx-auto max-w-3xl space-y-4 p-1">
      <div>
        <h1 className="text-2xl font-bold text-[#2F3A34]">🤖 AI院長に聞く</h1>
        <p className="mt-1 text-sm text-[#5F6B64]">なんでも聞いてください。内容に合わせて、答える係を自動で選びます。患者さん・スタッフの名前などは入れないでください。</p>
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (route) go(route);
        }}
        className="space-y-2 rounded-2xl border border-[#D9E2D6] bg-white p-3"
      >
        <textarea value={q} onChange={(e) => setQ(e.target.value)} rows={3} placeholder="例：新人さんへの教え方で迷っています" className="w-full rounded-lg border border-[#DDD6CB] px-3 py-2 text-[15px]" aria-label="聞きたいこと" />
        <div className="flex flex-wrap items-center gap-2">
          {route && (
            <span className="text-sm text-[#3F5442]" aria-live="polite">
              {ROUTE_LABEL[route].icon} <b>{ROUTE_LABEL[route].name}</b> が答えます
              {aiNow?.reason && <span className="ml-1 text-xs text-[#5F6B64]">（🤖 {aiNow.reason}）</span>}
            </span>
          )}
          <button type="submit" disabled={!route} className="ml-auto min-h-[44px] rounded-lg bg-[#3F5442] px-5 text-sm font-semibold text-white disabled:opacity-40">
            聞く
          </button>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {EXAMPLES.map((e) => (
            <button key={e} type="button" onClick={() => setQ(e)} className="min-h-[36px] rounded-full border border-[#E3DED6] bg-[#FAF8F4] px-3 text-[12.5px] text-[#4F5A54]">
              {e}
            </button>
          ))}
        </div>
      </form>
      <div>
        <p className="mb-1.5 text-xs text-[#5F6B64]">係を選んで開くこともできます</p>
        <div className="grid gap-2 sm:grid-cols-3">
          {(["incho", "medical", "writing"] as const).map((r) => (
            <button key={r} type="button" onClick={() => go(r)} className="min-h-[72px] rounded-xl border border-[#E3DED6] bg-white p-3 text-left hover:bg-[#FAF8F4]">
              <span className="text-xl" aria-hidden>{ROUTE_LABEL[r].icon}</span>
              <span className="ml-1 font-semibold text-[#2F3A34]">{ROUTE_LABEL[r].name}</span>
              <span className="mt-0.5 block text-xs text-[#5F6B64]">{ROUTE_LABEL[r].desc}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
