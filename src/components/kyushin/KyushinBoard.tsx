"use client";

// 第155便: 🗓️ 休診日（第1段）— スタッフの画面
// いちばん上に「わたしのやること」。タブは 🗓️ 休診日／📝 みんなの記録／🔁 引継ぎ（第158便：管理は管理画面「🗓️ 休診日管理」へ）
import { VendorDirectory } from "@/components/kyushin/VendorDirectory";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { jstToday, nameOf, scoreOf, dayLabel, stageOf, type KyushinPlan, type Todo } from "@/lib/kyushin";
import { FeatureUnavailable } from "@/components/FeatureGate";
import { DayCard } from "./DayCard";
import { btn, input, inputInline, kyPost, type KyData } from "./kyushin-client";

type Tab = "days" | "records" | "handover";
const TODO_ICON: Record<Todo["kind"], string> = { wish: "🙋", record: "📝", change: "🔁", leave: "🌿", decide: "🧭", job: "🔧" };

export function KyushinBoard() {
  const router = useRouter();
  const [d, setD] = useState<KyData | null>(null);
  const [err, setErr] = useState("");
  const [hidden, setHidden] = useState(false);
  const [tab, setTab] = useState<Tab>("days");
  const [showPast, setShowPast] = useState(false);
  const [focus, setFocus] = useState("");

  useEffect(() => {
    let alive = true;
    fetch("/api/kyushin", { cache: "no-store", credentials: "same-origin" })
      .then(async (r) => ({ ok: r.ok, j: (await r.json().catch(() => null)) as (KyData & { error?: string }) | null }))
      .then(({ ok, j }) => {
        if (!alive) return;
        if (j?.error === "Not Found") setHidden(true);
        else if (!ok || !j?.plan) setErr(j?.error ?? "読み込めませんでした");
        else setD(j);
      })
      .catch(() => alive && setErr("読み込めませんでした。通信を確かめてください"));
    return () => {
      alive = false;
    };
  }, []);

  // 通知などから #day-<id> で開いたとき、その日を開く
  useEffect(() => {
    if (typeof window === "undefined") return;
    const h = window.location.hash.replace(/^#day-/, "");
    if (h) queueMicrotask(() => setFocus(h));
  }, []);

  const onSaved = (p: { plan: KyushinPlan; todos: Todo[] }) => setD((x) => (x ? { ...x, ...p } : x));
  const today = jstToday();
  const days = useMemo(() => (d?.plan.days ?? []).filter((x) => (showPast ? x.date < today : x.date >= today)), [d, showPast, today]);
  const pastDays = useMemo(() => [...(d?.plan.days ?? [])].filter((x) => x.date < today).reverse(), [d, today]);
  const openHandovers = (d?.plan.handovers ?? []).filter((h) => h.status !== "done").length;

  if (hidden) return <FeatureUnavailable />;
  if (!d) return <div className="p-6 text-sm text-[#5F6B64]">{err || "読み込み中…"}</div>;
  const list = showPast ? [...days].reverse() : days;

  const goto = (t: Todo) => {
    if (t.kind === "decide" || t.kind === "change") {
      router.push(`/admin/kyushin#day-${t.dayId}`);
      return;
    }
    setTab("days");
    const day = d.plan.days.find((x) => x.id === t.dayId);
    if (day && day.date < today) setShowPast(true);
    setFocus(t.dayId);
    setTimeout(() => document.getElementById(`day-${t.dayId}`)?.scrollIntoView({ behavior: "smooth", block: "start" }), 80);
  };

  return (
    <div className="mx-auto max-w-4xl space-y-4 p-4 md:p-6" data-kyushin>
      <div>
        <h1 className="text-xl font-bold text-[#2F3A34]">🗓️ 休診日</h1>
        <p className="mt-0.5 text-sm text-[#4F5A54]">院長が研修などで不在の日に、ふだん後回しになる大切なことに取り組む日です。希望を出す → 担当が確定 → 当日の記録、の順に進みます。</p>
      </div>

      {/* わたしのやること */}
      <section className="rounded-xl border border-[#CCD8CA] bg-[#F4F7F2] p-3" data-kyushin-todos>
        <p className="text-sm font-semibold text-[#2F3A34]">✅ わたしのやること {d.todos.length > 0 ? `（${d.todos.length}）` : ""}</p>
        {d.todos.length === 0 ? (
          <p className="mt-1 text-sm text-[#5F6B64]">いまは、ありません。</p>
        ) : (
          <ul className="mt-2 space-y-1">
            {d.todos.map((t, i) => (
              <li key={i}>
                <button type="button" onClick={() => goto(t)} className="flex min-h-[44px] w-full items-center gap-2 rounded-lg bg-white px-3 text-left text-sm text-[#2F3A34] hover:bg-[#FAFAF7]">
                  <span aria-hidden="true">{TODO_ICON[t.kind]}</span>
                  <span className="flex-1">{t.text}</span>
                  <span className="text-[#5F6B64]">›</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div role="tablist" aria-label="休診日の切り替え" className="flex w-fit max-w-full gap-1 overflow-x-auto rounded-xl border border-[#E3DED6] bg-[#F4F2EE] p-1">
        {(
          [
            ["days", "🗓️ 休診日"],
            ["records", "📝 みんなの記録"],
            ["handover", `🔁 引継ぎ${openHandovers ? ` ${openHandovers}` : ""}`],
          ] as const
        ).map(([k, l]) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k as Tab)} className={`min-h-[44px] shrink-0 whitespace-nowrap rounded-lg px-2.5 text-sm sm:px-3 ${tab === k ? "bg-white font-semibold text-[#2F3A34] shadow-sm" : "text-[#5F6B64]"}`}>
            {l}
          </button>
        ))}
      </div>

      {tab === "days" && (
        <section className="space-y-2">
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => setShowPast(false)} className={`${btn} ${!showPast ? "border-[#3F5442] font-semibold" : ""}`}>
              これからの休診日
            </button>
            <button type="button" onClick={() => setShowPast(true)} className={`${btn} ${showPast ? "border-[#3F5442] font-semibold" : ""}`}>
              すんだ休診日（{pastDays.length}）
            </button>
          </div>
          {list.length === 0 && (
            <p className="rounded-xl border border-dashed border-[#DDD6CB] px-4 py-6 text-center text-sm text-[#5F6B64]">
              {showPast ? "すんだ休診日はありません" : "これからの休診日は、まだ入っていません。"}
            </p>
          )}
          {list.map((x) => (
            <DayCard key={`${x.id}-${focus === x.id ? "f" : ""}`} d={x} data={d} onSaved={onSaved} open={focus === x.id} />
          ))}
        </section>
      )}

      {tab === "records" && <Records data={d} onSaved={onSaved} />}
      {tab === "handover" && <Handovers data={d} onSaved={onSaved} />}
      {d.isCoordinator && (
        <p className="text-xs text-[#5F6B64]">
          🧭 休診日を入れる・確定する・担当とメンバー・データ移行は、管理画面の{" "}
          <a href="/admin/kyushin" className="underline">
            「🗓️ 休診日管理」
          </a>
          で行います。
        </p>
      )}

      <VendorDirectory />

      <p className="text-xs text-[#5F6B64]">
        いまの休診日アプリ（点検・修理・清掃・関係先への連絡）は、ポータルへ移し終わるまで{" "}
        <a href="https://kyushin-dandori.vercel.app/" target="_blank" rel="noopener noreferrer" className="underline">
          こちら
        </a>
        で続けて使えます。
      </p>
    </div>
  );
}

function Records({ data, onSaved }: { data: KyData; onSaved: (p: { plan: KyushinPlan; todos: Todo[] }) => void }) {
  const { plan, roster, me } = data;
  const [msg, setMsg] = useState("");
  const [thanks, setThanks] = useState<{ to: string; name: string } | null>(null);
  const days = [...plan.days].filter((x) => Object.keys(x.records).length).reverse();
  const like = async (dayId: string, userId: string) => {
    const r = await kyPost({ action: "like", dayId, userId });
    if (!r.ok) return setMsg(r.error);
    onSaved({ plan: r.plan, todos: r.todos });
  };
  return (
    <section className="space-y-3">
      <p className="text-sm text-[#4F5A54]">出勤した人の目的とふりかえりです。👍 いいね・💐 ありがとう（紙飛行機で届きます）を送れます。記録はスタッフ全員が見られ、本人の「私のポートフォリオ」にも出ます。</p>
      {msg && <p className="text-sm text-[#A9443C]">{msg}</p>}
      {days.length === 0 && <p className="rounded-xl border border-dashed border-[#DDD6CB] px-4 py-6 text-center text-sm text-[#5F6B64]">まだ記録はありません。</p>}
      {days.map((day) => (
        <div key={day.id} className="space-y-2">
          <p className="text-sm font-semibold text-[#2F3A34]">
            {dayLabel(day.date)} {day.reason}
          </p>
          {Object.entries(day.records).map(([uid, r]) => (
            <article key={uid} className="rounded-xl border border-[#E3DED6] bg-white p-3 text-sm">
              <p className="font-semibold text-[#2F3A34]">
                {nameOf(uid, roster)} <span className="font-normal text-[#5F6B64]">{r.from && `${r.from}〜${r.to}`}</span> {scoreOf(r.score)?.icon}
              </p>
              {r.purpose && <p className="text-xs text-[#5F6B64]">目的：{r.purpose}</p>}
              <p className="mt-1 whitespace-pre-wrap text-[#4F5A54]">{r.review}</p>
              {r.handover && <p className="mt-1 whitespace-pre-wrap text-xs text-[#5F6B64]">引継ぎ：{r.handover}</p>}
              {(r.comments ?? []).map((c, i) => (
                <p key={i} className="mt-1 whitespace-pre-wrap rounded bg-[#F7F5F0] px-2 py-1 text-xs text-[#5F6B64]">
                  💬 {nameOf(c.by, roster)}：{c.text}
                </p>
              ))}
              <div className="mt-2 flex flex-wrap items-center gap-2">
                {uid === me ? (
                  <span className="text-xs text-[#5F6B64]">👍 {r.likes.length}{r.likes.length > 0 && `（${r.likes.map((x) => nameOf(x, roster)).join("・")}）`}</span>
                ) : (
                  <>
                    <button type="button" onClick={() => like(day.id, uid)} className={`${btn} ${r.likes.includes(me) ? "border-[#3F5442] bg-[#EEF3EC] font-semibold" : ""}`}>
                      👍 {r.likes.length}
                    </button>
                    {!uid.startsWith("n:") && (
                      <button type="button" onClick={() => setThanks({ to: uid, name: nameOf(uid, roster) })} className={btn}>
                        💐 ありがとう
                      </button>
                    )}
                  </>
                )}
              </div>
            </article>
          ))}
        </div>
      ))}
      {thanks && <Thanks to={thanks.to} name={thanks.name} onClose={() => setThanks(null)} />}
    </section>
  );
}

/** 💐 ありがとう＝紙飛行機で届く（紙飛行機の決まり：1日10通・140字） */
function Thanks({ to, name, onClose }: { to: string; name: string; onClose: () => void }) {
  const [text, setText] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const send = async () => {
    setBusy(true);
    const r = await fetch("/api/paper-planes", { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "same-origin", body: JSON.stringify({ to, text: `🗓️休診日の記録へ：${text}`.slice(0, 140) }) }).catch(() => null);
    const j = (await r?.json().catch(() => null)) as { error?: string } | null;
    setBusy(false);
    if (!r?.ok) return setMsg(j?.error ?? "送れませんでした");
    setMsg("✓ 紙飛行機で届けました");
    setTimeout(onClose, 900);
  };
  return (
    <div role="dialog" aria-modal="true" aria-label="ありがとう" className="fixed inset-0 z-[120] flex items-end justify-center bg-black/30 sm:items-center sm:p-4" onClick={onClose}>
      <div className="w-full max-w-md space-y-2 rounded-t-2xl bg-[#FAF8F4] p-4 sm:rounded-2xl" onClick={(e) => e.stopPropagation()}>
        <h2 className="text-lg font-bold text-[#2F3A34]">💐 {name}さんへ ありがとう</h2>
        <p className="text-xs text-[#5F6B64]">紙飛行機で届きます（見られるのは送った人と受け取った人だけ）。よかったところを具体的に書くと伝わります。</p>
        <textarea className={`${input} min-h-[80px] py-2`} maxLength={120} placeholder="例：写真があってとても分かりやすいです！" value={text} onChange={(e) => setText(e.target.value)} />
        <div className="flex items-center justify-end gap-2">
          {msg && <span className={`mr-auto text-sm ${msg.startsWith("✓") ? "text-[#3F5442]" : "text-[#A9443C]"}`}>{msg}</span>}
          <button type="button" onClick={onClose} className={btn}>
            キャンセル
          </button>
          <button type="button" disabled={busy || !text.trim()} onClick={send} className="min-h-[44px] rounded-lg bg-[#3F5442] px-4 text-sm font-semibold text-white disabled:opacity-50">
            ✈️ 届ける
          </button>
        </div>
      </div>
    </div>
  );
}

function Handovers({ data, onSaved }: { data: KyData; onSaved: (p: { plan: KyushinPlan; todos: Todo[] }) => void }) {
  const { plan, roster } = data;
  const [msg, setMsg] = useState("");
  const [pick, setPick] = useState<Record<string, string>>({});
  const today = jstToday();
  const upcoming = plan.days.filter((x) => x.date >= today);
  const open = plan.handovers.filter((h) => h.status !== "done").sort((a, b) => b.date.localeCompare(a.date));
  const done = plan.handovers.filter((h) => h.status === "done").sort((a, b) => b.date.localeCompare(a.date));
  const set = async (id: string, status: string, toDayId = "") => {
    const r = await kyPost({ action: "handover", id, status, toDayId });
    if (!r.ok) return setMsg(r.error);
    onSaved({ plan: r.plan, todos: r.todos });
  };
  return (
    <section className="space-y-2">
      <p className="text-sm text-[#4F5A54]">出勤の記録の「引継ぎ」と、立ち会いの「終わったあとのメモ」です。✓ 終わった か、📅 休診日に入れる で次につなげます（入れた日のカードに出ます）。</p>
      {msg && <p className="text-sm text-[#A9443C]">{msg}</p>}
      {open.length === 0 && <p className="rounded-xl border border-dashed border-[#DDD6CB] px-4 py-6 text-center text-sm text-[#5F6B64]">まだの引継ぎはありません。</p>}
      {open.map((h) => {
        const into = plan.days.find((x) => x.id === h.dayId);
        return (
          <article key={h.id} className="rounded-xl border border-[#E3DED6] bg-white p-3 text-sm">
            <p className="text-xs text-[#5F6B64]">
              {h.date && dayLabel(h.date)}・{h.fromId ? nameOf(h.fromId, roster) : ""}
              {into && <span className="ml-1 rounded-full bg-[#E8EEF6] px-2 py-0.5 text-[#2F4A6B]">📅 {dayLabel(into.date)}に入れました</span>}
            </p>
            <p className="mt-1 whitespace-pre-wrap text-[#2F3A34]">{h.text}</p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <button type="button" onClick={() => set(h.id, "done")} className={btn}>
                ✓ 終わった
              </button>
              <select className={`${inputInline}`} value={pick[h.id] ?? h.dayId} onChange={(e) => setPick((x) => ({ ...x, [h.id]: e.target.value }))} aria-label="入れる休診日">
                <option value="">休診日を選ぶ</option>
                {upcoming.map((x) => (
                  <option key={x.id} value={x.id}>
                    {dayLabel(x.date)}（{stageOf(x) === "decided" ? "確定ずみ" : "受付中"}）
                  </option>
                ))}
              </select>
              <button type="button" disabled={!pick[h.id]} onClick={() => set(h.id, "scheduled", pick[h.id])} className={btn}>
                📅 休診日に入れる
              </button>
            </div>
          </article>
        );
      })}
      {done.length > 0 && (
        <details>
          <summary className="min-h-[40px] cursor-pointer text-sm text-[#5F6B64]">▼ 終わったもの（{done.length}）</summary>
          <ul className="space-y-1">
            {done.map((h) => (
              <li key={h.id} className="flex items-start gap-2 rounded-lg bg-[#F7F5F1] px-3 py-2 text-xs text-[#5F6B64]">
                <span className="flex-1 whitespace-pre-wrap">
                  {h.date && `${dayLabel(h.date)} `}
                  {h.text}
                </span>
                <button type="button" onClick={() => set(h.id, "open")} className="underline">
                  もどす
                </button>
              </li>
            ))}
          </ul>
        </details>
      )}
      <p className="text-xs text-[#5F6B64]">
        点検・修理・清掃の引継ぎは、いまの休診日アプリにあります（第2段で移します）。
      </p>
    </section>
  );
}
