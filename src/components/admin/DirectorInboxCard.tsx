"use client";

// 第130便: 💬 院長への相談・確認（管理ダッシュボードの「今日」）
// 河村さんが「相談」「確認」「承認のお願い」を出し、院長が返事 →「済み」。返事待ちが上、済みはたたむ
import { useCallback, useEffect, useState } from "react";
import { FormActions } from "@/components/ui/form-actions";
import { INBOX_KINDS, INBOX_STATUS_LABEL, type InboxItem, type InboxKind } from "@/lib/director-inbox";

const input = "min-h-[44px] w-full rounded-lg border border-[#DDD6CB] bg-white px-3 text-sm";
const md = (ymd: string) => (ymd ? `${Number(ymd.slice(5, 7))}/${Number(ymd.slice(8, 10))}` : "");

export function DirectorInboxCard() {
  const [items, setItems] = useState<InboxItem[] | null>(null);
  const [adding, setAdding] = useState(false);
  const [f, setF] = useState<{ kind: InboxKind; title: string; detail: string; due: string }>({ kind: "consult", title: "", detail: "", due: "" });
  const [reply, setReply] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState("");
  const [showDone, setShowDone] = useState(false);

  const load = useCallback(async () => {
    const r = await fetch("/api/admin/director-inbox", { cache: "no-store", credentials: "same-origin" }).catch(() => null);
    const j = r?.ok ? ((await r.json()) as { items: InboxItem[] }) : null;
    setItems(j?.items ?? []);
  }, []);
  useEffect(() => {
    void Promise.resolve().then(load);
  }, [load]);

  const act = async (body: Record<string, unknown>) => {
    setMsg("");
    const r = await fetch("/api/admin/director-inbox", { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "same-origin", body: JSON.stringify(body) });
    const j = (await r.json().catch(() => null)) as { items?: InboxItem[]; error?: string } | null;
    if (!r.ok) {
      setMsg(j?.error ?? "できませんでした");
      return false;
    }
    setItems(j?.items ?? []);
    return true;
  };

  if (items === null) return null;
  const open = items.filter((x) => x.status !== "done").sort((a, b) => (a.status === b.status ? (a.due || "9999").localeCompare(b.due || "9999") : a.status === "open" ? -1 : 1));
  const done = items.filter((x) => x.status === "done").reverse();
  const kindOf = (k: InboxKind) => INBOX_KINDS.find((x) => x.value === k)!;

  return (
    <section className="rounded-xl border border-[#E3DED6] bg-white p-4" aria-label="院長への相談・確認" data-director-inbox>
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="mr-auto font-bold text-[#2F3A34]">
          💬 院長への相談・確認 <span className="ml-1 text-sm font-normal text-[#5F6B64]">返事待ち {items.filter((x) => x.status === "open").length}件</span>
        </h2>
        {!adding && (
          <button type="button" onClick={() => setAdding(true)} className="min-h-[44px] rounded-lg bg-[#3F5442] px-4 text-sm font-semibold text-white">
            ＋ 出す
          </button>
        )}
      </div>
      {adding && (
        <div className="mt-3 space-y-2 rounded-lg bg-[#FAF8F4] p-3">
          <div className="flex flex-wrap gap-2">
            {INBOX_KINDS.map((k) => (
              <button key={k.value} type="button" aria-pressed={f.kind === k.value} onClick={() => setF({ ...f, kind: k.value })} className={`min-h-[44px] rounded-lg border px-3 text-sm ${f.kind === k.value ? "border-[#3F5442] bg-[#E4ECE2] font-semibold" : "border-[#DDD6CB] bg-white"}`}>
                {k.icon} {k.label}
              </button>
            ))}
          </div>
          <input className={input} placeholder="件名（例：1月の勉強会の日程）" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} aria-label="件名" />
          <textarea className={`${input} min-h-[72px] py-2`} placeholder="くわしく（患者さんの情報は書かない）" value={f.detail} onChange={(e) => setF({ ...f, detail: e.target.value })} aria-label="くわしく" />
          <label className="block text-xs text-[#5F6B64]">
            いつまでに
            <input type="date" className={input} value={f.due} onChange={(e) => setF({ ...f, due: e.target.value })} />
          </label>
          <FormActions
            saveLabel="出す"
            onCancel={() => setAdding(false)}
            onSave={async () => {
              if (await act({ action: "add", ...f })) {
                setF({ kind: "consult", title: "", detail: "", due: "" });
                setAdding(false);
              }
            }}
          />
        </div>
      )}
      {msg && <p className="mt-2 text-xs text-[#A9443C]">{msg}</p>}
      <ul className="mt-3 space-y-2">
        {open.map((x) => (
          <li key={x.id} className={`rounded-lg border p-3 ${x.status === "open" ? "border-[#E8D9B8] bg-[#FBF7EE]" : "border-[#E3DED6] bg-white"}`}>
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <span className="rounded-full bg-white px-2 py-0.5 text-xs">{kindOf(x.kind).icon} {kindOf(x.kind).label}</span>
              <span className="flex-1 font-semibold text-[#2F3A34]">{x.title}</span>
              {x.due && <span className="text-xs text-[#7A5B1E]">{md(x.due)}まで</span>}
              <span className="text-xs text-[#5F6B64]">{x.byName}・{INBOX_STATUS_LABEL[x.status]}</span>
            </div>
            {x.detail && <p className="mt-1 whitespace-pre-wrap text-sm text-[#38443E]">{x.detail}</p>}
            {x.reply && (
              <p className="mt-2 rounded-lg bg-[#EEF3EC] px-3 py-2 text-sm text-[#2F3A34]">
                <span className="text-xs text-[#5F6B64]">{x.replyBy}の返事：</span>
                <span className="whitespace-pre-wrap">{x.reply}</span>
              </p>
            )}
            <div className="mt-2 flex flex-wrap gap-2">
              <input className={`${input} flex-1`} placeholder="返事を書く" value={reply[x.id] ?? ""} onChange={(e) => setReply({ ...reply, [x.id]: e.target.value })} aria-label="返事" />
              <button type="button" onClick={async () => { if (await act({ action: "reply", id: x.id, reply: reply[x.id] ?? "" })) setReply({ ...reply, [x.id]: "" }); }} className="min-h-[44px] rounded-lg border border-[#3F5442] bg-white px-3 text-sm text-[#3F5442]">
                返事をする
              </button>
              <button type="button" onClick={() => void act({ action: "done", id: x.id })} className="min-h-[44px] rounded-lg border border-[#DDD6CB] bg-white px-3 text-sm">
                ✅ 済み
              </button>
            </div>
          </li>
        ))}
        {open.length === 0 && <li className="text-sm text-[#5F6B64]">いま返事待ちはありません。</li>}
      </ul>
      {done.length > 0 && (
        <div className="mt-2">
          <button type="button" onClick={() => setShowDone((v) => !v)} className="min-h-[40px] text-xs text-[#56705A] underline">
            {showDone ? "済みを閉じる" : `済み ${done.length}件を見る`}
          </button>
          {showDone && (
            <ul className="mt-1 space-y-1">
              {done.map((x) => (
                <li key={x.id} className="flex flex-wrap items-center gap-2 rounded-lg bg-[#FAF8F4] px-3 py-1.5 text-xs text-[#5F6B64]">
                  <span className="flex-1">✅ {x.title}{x.reply && `（${x.replyBy}：${x.reply.slice(0, 40)}）`}</span>
                  <button type="button" onClick={() => void act({ action: "reopen", id: x.id })} className="min-h-[36px] underline">戻す</button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}
