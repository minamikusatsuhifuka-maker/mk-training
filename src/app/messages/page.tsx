"use client";
import { flyPaperPlane } from "@/components/PaperPlane";

// 第40便: 📨 連絡 — 全体・職種・グループ・1対1・進捗の共有
// PC：左に会話の一覧、右に中身。スマホ：一覧 → 会話の順に切り替わる
// 新しい連絡は、開いている会話は10秒ごと、一覧は30秒ごとに読み直す
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { dmKey, type PortalMessage, type ThreadSummary } from "@/lib/messages";

type Member = { userId: string; name: string; role: string };
type Summary = { threads: ThreadSummary[]; members: Member[]; me: string; isAdmin: boolean; tableMissing?: boolean };

const ICON: Record<ThreadSummary["kind"], string> = { all: "📢", role: "👥", group: "🧩", dm: "💬" };
const KIND_HEAD: Record<ThreadSummary["kind"], string> = { all: "全体", role: "職種", group: "グループ", dm: "1対1" };

function when(iso: string): string {
  const d = new Date(iso);
  const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Tokyo" });
  const day = d.toLocaleDateString("sv-SE", { timeZone: "Asia/Tokyo" });
  const hm = d.toLocaleTimeString("ja-JP", { timeZone: "Asia/Tokyo", hour: "2-digit", minute: "2-digit" });
  return day === today ? hm : `${Number(day.slice(5, 7))}/${Number(day.slice(8, 10))} ${hm}`;
}

export default function MessagesPage() {
  return (
    <Suspense fallback={<div className="p-4 text-sm text-gray-500">読み込み中…</div>}>
      <MessagesInner />
    </Suspense>
  );
}

function MessagesInner() {
  const router = useRouter();
  const params = useSearchParams();
  const current = params.get("t") ?? "";
  const [sum, setSum] = useState<Summary | null>(null);
  const [err, setErr] = useState("");

  const loadSummary = useCallback(async () => {
    const r = await fetch("/api/messages", { cache: "no-store", credentials: "same-origin" });
    const j = (await r.json().catch(() => null)) as (Summary & { error?: string }) | null;
    if (!r.ok || !j) {
      setErr(j?.error || "読み込めませんでした");
      return;
    }
    setSum(j);
  }, []);

  useEffect(() => {
    const first = setTimeout(() => void loadSummary(), 0);
    const t = setInterval(() => document.visibilityState === "visible" && void loadSummary(), 30000);
    return () => {
      clearTimeout(first);
      clearInterval(t);
    };
  }, [loadSummary]);

  const open = (key: string) => router.push(`/messages?t=${encodeURIComponent(key)}`);

  if (!sum) return <div className="p-4 text-sm text-gray-500">{err || "読み込み中…"}</div>;
  if (sum.tableMissing) {
    return (
      <div className="p-4">
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          連絡は、院長が準備（データベースの表をつくる）をすると使えるようになります。
        </div>
      </div>
    );
  }

  const thread = sum.threads.find((t) => t.key === current);
  const dmTarget = current.startsWith("dm:") && !thread ? current : "";

  return (
    <div className="mx-auto flex h-[calc(100vh-4rem)] max-w-6xl gap-3 p-3" data-messages>
      {/* 会話の一覧（スマホでは会話を開くと隠れる） */}
      <aside className={`${current ? "hidden md:flex" : "flex"} w-full flex-col gap-2 md:w-80 md:shrink-0`}>
        <h1 className="px-1 text-xl font-bold text-gray-900">📨 連絡</h1>
        <ThreadList sum={sum} current={current} onOpen={open} />
        <NewDm sum={sum} onOpen={(id) => open(dmKey(sum.me, id))} />
        {sum.isAdmin && <GroupEditor members={sum.members} onSaved={loadSummary} />}
      </aside>

      {/* 会話 */}
      <main className={`${current ? "flex" : "hidden md:flex"} min-w-0 flex-1 flex-col rounded-xl border border-gray-200 bg-white`}>
        {thread || dmTarget ? (
          <Conversation
            key={current}
            threadKey={current}
            thread={thread ?? null}
            sum={sum}
            onBack={() => router.push("/messages")}
            onChanged={loadSummary}
          />
        ) : (
          <div className="m-auto p-6 text-center text-sm text-gray-500">左の一覧から会話を選んでください。</div>
        )}
      </main>
    </div>
  );
}

