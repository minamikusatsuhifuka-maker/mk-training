"use client";

// 第105便: 紙飛行機 — ホームのお世話の並びに「✈️ 紙飛行機」。届いていると、紙飛行機がふわっと動いて件数が出る。
// 押すと、届いた紙飛行機を読む／だれかに飛ばす（ひな形から選べる）。見られるのは送った人と受け取った人だけ。
import { useCallback, useEffect, useState } from "react";
import { loadProfilesIndex, type StaffProfileIndexEntry } from "@/lib/staff-profiles";
import { PLANE_TEMPLATES, PLANE_TEXT_MAX, type Plane } from "@/lib/paper-planes";
import { getSupabaseBrowserClient } from "@/lib/supabase-browser";

export function PaperPlanes() {
  const [planes, setPlanes] = useState<Plane[]>([]);
  const [unread, setUnread] = useState(0);
  const [open, setOpen] = useState<"" | "read" | "send">("");
  const [people, setPeople] = useState<StaffProfileIndexEntry[]>([]);
  const [me, setMe] = useState("");
  const [to, setTo] = useState("");
  const [text, setText] = useState("");
  const [msg, setMsg] = useState("");

  const load = useCallback(async () => {
    const r = await fetch("/api/paper-planes", { cache: "no-store", credentials: "same-origin" }).catch(() => null);
    if (!r || !r.ok) return;
    const j = (await r.json()) as { planes: Plane[]; unread: number };
    setPlanes(j.planes);
    setUnread(j.unread);
  }, []);
  useEffect(() => {
    const t = setTimeout(() => void load(), 0);
    getSupabaseBrowserClient()
      .auth.getUser()
      .then(({ data }) => setMe(data.user?.id ?? ""))
      .catch(() => {});
    return () => clearTimeout(t);
  }, [load]);

  const openRead = async () => {
    setOpen("read");
    setMsg("");
    if (unread > 0) {
      await fetch("/api/paper-planes", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: "{}" }).catch(() => null);
      setUnread(0);
    }
  };
  const openSend = async () => {
    setOpen("send");
    setMsg("");
    if (people.length === 0) setPeople((await loadProfilesIndex().catch(() => [])).filter((p) => p.userId !== me));
  };
  const send = async () => {
    setMsg("");
    const r = await fetch("/api/paper-planes", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ to, text }) });
    const j = (await r.json().catch(() => ({}))) as { error?: string };
    if (!r.ok) return setMsg(j.error ?? "送れませんでした");
    setMsg("✈️ 飛ばしました！");
    setText("");
    setTo("");
  };

  return (
    <>
      <button
        type="button"
        onClick={() => (unread > 0 ? void openRead() : void openSend())}
        className="relative min-h-[44px] rounded-full border border-[#CCD8CA] bg-white px-4 text-sm font-medium text-[#3C4F3D] hover:bg-[#EFF3EE]"
        data-paper-planes
      >
        <span className={`inline-block ${unread > 0 ? "motion-safe:animate-[planeFloat_2.4s_ease-in-out_infinite]" : ""}`} aria-hidden>
          ✈️
        </span>{" "}
        {unread > 0 ? `紙飛行機が届いています（${unread}）` : "紙飛行機"}
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/30 p-3 sm:items-center" role="dialog" aria-label="紙飛行機" onClick={() => setOpen("")}>
          <div className="w-full max-w-md rounded-2xl bg-white p-4 shadow-lg" onClick={(e) => e.stopPropagation()}>
            <div className="mb-3 flex items-center gap-2">
              <div role="tablist" className="flex flex-1 gap-1 rounded-lg bg-[#ECE8E1] p-1">
                {(
                  [
                    ["read", "届いた紙飛行機"],
                    ["send", "飛ばす"],
                  ] as const
                ).map(([k, l]) => (
                  <button key={k} type="button" role="tab" aria-selected={open === k} onClick={() => (k === "read" ? void openRead() : void openSend())} className={`min-h-[40px] flex-1 rounded-md text-sm ${open === k ? "bg-white font-semibold text-[#2F3A34] shadow-sm" : "text-[#5F6B64]"}`}>
                    {l}
                  </button>
                ))}
              </div>
              <button type="button" onClick={() => setOpen("")} aria-label="閉じる" className="h-10 w-10 rounded-lg text-lg text-[#5F6B64] hover:bg-[#F4F2EE]">
                ×
              </button>
            </div>

            {open === "read" ? (
              planes.length === 0 ? (
                <p className="py-6 text-center text-sm text-[#5F6B64]">まだ届いていません。あなたから飛ばしてみませんか？</p>
              ) : (
                <ul className="max-h-[60vh] space-y-2 overflow-y-auto">
                  {planes.map((p) => (
                    <li key={p.id} className="rounded-xl border border-[#EEEAE3] bg-[#FBFAF7] p-3">
                      <p className="text-sm leading-relaxed text-[#2F3A34]">{p.text}</p>
                      <p className="mt-1 text-right text-[11px] text-[#5F6B64]">
                        ✈️ {p.fromName}さんから・{new Date(p.at).toLocaleDateString("ja-JP", { timeZone: "Asia/Tokyo", month: "numeric", day: "numeric" })}
                      </p>
                    </li>
                  ))}
                </ul>
              )
            ) : (
              <div className="space-y-3">
                <select value={to} onChange={(e) => setTo(e.target.value)} aria-label="だれに" className="min-h-[44px] w-full rounded-lg border border-[#DDD6CB] bg-white px-3 text-sm">
                  <option value="">だれに飛ばしますか？</option>
                  {people.map((p) => (
                    <option key={p.userId} value={p.userId}>
                      {p.name}
                    </option>
                  ))}
                </select>
                <div className="flex flex-wrap gap-1.5">
                  {PLANE_TEMPLATES.map((t) => (
                    <button key={t} type="button" onClick={() => setText(t)} className="min-h-[36px] rounded-full border border-[#E3DED6] px-3 text-xs text-[#38443E] hover:bg-[#F4F2EE]">
                      {t}
                    </button>
                  ))}
                </div>
                <textarea value={text} onChange={(e) => setText(e.target.value)} maxLength={PLANE_TEXT_MAX} rows={3} placeholder="ひとこと（140字まで）" aria-label="ひとこと" className="w-full rounded-lg border border-[#DDD6CB] px-3 py-2 text-sm" />
                <div className="flex items-center gap-2">
                  <p className="flex-1 text-xs text-[#5F6B64]">{msg || "見られるのは、あなたと相手だけです。"}</p>
                  <button type="button" disabled={!to || !text.trim()} onClick={() => void send()} className="min-h-[44px] rounded-lg bg-[#3F5442] px-5 text-sm font-semibold text-white disabled:opacity-50">
                    ✈️ 飛ばす
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
