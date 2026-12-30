"use client";

// 第167便: 🎭 役割（スタッフの画面）— 公開された企画の担当表・わたしの役割とやること・希望を出す
// したく中の企画は出ない。受付中の企画は、ほかの人の希望の中身は出ない（さぐりあいを防ぐ）
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { FeatureUnavailable } from "@/components/FeatureGate";
import { STATUS_LABEL, assignmentOf, lotteryRoles, myRoles, stageOf, wishTargets, type YEvent } from "@/lib/yakuwari";
import { btn, btnMain, chip } from "@/components/kyushin/kyushin-client";
import { STAGE_STYLE, dt, md, nameOf, yLoad, yPost, type YData } from "./yakuwari-client";

export function YakuwariBoard() {
  const [d, setD] = useState<YData | null>(null);
  const [hidden, setHidden] = useState(false);
  const [err, setErr] = useState("");
  const [tab, setTab] = useState<"now" | "past">("now");
  useEffect(() => {
    let alive = true;
    yLoad().then((r) => {
      if (!alive) return;
      if (r.ok) setD(r.d);
      else if (r.hidden) setHidden(true);
      else setErr(r.error);
    });
    return () => {
      alive = false;
    };
  }, []);
  const lists = useMemo(() => {
    if (!d) return { now: [] as YEvent[], past: [] as YEvent[] };
    const now: YEvent[] = [];
    const past: YEvent[] = [];
    for (const e of d.plan.events) {
      const st = stageOf(e);
      if (st === "cancelled") continue;
      (st === "done" ? past : now).push(e);
    }
    now.sort((a, b) => (a.heldOn || "9999").localeCompare(b.heldOn || "9999"));
    past.sort((a, b) => b.heldOn.localeCompare(a.heldOn));
    return { now, past };
  }, [d]);

  if (hidden) return <FeatureUnavailable />;
  if (!d) return <div className="p-6 text-sm text-[#5F6B64]">{err || "読み込み中…"}</div>;
  const run = async (body: Record<string, unknown>) => {
    const r = await yPost(body);
    if (!r.ok) {
      alert(r.error);
      return false;
    }
    if (r.plan) setD({ ...d, plan: r.plan });
    return true;
  };

  return (
    <div className="mx-auto max-w-4xl space-y-4 p-4 md:p-6" data-yakuwari>
      <div className="flex flex-wrap items-start gap-2">
        <div className="flex-1">
          <h1 className="text-xl font-bold text-[#2F3A34]">🎭 役割</h1>
          <p className="mt-0.5 text-sm text-[#4F5A54]">研修・院内イベントの役割と担当表です。自分の役割のやることに✓を付けて、次の担当者へつなぎましょう。</p>
        </div>
        {d.canManage && (
          <Link href="/admin/yakuwari" className={`${btn} inline-flex items-center`}>
            ⚙ 役割管理
          </Link>
        )}
      </div>
      <section className="rounded-xl border border-[#CCD8CA] bg-[#F4F7F2] p-3">
        <p className="text-sm font-semibold text-[#2F3A34]">✅ わたしのやること</p>
        {d.todos.length === 0 ? (
          <p className="mt-1 text-sm text-[#5F6B64]">いまは、ありません。</p>
        ) : (
          <ul className="mt-1 space-y-1">
            {d.todos.map((t, i) => (
              <li key={i}>
                <a href={t.href} className="text-sm text-[#2F5A3A] underline">
                  {t.text}
                </a>
              </li>
            ))}
          </ul>
        )}
      </section>
      <div role="tablist" className="flex w-fit gap-1 rounded-xl border border-[#E3DED6] bg-[#F4F2EE] p-1">
        {(
          [
            ["now", `これから（${lists.now.length}）`],
            ["past", `開催ずみ（${lists.past.length}）`],
          ] as const
        ).map(([k, l]) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={`min-h-[44px] rounded-lg px-3 text-sm ${tab === k ? "bg-white font-semibold shadow-sm" : "text-[#5F6B64]"}`}>
            {l}
          </button>
        ))}
      </div>
      {(tab === "now" ? lists.now : lists.past).length === 0 && <p className="rounded-xl border border-dashed border-[#DDD6CB] px-4 py-6 text-center text-sm text-[#5F6B64]">企画はありません</p>}
      {(tab === "now" ? lists.now : lists.past).map((e, i) => (
        <EventCard key={e.id} e={e} d={d} run={run} defaultOpen={tab === "now" && i === 0} />
      ))}
    </div>
  );
}