function ThreadList({ sum, current, onOpen }: { sum: Summary; current: string; onOpen: (k: string) => void }) {
  const groups: ThreadSummary["kind"][] = ["all", "role", "group", "dm"];
  return (
    <nav className="min-h-0 flex-1 space-y-3 overflow-y-auto" aria-label="会話の一覧">
      {groups.map((k) => {
        const list = sum.threads.filter((t) => t.kind === k);
        if (list.length === 0) return null;
        return (
          <div key={k}>
            <p className="px-1 pb-1 text-[11px] font-semibold text-gray-500">{KIND_HEAD[k]}</p>
            <ul className="space-y-1">
              {list.map((t) => (
                <li key={t.key}>
                  <button
                    type="button"
                    onClick={() => onOpen(t.key)}
                    className={`flex w-full items-start gap-2 rounded-lg px-2 py-2 text-left ${current === t.key ? "bg-[#EFF3EE]" : "hover:bg-gray-50"}`}
                  >
                    <span className="text-lg" aria-hidden="true">
                      {ICON[t.kind]}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center justify-between gap-2">
                        <span className={`truncate text-sm ${t.unread ? "font-bold text-gray-900" : "text-gray-800"}`}>{t.title}</span>
                        {t.lastAt && <span className="shrink-0 text-[10px] text-gray-400">{when(t.lastAt)}</span>}
                      </span>
                      <span className="flex items-center justify-between gap-2">
                        <span className="truncate text-xs text-gray-500">{t.lastText || "まだ連絡はありません"}</span>
                        {t.unread > 0 && (
                          <span className="shrink-0 rounded-full bg-[#8E6257] px-1.5 text-[11px] font-bold text-white">{t.unread}</span>
                        )}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </nav>
  );
}

function NewDm({ sum, onOpen }: { sum: Summary; onOpen: (userId: string) => void }) {
  const [pick, setPick] = useState("");
  const others = sum.members.filter((m) => m.userId !== sum.me).sort((a, b) => a.name.localeCompare(b.name, "ja"));
  return (
    <div className="flex gap-2 rounded-lg border border-gray-200 bg-white p-2">
      <select value={pick} onChange={(e) => setPick(e.target.value)} className="min-h-[36px] flex-1 rounded-md border border-gray-300 bg-white px-2 text-sm" aria-label="1対1の相手">
        <option value="">1対1の相手を選ぶ…</option>
        {others.map((m) => (
          <option key={m.userId} value={m.userId}>
            {m.name}
          </option>
        ))}
      </select>
      <Button size="sm" disabled={!pick} onClick={() => onOpen(pick)}>
        はじめる
      </Button>
    </div>
  );
}

function Conversation({
  threadKey,
  thread,
  sum,
  onBack,
  onChanged,
}: {
  threadKey: string;
  thread: ThreadSummary | null;
  sum: Summary;
  onBack: () => void;
  onChanged: () => void;
}) {
  const [msgs, setMsgs] = useState<PortalMessage[] | null>(null);
  const [canWrite, setCanWrite] = useState(true);
  const [text, setText] = useState("");
  const [asProgress, setAsProgress] = useState(false);
  const [pWhat, setPWhat] = useState("");
  const [pPct, setPPct] = useState(50);
  const [pNext, setPNext] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [openReaders, setOpenReaders] = useState("");
  const [audience, setAudience] = useState<{ all: boolean; count: number; names: string[] } | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const lastCount = useRef(0);

  const title = useMemo(() => {
    if (thread) return thread.title;
    const pair = threadKey.split(":").slice(1);
    const other = pair.find((id) => id !== sum.me);
    return sum.members.find((m) => m.userId === other)?.name ?? "1対1";
  }, [thread, threadKey, sum]);
  const isDm = threadKey.startsWith("dm:");
  const watching = isDm && !threadKey.includes(sum.me);

  const load = useCallback(async () => {
    const r = await fetch(`/api/messages/thread?key=${encodeURIComponent(threadKey)}`, { cache: "no-store", credentials: "same-origin" });
    const j = (await r.json().catch(() => null)) as {
      messages?: PortalMessage[];
      canWrite?: boolean;
      error?: string;
      audience?: { all: boolean; count: number; names: string[] };
    } | null;
    if (!r.ok || !j?.messages) {
      setErr(j?.error || "読み込めませんでした");
      setMsgs([]);
      return;
    }
    setMsgs(j.messages);
    setCanWrite(j.canWrite !== false);
    if (j.audience) setAudience(j.audience);
  }, [threadKey]);

  useEffect(() => {
    void load().then(onChanged);
    const t = setInterval(() => document.visibilityState === "visible" && void load(), 10000);
    return () => clearInterval(t);
    // onChanged は一覧の未読を読み直すだけ（開いたときに1回）
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [load]);

  useEffect(() => {
    if (msgs && msgs.length !== lastCount.current) {
      lastCount.current = msgs.length;
      endRef.current?.scrollIntoView({ block: "end" });
    }
  }, [msgs]);

  const send = async () => {
    const body = asProgress ? (text.trim() || `${pWhat}：${pPct}%`) : text.trim();
    if (!body || busy) return;
    setBusy(true);
    setErr("");
    try {
      const r = await fetch("/api/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({
          thread: threadKey,
          body,
          kind: asProgress ? "progress" : "text",
          progress: asProgress ? { what: pWhat, percent: pPct, next: pNext } : undefined,
        }),
      });
      const j = (await r.json().catch(() => null)) as { error?: string } | null;
      if (!r.ok) throw new Error(j?.error || "送れませんでした");
      flyPaperPlane();
      setText("");
      setPWhat("");
      setPNext("");
      setAsProgress(false);
      await load();
      onChanged();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "送れませんでした");
    } finally {
      setBusy(false);
    }
  };

  const remove = async (id: string) => {
    if (!window.confirm("この連絡を消しますか？（「消しました」と残ります）")) return;
    await fetch(`/api/messages/item?id=${encodeURIComponent(id)}`, { method: "DELETE", credentials: "same-origin" });
    await load();
  };

  return (
    <>
      <header className="flex items-center gap-2 border-b border-gray-100 px-3 py-2">
        <button type="button" onClick={onBack} className="rounded-md px-2 py-1 text-sm text-gray-600 md:hidden" aria-label="一覧へ戻る">
          ‹ 一覧
        </button>
        <div className="min-w-0">
          <p className="truncate font-semibold text-gray-900">{title}</p>
          {/* 第41便: だれと共有しているか */}
          {audience && (
            <p className="text-[11px] text-gray-500" data-thread-audience>
              {audience.all
                ? `読める人：全員（${audience.count}人）`
                : `読める人：${audience.names.join("・")}${isDm ? "・院長" : "（と院長）"}`}
              {isDm && watching && "　— 院長として見ています（書き込みはできません）"}
            </p>
          )}
        </div>
      </header>

      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-3 py-3">
        {msgs === null && <p className="text-sm text-gray-500">読み込み中…</p>}
        {msgs?.length === 0 && <p className="text-center text-sm text-gray-500">まだ連絡はありません。最初のひとことをどうぞ。</p>}
        {msgs?.map((m) => {
          const mine = m.authorId === sum.me;
          return (
            <div key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
              <div className={`max-w-[85%] space-y-1 ${mine ? "items-end text-right" : ""}`}>
                {!mine && <p className="text-[11px] text-gray-500">{m.authorName}</p>}
                <div
                  className={`whitespace-pre-wrap break-words rounded-2xl px-3 py-2 text-left text-sm ${
                    m.deleted ? "bg-gray-50 italic text-gray-400" : mine ? "bg-[#5F735D] text-white" : "bg-gray-100 text-gray-900"
                  }`}
                >
                  {m.kind === "progress" && m.progress && !m.deleted && (
                    <div className={`mb-1 rounded-lg p-2 ${mine ? "bg-white/15" : "bg-white"}`}>
                      <p className="text-xs font-semibold">📊 進捗：{m.progress.what || "（なにを）"}</p>
                      <div className={`mt-1 h-2 rounded-full ${mine ? "bg-white/30" : "bg-gray-200"}`}>
                        <div className={`h-2 rounded-full ${mine ? "bg-white" : "bg-[#5F735D]"}`} style={{ width: `${m.progress.percent}%` }} />
                      </div>
                      <p className="mt-0.5 text-[11px]">{m.progress.percent}%{m.progress.next ? `　次：${m.progress.next}` : ""}</p>
                    </div>
                  )}
                  {m.deleted ? "（消しました）" : m.body}
                </div>
                <p className="flex flex-wrap items-center justify-end gap-2 text-[10px] text-gray-400">
                  <span>
                    {when(m.createdAt)}
                    {m.editedAt ? "（直しました）" : ""}
                  </span>
                  {!m.deleted && (m.memberCount !== undefined ? (
                    <button
                      type="button"
                      className={m.readers ? "underline underline-offset-2" : ""}
                      disabled={!m.readers}
                      onClick={() => setOpenReaders((v) => (v === m.id ? "" : m.id))}
                    >
                      既読 {m.readCount}/{m.memberCount}
                    </button>
                  ) : (
                    mine && m.readCount ? <span>既読</span> : null
                  ))}
                  {!m.deleted && (mine || sum.isAdmin) && (
                    <button type="button" className="underline underline-offset-2" onClick={() => void remove(m.id)}>
                      消す
                    </button>
                  )}
                </p>
                {openReaders === m.id && m.readers && (
                  <p className="rounded-md bg-gray-50 px-2 py-1 text-left text-[11px] text-gray-600">
                    読んだ人：{m.readers.length ? m.readers.join("、") : "まだいません"}
                  </p>
                )}
              </div>
            </div>
          );
        })}
        <div ref={endRef} />
      </div>

      {canWrite && !watching && (
        <footer className="space-y-2 border-t border-gray-100 p-3">
          {asProgress && (
            <div className="grid gap-2 rounded-lg bg-[#EFF3EE] p-2 sm:grid-cols-[1fr_auto]">
              <Input value={pWhat} onChange={(e) => setPWhat(e.target.value)} placeholder="なにの進捗？（例：年賀状の宛名書き）" className="h-9 text-sm" />
              <label className="flex items-center gap-2 text-xs text-gray-700">
                <input type="range" min={0} max={100} step={10} value={pPct} onChange={(e) => setPPct(Number(e.target.value))} />
                <b className="w-10">{pPct}%</b>
              </label>
              <Input value={pNext} onChange={(e) => setPNext(e.target.value)} placeholder="次にやること" className="h-9 text-sm sm:col-span-2" />
            </div>
          )}
          <div className="flex items-end gap-2">
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) void send();
              }}
              rows={2}
              placeholder={asProgress ? "ひとこと（なくても送れます）" : "連絡を書く（Ctrl＋Enter で送る）"}
              className="min-h-[44px] flex-1 resize-y rounded-lg border border-gray-300 px-3 py-2 text-sm"
            />
            <Button onClick={() => void send()} disabled={busy || (!text.trim() && !(asProgress && pWhat.trim()))}>
              送る
            </Button>
          </div>
          <div className="flex items-center justify-between">
            <button type="button" onClick={() => setAsProgress((v) => !v)} className="text-xs text-gray-600 underline underline-offset-2">
              {asProgress ? "ふつうの連絡にもどす" : "📊 進捗として送る"}
            </button>
            {err && <span className="text-xs text-rose-700">{err}</span>}
          </div>
        </footer>
      )}
    </>
  );
}

function GroupEditor({ members, onSaved }: { members: Member[]; onSaved: () => void }) {
  const [open, setOpen] = useState(false);
  const [groups, setGroups] = useState<{ id: string; name: string; members: string[] }[]>([]);
  const [msg, setMsg] = useState("");
  useEffect(() => {
    if (!open) return;
    fetch("/api/admin/message-groups", { cache: "no-store", credentials: "same-origin" })
      .then((r) => (r.ok ? r.json() : { groups: [] }))
      .then((j: { groups?: typeof groups }) => setGroups(j.groups ?? []))
      .catch(() => {});
  }, [open]);
  const save = async () => {
    const r = await fetch("/api/admin/message-groups", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify({ groups }),
    });
    setMsg(r.ok ? "保存しました" : "保存できませんでした");
    if (r.ok) onSaved();
  };
  return (
    <details className="rounded-lg border border-gray-200 bg-white p-2 text-sm" open={open} onToggle={(e) => setOpen((e.target as HTMLDetailsElement).open)}>
      <summary className="cursor-pointer select-none text-xs text-gray-600">🧩 グループをつくる・直す（院長）</summary>
      <div className="mt-2 space-y-3">
        {groups.map((g, gi) => (
          <div key={g.id} className="space-y-1 rounded-md border border-gray-100 p-2">
            <div className="flex gap-2">
              <Input
                value={g.name}
                placeholder="グループの名前（例：年賀状チーム）"
                onChange={(e) => setGroups((l) => l.map((x, i) => (i === gi ? { ...x, name: e.target.value } : x)))}
                className="h-8 text-sm"
              />
              <button type="button" className="text-xs text-rose-700" onClick={() => setGroups((l) => l.filter((_, i) => i !== gi))}>
                消す
              </button>
            </div>
            <div className="flex flex-wrap gap-1">
              {members.map((m) => {
                const on = g.members.includes(m.userId);
                return (
                  <button
                    key={m.userId}
                    type="button"
                    aria-pressed={on}
                    onClick={() =>
                      setGroups((l) =>
                        l.map((x, i) =>
                          i === gi ? { ...x, members: on ? x.members.filter((id) => id !== m.userId) : [...x.members, m.userId] } : x
                        )
                      )
                    }
                    className={`rounded-full px-2 py-0.5 text-[11px] ${on ? "bg-[#5F735D] text-white" : "border border-gray-300 text-gray-700"}`}
                  >
                    {m.name}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={() => setGroups((l) => [...l, { id: `g${Date.now().toString(36)}`, name: "", members: [] }])}
          >
            ＋ グループ
          </Button>
          <Button size="sm" onClick={() => void save()}>
            保存
          </Button>
          {msg && <span className="text-xs text-gray-600">{msg}</span>}
        </div>
      </div>
    </details>
  );
}

