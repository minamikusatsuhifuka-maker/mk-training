"use client";

// 第160便: 📝 日々の取り組み（第1段：今日の記録）
// タブ：✏️ 今日の記録／👀 みんなの記録／🔁 引継ぎ／📚 わたしの記録
// - 一言でよい（①〜⑤のどれか1つで保存できる）。よく使う「やったこと」はボタンで足せる
// - 休診日に出勤した日は 目的・取り組み・実施結果・振り返り・◎○△ が必須（休診日の記録にもそのまま入る）
// - 数や文の長さは出さない・比べない（評価には使わない）
import { useEffect, useState } from "react";
import Link from "next/link";
import { FeatureUnavailable } from "@/components/FeatureGate";
import { QUICK_DID, VISIBILITIES, type DailyEntry, type Visibility } from "@/lib/daily";
import { btn, btnMain, chip, input, inputInline } from "@/components/kyushin/kyushin-client";

type Me = { me: string; isTanto: boolean; date: string; entry: DailyEntry | null; entries: DailyEntry[]; kyushin: { dayId: string; reason: string; purpose: string; part: string } | null; yesterdayTomorrow: string };
type Feed = { ownerId: string; name: string; date: string; did: string; learned: string; share: string; shareImportant: boolean; visibility: Visibility; kyushin: boolean; purpose: string; result: string; review: string; score: number; likes: number; liked: boolean; mine: boolean };
type Hand = { ownerId: string; name: string; date: string; text: string; done: boolean };
type Tab = "today" | "team" | "handover" | "mine";
const SCORE = ["", "△ もう少し", "○ できた", "◎ よくできた"];
const md = (d: string) => `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}`;
const area = "w-full rounded-lg border border-[#DDD6CB] bg-white px-3 py-2 text-sm leading-relaxed";

async function post(body: Record<string, unknown>) {
  const r = await fetch("/api/daily", { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "same-origin", body: JSON.stringify(body) }).catch(() => null);
  const j = (await r?.json().catch(() => null)) as Record<string, unknown> | null;
  return r?.ok ? { ok: true as const, j: j ?? {} } : { ok: false as const, error: String(j?.error ?? "保存できませんでした。通信を確かめて、もう一度押してください") };
}

const blank = (date: string): DailyEntry => ({ date, did: "", learned: "", share: "", tomorrow: "", handover: "", visibility: "all", shareImportant: false, handoverDone: false, taskId: "", kyushinDayId: "", purpose: "", result: "", review: "", score: 0, from: "", to: "", likes: [], at: "", updatedAt: "" });

export function DailyBoard() {
  const [d, setD] = useState<Me | null>(null);
  const [hidden, setHidden] = useState(false);
  const [err, setErr] = useState("");
  const [tab, setTab] = useState<Tab>("today");

  useEffect(() => {
    let alive = true;
    fetch("/api/daily", { cache: "no-store", credentials: "same-origin" })
      .then(async (r) => ({ ok: r.ok, j: (await r.json().catch(() => null)) as (Me & { error?: string }) | null }))
      .then(({ ok, j }) => {
        if (!alive) return;
        if (j?.error === "Not Found") setHidden(true);
        else if (!ok || !j?.date) setErr(j?.error ?? "読み込めませんでした");
        else setD(j);
      })
      .catch(() => alive && setErr("読み込めませんでした。通信を確かめてください"));
    return () => {
      alive = false;
    };
  }, []);

  if (hidden) return <FeatureUnavailable />;
  if (!d) return <div className="p-6 text-sm text-[#5F6B64]">{err || "読み込み中…"}</div>;

  return (
    <div className="mx-auto max-w-4xl space-y-4 p-4 md:p-6" data-daily>
      <div>
        <h1 className="text-xl font-bold text-[#2F3A34]">📝 日々の取り組み</h1>
        <p className="mt-0.5 text-sm text-[#4F5A54]">今日の取り組みと学びを、ひとことから残して分かち合う場所です。書いた数や長さで評価することはありません。</p>
      </div>
      <div role="tablist" aria-label="日々の取り組みの切り替え" className="flex w-fit max-w-full gap-1 overflow-x-auto rounded-xl border border-[#E3DED6] bg-[#F4F2EE] p-1">
        {(
          [
            ["today", "✏️ 今日の記録"],
            ["team", "👀 みんなの記録"],
            ["handover", "🔁 引継ぎ"],
            ["mine", "📚 わたしの記録"],
          ] as const
        ).map(([k, l]) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={`min-h-[44px] shrink-0 whitespace-nowrap rounded-lg px-2.5 text-sm sm:px-3 ${tab === k ? "bg-white font-semibold text-[#2F3A34] shadow-sm" : "text-[#5F6B64]"}`}>
            {l}
          </button>
        ))}
      </div>
      {tab === "today" && <TodayForm key={d.date} data={d} onSaved={(entries, entry) => setD({ ...d, entries, entry })} />}
      {tab === "team" && <TeamFeed />}
      {tab === "handover" && <HandoverList me={d.me} />}
      {tab === "mine" && <MyEntries entries={d.entries} />}
    </div>
  );
}