function EventCard({ e, d, run, defaultOpen }: { e: YEvent; d: YData; run: (b: Record<string, unknown>) => Promise<boolean>; defaultOpen: boolean }) {
  const st = stageOf(e);
  const mine = myRoles(e, d.me);
  const a = assignmentOf(e);
  const canWish = wishTargets(e, d.roster).includes(d.me) && st === "open";
  return (
    <details id={`ev-${e.id}`} open={defaultOpen || (canWish && !e.wishes[d.me])} className="rounded-xl border border-[#E3DED6] bg-white">
      <summary className="block min-h-[52px] cursor-pointer px-3 py-2">
        <p className="text-sm text-[#2F3A34]">
          <b className="mr-2">{md(e.heldOn)}</b>
          {e.title}
        </p>
        <div className="mt-1 flex flex-wrap gap-1.5">
          <span className={`rounded-full border px-2 py-0.5 text-xs ${STAGE_STYLE[st]}`}>{STATUS_LABEL[st]}</span>
          {mine.length > 0 && <span className="rounded-full bg-[#3F5442] px-2 py-0.5 text-xs text-white">わたし：{mine.map((r) => r.name).join("・")}</span>}
          {canWish && !e.wishes[d.me] && <span className="rounded-full bg-[#FFF5DD] px-2 py-0.5 text-xs font-semibold text-[#8A5A00]">希望まだ</span>}
        </div>
      </summary>
      <div className="space-y-3 border-t border-[#EFEBE4] p-3">
        {e.note && (
          <details>
            <summary className="cursor-pointer text-sm text-[#2F5A3A]">連絡事項を読む</summary>
            <p className="mt-1 whitespace-pre-wrap text-sm text-[#38443E]">{e.note}</p>
          </details>
        )}
        {st === "scheduled" && <p className="text-sm text-[#2C5A85]">希望の受付は {dt(e.opensAt)} からです。</p>}
        {canWish && <WishForm e={e} d={d} run={run} />}
        <div>
          <p className="text-sm font-semibold text-[#2F3A34]">担当表</p>
          <ul className="mt-1 divide-y divide-[#F1EEE8] rounded-lg border border-[#EFEBE4]">
            {e.roles.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center gap-2 px-3 py-2 text-sm">
                <span className="min-w-[8em] font-medium text-[#2F3A34]">{r.name}</span>
                <span className="flex-1 text-[#38443E]">
                  {(a[r.id] ?? []).length ? (a[r.id] ?? []).map((x) => `${nameOf(d.roster, x.uid)}${x.how !== "指名" ? `（${x.how}）` : ""}`).join("・") : r.mode === "lottery" ? (st === "open" || st === "scheduled" ? "希望をもとに抽選" : "未定") : "未定"}
                </span>
              </li>
            ))}
          </ul>
        </div>
        {e.photos.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {e.photos.map((p) =>
              p.url ? (
                <a key={p.id} href={p.url} target="_blank" rel="noreferrer" className="block w-28">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={p.url} alt={p.caption || p.name} className="h-20 w-28 rounded-lg border border-[#EFEBE4] object-cover" />
                  {p.caption && <span className="mt-0.5 block truncate text-[11px] text-[#5F6B64]">{p.caption}</span>}
                </a>
              ) : null
            )}
          </div>
        )}
        {mine.map((r) => (
          <MyRole key={r.id} e={e} roleId={r.id} run={run} />
        ))}
      </div>
    </details>
  );
}

