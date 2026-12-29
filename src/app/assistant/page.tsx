"use client";

// 第87便: ✨ AIアシスタント — STAFF PORTAL 全体の業務支援。どのカテゴリーからでも（左のメニューの上・ホーム）
// 目的別の入口と質問例で「何に使えるか」が分かるように。院長の考え方は AI院長、薬・レセプトは 医療・研修AI へ案内（重ねて作らない）
import { AiSecretary } from "@/components/AiSecretary";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { AI_INCHO_URL } from "@/lib/external-links";
import { PURPOSES, findPersonalInfo, type AiTemplate } from "@/lib/ai-assistant";

type Msg = { role: "user" | "assistant"; content: string };

export default function AssistantPage() {
  const [conf, setConf] = useState<{ enabled: boolean; reason?: string | null; templates: AiTemplate[] } | null>(null);
  const [thanked, setThanked] = useState<Set<number>>(new Set());
  const feedback = (i: number, minutes: number) => {
    setThanked(new Set([...thanked, i]));
    void fetch("/api/assistant/feedback", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ minutes }) }).catch(() => {});
  };
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  // 第149便: 院長・河村には「開始」の場所を出す
  const [isAdmin, setIsAdmin] = useState(false);
  useEffect(() => {
    fetch("/api/admin/my-items", { cache: "no-store", credentials: "same-origin" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { isAdmin?: boolean } | null) => setIsAdmin(!!j?.isAdmin))
      .catch(() => {});
  }, []);
  const box = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    fetch("/api/assistant", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { enabled?: boolean; reason?: string | null; templates?: AiTemplate[] } | null) => setConf({ enabled: !!j?.enabled, reason: j?.reason, templates: j?.templates ?? [] }))
      .catch(() => setConf({ enabled: false, templates: [] }));
  }, []);
  // 第148便: 「🤖 AI院長」から来たとき（?q=…）は、入力欄に入れておく（送る前に確かめられるように）
  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("q");
    if (q) void Promise.resolve().then(() => setInput(q));
  }, []);
  const put = (t: string) => {
    setInput(t);
    setTimeout(() => box.current?.focus(), 0);
  };
  const send = async () => {
    const text = input.trim();
    if (!text || busy) return;
    const pii = findPersonalInfo(text);
    if (pii.length) {
      setErr(`個人情報らしいもの（${pii.join("・")}）が入っています。消すか「Aさん」「000-0000」などに置き換えてください。`);
      return;
    }
    setErr("");
    const next = [...msgs, { role: "user" as const, content: text }];
    setMsgs(next);
    setInput("");
    setBusy(true);
    const r = await fetch("/api/assistant", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ messages: next }) }).catch(() => null);
    const j = r ? ((await r.json().catch(() => null)) as { text?: string; error?: string } | null) : null;
    setBusy(false);
    if (r?.ok && j?.text) setMsgs([...next, { role: "assistant", content: j.text }]);
    else setErr(j?.error ?? "答えられませんでした");
  };
  const copy = (t: string) => navigator.clipboard?.writeText(t).catch(() => {});

  return (
    <div className="mx-auto max-w-3xl space-y-4 p-4 md:p-6">
      {/* 第125便: AI秘書のキャラクター（白いふくろう・名前は検討中）。シンボルのチワワ・スタッフのキャラとは役割を分ける */}
      <div className="flex items-center gap-3">
        <AiSecretary size={64} />
        <div>
          <h1 className="text-lg font-bold text-[#2F3A34]">✍️ 文章づくり</h1>
          <p className="mt-1 text-sm text-[#4F5A54]">報告書・議事録・案内文・連絡文・アイデア出しを手伝います。例やひな形を押すと、入力欄に入ります。</p>
        </div>
      </div>

      <div className="grid gap-2 sm:grid-cols-2">
        {/* 第149便: ここは文章づくりだけ（AI院長・くすり・算定は「🤖 AI院長」から。未接続のものは出さない） */}
        {PURPOSES.filter((p) => p.mode === "assistant").map((p) => {
          const href = p.href === "AI_INCHO" ? AI_INCHO_URL : p.href;
          return (
            <div key={p.id} className={`rounded-xl border p-3 ${p.mode === "soon" ? "border-dashed border-[#DDD6CB] bg-[#FAF8F4]" : "border-[#E3DED6] bg-white"}`}>
              <p className="text-sm font-semibold text-[#2F3A34]">
                <span className="mr-1" aria-hidden="true">{p.icon}</span>
                {p.title}
                {p.mode === "soon" && <span className="ml-2 rounded-full bg-[#F3F0EA] px-1.5 text-[10px] font-normal text-[#6B756F]">準備中</span>}
              </p>
              {p.note && <p className="mt-0.5 text-xs text-[#5F6B64]">{p.note}</p>}
              <div className="mt-1.5 flex flex-wrap gap-1">
                {p.mode === "assistant" &&
                  p.examples.map((e) => (
                    <button key={e} type="button" onClick={() => put(e)} disabled={!conf?.enabled} className="rounded-full border border-[#CCD8CA] bg-[#F3F6F1] px-2 py-0.5 text-xs text-[#3F5442] disabled:opacity-50">
                      {e}
                    </button>
                  ))}
                {p.mode === "link" && href && (
                  <a href={href} target={href.startsWith("http") ? "_blank" : undefined} rel="noopener noreferrer" className="rounded-md border border-[#E3DED6] px-2 py-0.5 text-xs text-[#38443E] hover:bg-[#F3F1EC]">
                    開く{href.startsWith("http") ? " ↗" : " →"}
                  </a>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <section className="rounded-2xl border border-[#E3DED6] bg-white p-3">
        {conf && !conf.enabled ? (
          <div className="space-y-2 text-sm text-[#5F6B64]">
            <p>{conf.reason ?? "文章づくりは準備中です。"}</p>
            {isAdmin ? (
              <p>
                院長・河村へ：管理画面「✨ AIの管理」で「文章づくり（AIアシスタント）」を<b>開始</b>にすると、スタッフも使えます（月の上限額も決められます）。
                <Link href="/admin/ai-hub" className="ml-1 font-semibold text-[#3F5442] underline">✨ AIの管理を開く →</Link>
              </p>
            ) : (
              <p>院長・河村が開始すると使えます。それまでは「🤖 AI院長」で、考え方や薬・算定のことを聞けます。</p>
            )}
          </div>
        ) : (
          <>
            {conf && conf.templates.length > 0 && (
              <div className="mb-2 flex flex-wrap gap-1">
                <span className="text-xs text-[#5F6B64]">ひな形：</span>
                {conf.templates.map((t) => (
                  <button key={t.id} type="button" onClick={() => put(t.prompt)} className="rounded-md border border-[#E3DED6] px-2 py-0.5 text-xs hover:bg-[#F3F1EC]">
                    {t.title}
                  </button>
                ))}
              </div>
            )}
            <div className="max-h-[50vh] space-y-2 overflow-y-auto">
              {msgs.map((m, i) => (
                <div key={i} className={`rounded-xl px-3 py-2 text-sm whitespace-pre-wrap ${m.role === "user" ? "ml-8 bg-[#EEF2EC]" : "mr-8 border border-[#EFEAE2] bg-[#FBF8F3]"}`}>
                  {m.content}
                  {m.role === "assistant" && (
                    <span className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-[#5F6B64]">
                      <button type="button" onClick={() => copy(m.content)} className="underline">
                        コピー
                      </button>
                      {thanked.has(i) ? (
                        <span>ありがとうございます</span>
                      ) : (
                        <>
                          <span className="ml-2">役に立った？ 減った時間：</span>
                          {[5, 15, 30, 60].map((n) => (
                            <button key={n} type="button" onClick={() => feedback(i, n)} className="rounded-full border border-[#E3DED6] px-1.5 hover:bg-[#F3F1EC]">
                              {n}分
                            </button>
                          ))}
                        </>
                      )}
                    </span>
                  )}
                </div>
              ))}
              {busy && <p className="text-xs text-[#5F6B64]">考えています…</p>}
            </div>
            <textarea ref={box} value={input} onChange={(e) => setInput(e.target.value)} rows={3} placeholder="例：このメモを議事録に整えて（患者さん・スタッフの個人情報は入れないでください）" className="mt-2 w-full rounded-lg border border-[#DDD6CB] px-3 py-2 text-sm" />
            {err && <p className="mt-1 text-sm text-[#A9443C]">{err}</p>}
            <div className="mt-1 flex items-center gap-2">
              <button type="button" onClick={send} disabled={busy || !input.trim()} className="rounded-lg bg-[#56705A] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
                送る
              </button>
              {msgs.length > 0 && (
                <button type="button" onClick={() => setMsgs([])} className="rounded-lg border border-[#DDD6CB] px-3 py-2 text-sm">
                  新しく始める
                </button>
              )}
              <span className="ml-auto text-[11px] text-[#5F6B64]">医療の判断は医師へ。メールや連絡文は下書きです</span>
            </div>
          </>
        )}
      </section>
      <p className="text-xs text-[#5F6B64]">
        考え方・院内方針、薬・年齢制限・レセプトのことは
        <Link href="/ask" className="mx-1 underline">🤖 AI院長</Link>
        へ。
      </p>
    </div>
  );
}