function TodayForm({ data, onSaved }: { data: Me; onSaved: (entries: DailyEntry[], entry: DailyEntry) => void }) {
  const ky = data.kyushin;
  const [e, setE] = useState<DailyEntry>(() => data.entry ?? { ...blank(data.date), purpose: ky?.purpose ?? "", kyushinDayId: ky?.dayId ?? "" });
  const [more, setMore] = useState(() => !!(data.entry && (data.entry.learned || data.entry.share || data.entry.tomorrow || data.entry.handover)) || !!ky);
  const [toTask, setToTask] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const set = (p: Partial<DailyEntry>) => setE((x) => ({ ...x, ...p }));
  const addDid = (w: string) => set({ did: e.did.trim() ? `${e.did.trim()}、${w}` : w });

  const save = async () => {
    setBusy(true);
    setMsg("");
    const r = await post({ action: "save", entry: e, toTask });
    setBusy(false);
    if (!r.ok) return setMsg(`⚠️ ${r.error}`);
    const saved = r.j.entry as DailyEntry;
    setE(saved);
    onSaved(r.j.entries as DailyEntry[], saved);
    const where = [saved.learned.trim() && "学び→私のポートフォリオ", saved.handover.trim() && "引継ぎ", saved.share.trim() && saved.visibility === "all" && "みんなの記録", r.j.kyushinSaved && "休診日の記録", r.j.taskId && toTask && "タスク"].filter(Boolean);
    setMsg(`✅ 保存しました${where.length ? `（${where.join("・")}にも届きました）` : ""}`);
    setToTask(false);
  };

  return (
    <section className="space-y-3 rounded-xl border border-[#E3DED6] bg-white p-3 sm:p-4" data-daily-form>
      <p className="text-sm text-[#5F6B64]">
        {md(data.date)} の記録 {data.entry ? "（保存済み・直せます）" : ""}
      </p>
      {data.yesterdayTomorrow && !data.entry && (
        <p className="rounded-lg bg-[#F4F7F2] px-3 py-2 text-sm text-[#2F3A34]">
          🌅 前回の「明日やること」：{data.yesterdayTomorrow}
          <button type="button" className="ml-2 underline" onClick={() => addDid(data.yesterdayTomorrow.split("\n")[0])}>
            やったことに入れる
          </button>
        </p>
      )}
      {ky && (
        <div className="space-y-2 rounded-lg border border-[#CCD8CA] bg-[#F4F7F2] p-3" data-daily-kyushin>
          <p className="text-sm font-semibold text-[#2F3A34]">🗓️ 今日は休診日の出勤日です（{ky.reason || "休診日"}）。目的・取り組み・実施結果・振り返り・評価は必ず書いてください。休診日の記録にもそのまま入ります。</p>
          <label className="block text-sm">
            目的 <span className="text-[#A0522D]">必須</span>
            <input className={input} value={e.purpose} onChange={(x) => set({ purpose: x.target.value })} placeholder="例：在庫の棚を使いやすく整える" />
          </label>
          <div className="flex flex-wrap items-center gap-2 text-sm">
            時間
            <input type="time" className={inputInline} value={e.from} onChange={(x) => set({ from: x.target.value })} aria-label="はじめ" />〜
            <input type="time" className={inputInline} value={e.to} onChange={(x) => set({ to: x.target.value })} aria-label="おわり" />
          </div>
        </div>
      )}

      <label className="block text-sm font-semibold text-[#2F3A34]">
        ① 今日やったこと{ky ? "（取り組み）" : ""} {ky ? <span className="font-normal text-[#A0522D]">必須</span> : <span className="font-normal text-[#5F6B64]">ひとことでOK</span>}
        <textarea className={`${area} mt-1`} rows={2} value={e.did} onChange={(x) => set({ did: x.target.value })} placeholder="例：新人さんに会計を教えた" />
      </label>
      <div className="flex flex-wrap gap-1.5" aria-label="よく使うことば">
        {QUICK_DID.map((w) => (
          <button key={w} type="button" className="min-h-[44px] rounded-full border border-[#DDD6CB] bg-[#FAFAF7] px-3 text-xs text-[#38443E]" onClick={() => addDid(w)}>
            ＋{w}
          </button>
        ))}
      </div>

      {ky && (
        <>
          <label className="block text-sm font-semibold text-[#2F3A34]">
            実施結果 <span className="font-normal text-[#A0522D]">必須</span>
            <textarea className={`${area} mt-1`} rows={2} value={e.result} onChange={(x) => set({ result: x.target.value })} placeholder="例：棚3段を整理、ラベルを20枚貼った" />
          </label>
          <label className="block text-sm font-semibold text-[#2F3A34]">
            振り返り <span className="font-normal text-[#A0522D]">必須</span>
            <textarea className={`${area} mt-1`} rows={2} value={e.review} onChange={(x) => set({ review: x.target.value })} placeholder="よかったこと・次はこうしたい" />
          </label>
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="評価">
            {[3, 2, 1].map((n) => (
              <button key={n} type="button" role="radio" aria-checked={e.score === n} className={chip(e.score === n)} onClick={() => set({ score: n })}>
                {SCORE[n]}
              </button>
            ))}
          </div>
        </>
      )}

      {!more ? (
        <button type="button" className={btn} onClick={() => setMore(true)}>
          ＋ 学び・共有・明日・引継ぎも書く
        </button>
      ) : (
        <div className="space-y-3">
          <label className="block text-sm font-semibold text-[#2F3A34]">
            ② 学んだこと・気づいたこと <span className="font-normal text-[#5F6B64]">→ 私のポートフォリオに残ります</span>
            <textarea className={`${area} mt-1`} rows={2} value={e.learned} onChange={(x) => set({ learned: x.target.value })} />
          </label>
          <label className="block text-sm font-semibold text-[#2F3A34]">
            ③ みんなに共有したいこと
            <textarea className={`${area} mt-1`} rows={2} value={e.share} onChange={(x) => set({ share: x.target.value })} />
          </label>
          {e.share.trim() && (
            <label className="flex min-h-[44px] items-center gap-2 text-sm">
              <input type="checkbox" className="h-5 w-5" checked={e.shareImportant} onChange={(x) => set({ shareImportant: x.target.checked })} />
              ❗ 重要（全員に知ってほしい）
            </label>
          )}
          <label className="block text-sm font-semibold text-[#2F3A34]">
            ④ 明日やること <span className="font-normal text-[#5F6B64]">→ 次の記録のときに出ます</span>
            <textarea className={`${area} mt-1`} rows={2} value={e.tomorrow} onChange={(x) => set({ tomorrow: x.target.value })} />
          </label>
          {e.tomorrow.trim() && !e.taskId && (
            <label className="flex min-h-[44px] items-center gap-2 text-sm">
              <input type="checkbox" className="h-5 w-5" checked={toTask} onChange={(x) => setToTask(x.target.checked)} />
              ✅ タスクにも入れる（わたしの担当）
            </label>
          )}
          {e.taskId && <p className="text-xs text-[#5F6B64]">✅ タスクに入れました（<Link href="/tasks" className="underline">タスクを開く</Link>）</p>}
          <label className="block text-sm font-semibold text-[#2F3A34]">
            ⑤ 引継ぎ <span className="font-normal text-[#5F6B64]">→ 引継ぎの一覧に出ます</span>
            <textarea className={`${area} mt-1`} rows={2} value={e.handover} onChange={(x) => set({ handover: x.target.value })} />
          </label>
        </div>
      )}

      <fieldset className="space-y-1">
        <legend className="text-sm font-semibold text-[#2F3A34]">見せる範囲</legend>
        <div className="flex flex-wrap gap-2">
          {VISIBILITIES.map((v) => (
            <button key={v.id} type="button" className={chip(e.visibility === v.id)} onClick={() => set({ visibility: v.id })} title={v.hint}>
              {v.label}
            </button>
          ))}
        </div>
        {e.visibility === "self" && e.handover.trim() && <p className="text-xs text-[#A0522D]">「自分だけ」のときは、引継ぎもほかの人には見えません。</p>}
      </fieldset>

      <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[#EFEBE4] pt-3">
        <span className="mr-auto flex flex-wrap gap-3 text-xs text-[#5F6B64]">
          <Link href="/ideas" className="underline">
            💡 改善したいことは「みんなの声」へ
          </Link>
          <Link href="/thanks" className="underline">
            💐 ありがとうは紙飛行機で
          </Link>
        </span>
        <button type="button" className={btnMain} disabled={busy} onClick={save}>
          {busy ? "保存中…" : "保存する"}
        </button>
      </div>
      {msg && <p className={`text-sm ${msg.startsWith("⚠️") ? "text-[#A0522D]" : "text-[#2F5A3A]"}`}>{msg}</p>}
    </section>
  );
}

function TeamFeed() {
  const [feed, setFeed] = useState<Feed[] | null>(null);
  const [q, setQ] = useState("");
  const [onlyImp, setOnlyImp] = useState(false);
  useEffect(() => {
    let alive = true;
    fetch("/api/daily?view=team", { cache: "no-store", credentials: "same-origin" })
      .then((r) => (r.ok ? r.json() : { feed: [] }))
      .then((j) => alive && setFeed(j.feed ?? []))
      .catch(() => alive && setFeed([]));
    return () => {
      alive = false;
    };
  }, []);
  if (!feed) return <p className="text-sm text-[#5F6B64]">読み込み中…</p>;
  const ql = q.trim().toLowerCase();
  const list = feed.filter((f) => (!onlyImp || f.shareImportant) && (!ql || [f.name, f.did, f.learned, f.share, f.result, f.review].join(" ").toLowerCase().includes(ql)));
  const like = async (f: Feed) => {
    const r = await post({ action: "like", ownerId: f.ownerId, date: f.date });
    if (r.ok) setFeed((x) => (x ?? []).map((y) => (y === f ? { ...y, liked: !y.liked, likes: y.likes + (y.liked ? -1 : 1) } : y)));
  };
  return (
    <section className="space-y-2" data-daily-team>
      <div className="flex flex-wrap gap-2">
        <input className={`${inputInline} min-w-0 flex-1`} value={q} onChange={(x) => setQ(x.target.value)} placeholder="🔍 ことば・名前でさがす" aria-label="さがす" />
        <button type="button" className={chip(onlyImp)} onClick={() => setOnlyImp(!onlyImp)}>
          ❗ 重要だけ
        </button>
      </div>
      <p className="text-xs text-[#5F6B64]">この2週間の、みんなが見せてくれた記録です。</p>
      {list.length === 0 && <p className="rounded-xl border border-dashed border-[#DDD6CB] px-4 py-6 text-center text-sm text-[#5F6B64]">まだ記録がありません</p>}
      {list.map((f) => (
        <article key={`${f.ownerId}-${f.date}`} className="rounded-xl border border-[#E3DED6] bg-white p-3 text-sm">
          <p className="text-xs text-[#5F6B64]">
            {md(f.date)} {f.name}
            {f.kyushin && " 🗓️休診日"}
            {f.visibility === "tanto" && " 🔒担当だけ"}
            {f.shareImportant && <span className="ml-1 font-semibold text-[#A0522D]">❗重要</span>}
          </p>
          {f.kyushin && f.purpose && <p className="font-medium text-[#2F3A34]">目的：{f.purpose}</p>}
          {f.did && <p className="whitespace-pre-wrap text-[#2F3A34]">📌 {f.did}</p>}
          {f.result && <p className="whitespace-pre-wrap text-[#38443E]">結果：{f.result}</p>}
          {f.review && <p className="whitespace-pre-wrap text-[#38443E]">振り返り：{f.review} {SCORE[f.score] ?? ""}</p>}
          {f.learned && <p className="whitespace-pre-wrap text-[#38443E]">💡 {f.learned}</p>}
          {f.share && <p className="mt-1 whitespace-pre-wrap rounded-lg bg-[#F4F7F2] px-2 py-1 text-[#2F3A34]">📣 {f.share}</p>}
          {!f.mine && (
            <div className="mt-2 flex flex-wrap gap-2">
              <button type="button" className={chip(f.liked)} onClick={() => like(f)} aria-pressed={f.liked}>
                👍 いいね{f.likes > 0 ? ` ${f.likes}` : ""}
              </button>
              <Link href="/thanks" className={`${btn} inline-flex items-center`}>
                💐 ありがとうを送る
              </Link>
            </div>
          )}
        </article>
      ))}
    </section>
  );
}

function HandoverList({ me }: { me: string }) {
  const [items, setItems] = useState<Hand[] | null>(null);
  const [showDone, setShowDone] = useState(false);
  useEffect(() => {
    let alive = true;
    fetch("/api/daily?handovers=1", { cache: "no-store", credentials: "same-origin" })
      .then((r) => (r.ok ? r.json() : { items: [] }))
      .then((j) => alive && setItems(j.items ?? []))
      .catch(() => alive && setItems([]));
    return () => {
      alive = false;
    };
  }, []);
  if (!items) return <p className="text-sm text-[#5F6B64]">読み込み中…</p>;
  const list = items.filter((h) => showDone || !h.done);
  const toggle = async (h: Hand) => {
    const r = await post({ action: "handover", ownerId: h.ownerId, date: h.date, done: !h.done });
    if (r.ok) setItems((x) => (x ?? []).map((y) => (y === h ? { ...y, done: !y.done } : y)));
  };
  return (
    <section className="space-y-2" data-daily-handover>
      <div className="flex flex-wrap items-center gap-2">
        <p className="flex-1 text-xs text-[#5F6B64]">今日の記録の「⑤ 引継ぎ」です。休診日の引継ぎは「🗓️ 休診日」の引継ぎタブにあります。</p>
        <button type="button" className={chip(showDone)} onClick={() => setShowDone(!showDone)}>
          すんだものも見る
        </button>
      </div>
      {list.length === 0 && <p className="rounded-xl border border-dashed border-[#DDD6CB] px-4 py-6 text-center text-sm text-[#5F6B64]">引継ぎはありません</p>}
      {list.map((h) => (
        <div key={`${h.ownerId}-${h.date}`} className={`flex items-start gap-3 rounded-xl border border-[#E3DED6] bg-white p-3 text-sm ${h.done ? "opacity-60" : ""}`}>
          <div className="min-w-0 flex-1">
            <p className="text-xs text-[#5F6B64]">
              {md(h.date)} {h.name}
              {h.ownerId === me && "（わたし）"}
            </p>
            <p className="whitespace-pre-wrap text-[#2F3A34]">{h.text}</p>
          </div>
          <button type="button" className={chip(h.done)} onClick={() => toggle(h)}>
            {h.done ? "✓ すんだ" : "すんだ"}
          </button>
        </div>
      ))}
    </section>
  );
}

function MyEntries({ entries }: { entries: DailyEntry[] }) {
  if (entries.length === 0) return <p className="rounded-xl border border-dashed border-[#DDD6CB] px-4 py-6 text-center text-sm text-[#5F6B64]">まだ記録がありません。「✏️ 今日の記録」からひとこと書いてみましょう。</p>;
  return (
    <section className="space-y-2" data-daily-mine>
      <p className="text-xs text-[#5F6B64]">自分の記録は自分でふりかえるためのものです（週・月のまとめとAI院長のふりかえりは、次の段で入ります）。</p>
      {entries.map((e) => (
        <article key={e.date} className="rounded-xl border border-[#E3DED6] bg-white p-3 text-sm">
          <p className="text-xs text-[#5F6B64]">
            {md(e.date)} {VISIBILITIES.find((v) => v.id === e.visibility)?.label}
            {e.kyushinDayId && " 🗓️休診日"}
          </p>
          {e.purpose && <p className="font-medium">目的：{e.purpose}</p>}
          {e.did && <p className="whitespace-pre-wrap">📌 {e.did}</p>}
          {e.result && <p className="whitespace-pre-wrap">結果：{e.result}</p>}
          {e.review && <p className="whitespace-pre-wrap">振り返り：{e.review} {SCORE[e.score] ?? ""}</p>}
          {e.learned && <p className="whitespace-pre-wrap">💡 {e.learned}</p>}
          {e.share && <p className="whitespace-pre-wrap">📣 {e.share}</p>}
          {e.tomorrow && <p className="whitespace-pre-wrap">➡️ {e.tomorrow}</p>}
          {e.handover && <p className="whitespace-pre-wrap">🔁 {e.handover}{e.handoverDone ? "（すんだ）" : ""}</p>}
        </article>
      ))}
    </section>
  );
}