function WishForm({ e, d, run }: { e: YEvent; d: YData; run: (b: Record<string, unknown>) => Promise<boolean> }) {
  const cur = e.wishes[d.me];
  const [mode, setMode] = useState<"listed" | "any" | "none">(cur?.mode ?? "listed");
  const [order, setOrder] = useState<string[]>(cur?.roleIds ?? []);
  const roles = lotteryRoles(e);
  const toggle = (id: string) => setOrder((o) => (o.includes(id) ? o.filter((x) => x !== id) : o.length >= 3 ? o : [...o, id]));
  return (
    <section className="space-y-2 rounded-lg border border-[#F2D58F] bg-[#FFFBEF] p-3">
      <p className="text-sm font-semibold text-[#2F3A34]">✋ 希望を出す {e.deadline && <span className="font-normal text-[#8A5A00]">（しめきり {dt(e.deadline)}）</span>}</p>
      {cur && <p className="text-xs text-[#5F6B64]">出しています（{cur.mode === "any" ? "おまかせ" : cur.mode === "none" ? "今回は希望しない" : "役割をえらんだ"}）。しめきりまで何度でも出しなおせます。</p>}
      <div className="flex flex-wrap gap-2">
        {(
          [
            ["listed", "役割をえらぶ"],
            ["any", "おまかせ"],
            ["none", "今回は希望しない"],
          ] as const
        ).map(([k, l]) => (
          <button key={k} type="button" className={chip(mode === k)} onClick={() => setMode(k)}>
            {l}
          </button>
        ))}
      </div>
      {mode === "listed" && (
        <div className="flex flex-wrap gap-2">
          {roles.map((r) => {
            const i = order.indexOf(r.id);
            return (
              <button key={r.id} type="button" className={chip(i >= 0)} onClick={() => toggle(r.id)}>
                {i >= 0 ? `第${i + 1}希望 ` : ""}
                {r.name}
              </button>
            );
          })}
        </div>
      )}
      <div className="flex flex-wrap justify-end gap-2">
        {cur && (
          <button type="button" className={btn} onClick={() => run({ action: "unwish", eventId: e.id })}>
            取り下げる
          </button>
        )}
        <button type="button" className={btnMain} onClick={() => run({ action: "wish", eventId: e.id, mode, roleIds: order })}>
          {cur ? "出しなおす" : "希望を出す"}
        </button>
      </div>
    </section>
  );
}

function MyRole({ e, roleId, run }: { e: YEvent; roleId: string; run: (b: Record<string, unknown>) => Promise<boolean> }) {
  const r = e.roles.find((x) => x.id === roleId)!;
  const todos = e.todos[roleId] ?? [];
  const [memo, setMemo] = useState(e.roleMemo[roleId] ?? "");
  const done = todos.filter((t) => t.done).length;
  return (
    <section className="space-y-2 rounded-lg border border-[#CCD8CA] bg-[#F7FAF6] p-3">
      <p className="text-sm font-semibold text-[#2F3A34]">
        🙋 わたしの役割：{r.name} {todos.length > 0 && <span className="font-normal text-[#5F6B64]">（{done}/{todos.length}）</span>}
      </p>
      {todos.length > 0 && (
        <ul className="space-y-1">
          {todos.map((t) => (
            <li key={t.id}>
              <label className="flex min-h-[44px] items-center gap-2 text-sm">
                <input type="checkbox" className="h-5 w-5" checked={t.done} onChange={(x) => run({ action: "todo", eventId: e.id, roleId, todoId: t.id, done: x.target.checked })} />
                <span className={t.done ? "text-[#8A938D] line-through" : "text-[#2F3A34]"}>{t.text}</span>
                {t.done && t.by && <span className="text-xs text-[#8A938D]">（{t.by}）</span>}
              </label>
            </li>
          ))}
        </ul>
      )}
      <label className="block text-sm">
        メモ（よかったこと・困ったこと・次の担当者への申し送り）
        <textarea className="mt-1 w-full rounded-lg border border-[#DDD6CB] bg-white px-3 py-2 text-sm" rows={2} value={memo} onChange={(x) => setMemo(x.target.value)} />
      </label>
      <div className="flex justify-end">
        <button type="button" className={btn} onClick={() => run({ action: "memo", eventId: e.id, roleId, text: memo })}>
          メモを保存
        </button>
      </div>
    </section>
  );
}
