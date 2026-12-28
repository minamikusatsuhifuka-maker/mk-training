"use client";

// 第105便: 紙飛行機 — ホームのお世話の並びに「✈️ 紙飛行機」。届いていると、紙飛行機がふわっと動いて件数が出る。
// 押すと、届いた紙飛行機を読む／だれかに飛ばす（ひな形から選べる）。見られるのは送った人と受け取った人だけ。
import { useCallback, useEffect, useState } from "react";
import { loadProfilesIndex, type StaffProfileIndexEntry } from "@/lib/staff-profiles";
import { PLANES_PER_FLOWER, PLANE_TEMPLATES, PLANE_TEXT_MAX, type Plane } from "@/lib/paper-planes";
import { getSupabaseBrowserClient } from "@/lib/supabase-browser";
import { loadPortalItems, savePortalItems } from "@/lib/portal-store";
import { PORTAL_KEYS, type ThankyouItem } from "@/types/portal";
import { flyPaperPlane } from "@/components/PaperPlane";
import Link from "next/link";

export function PaperPlanes() {
  const [planes, setPlanes] = useState<Plane[]>([]);
  const [unread, setUnread] = useState(0);
  const [total, setTotal] = useState(0);
  const [open, setOpen] = useState<"" | "read" | "send">("");
  const [people, setPeople] = useState<StaffProfileIndexEntry[]>([]);
  const [me, setMe] = useState("");
  const [to, setTo] = useState("");
  const [text, setText] = useState("");
  const [msg, setMsg] = useState("");
  const [share, setShare] = useState(false);
  const [mine, setMine] = useState(0);
  const [history, setHistory] = useState<Record<string, number>>({});

  const load = useCallback(async () => {
    const r = await fetch("/api/paper-planes", { cache: "no-store", credentials: "same-origin" }).catch(() => null);
    if (!r || !r.ok) return;
    const j = (await r.json()) as { planes: Plane[]; unread: number; total?: number; mine?: number; history?: Record<string, number> };
    setPlanes(j.planes);
    setUnread(j.unread);
    setTotal(j.total ?? 0);
    setMine(j.mine ?? 0);
    setHistory(j.history ?? {});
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
    if (people.length === 0) setPeople(await loadProfilesIndex().catch(() => []));
  };
  const send = async () => {
    setMsg("");
    const r = await fetch("/api/paper-planes", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ to, text }) });
    const j = (await r.json().catch(() => ({}))) as { error?: string };
    if (!r.ok) return setMsg(j.error ?? "送れませんでした");
    // 第109便: 「みんなにも見せる」を選んだら、ありがとうカード（みんなの広場）にも出す
    if (share) {
      const toName = people.find((p) => p.userId === to)?.name ?? "";
      const fromName = people.find((p) => p.userId === me)?.name ?? "";
      const cur = await loadPortalItems<ThankyouItem>(PORTAL_KEYS.thankyou, []).catch(() => [] as ThankyouItem[]);
      await savePortalItems(PORTAL_KEYS.thankyou, [{ id: `ty_${Date.now()}`, fromName: fromName || "スタッフ", toName: [toName], message: text.trim(), createdAt: new Date().toISOString() }, ...cur]).catch(() => false);
    }
    flyPaperPlane();
    setMsg(share ? "飛ばしました！ 「みんなの紙飛行機」にも出ました" : "飛ばしました！ 感謝の花がまたひとつ育ちます");
    setTotal((t) => t + 1);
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
        <span className="inline-flex items-center gap-1.5">
          <OrigamiPlane size={18} />
          {unread > 0 ? `紙飛行機が届いています（${unread}）` : "紙飛行機"}
        </span>
      </button>
      {/* 第106便: 感謝の花 — みんなの紙飛行機がたまると咲く（数だけ・だれが送ったかは出さない） */}
      {total >= PLANES_PER_FLOWER && (
        <span className="inline-flex items-center gap-0.5 text-xs text-[#7A4A3E]" title={`今月のみんなの紙飛行機 ${total}通で、感謝の花が${Math.floor(total / PLANES_PER_FLOWER)}輪咲いています（月末に押し花になって、来月また咲きます）`}>
          {"🌸".repeat(Math.min(8, Math.floor(total / PLANES_PER_FLOWER)))}
          <span className="ml-1">今月の感謝の花 {Math.floor(total / PLANES_PER_FLOWER)}輪</span>
        </span>
      )}
      {/* 第106便: 届いた紙飛行機は、開くまで画面の中をふわりと飛び続ける */}
      {unread > 0 && !open && (
        <button
          type="button"
          onClick={() => void openRead()}
          aria-label={`紙飛行機が${unread}通届いています。開く`}
          className="fixed right-4 top-24 z-40 motion-safe:animate-[planeFly_7s_ease-in-out_infinite] drop-shadow-md"
          data-paper-plane-flying
        >
          <OrigamiPlane size={44} />
        </button>
      )}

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

            {open === "read" && (
              <div className="mb-2 rounded-xl bg-[#FBF3F1] p-2 text-xs text-[#7A4A3E]" data-flowers>
                <p>🌷 わたしの花：今月あなたに届いた紙飛行機 <strong>{mine}</strong>通（あなただけに見えます）</p>
                {Object.keys(history).length > 0 && (
                  <p className="mt-1">📔 みんなの押し花：{Object.entries(history).sort((a, b) => b[0].localeCompare(a[0])).slice(0, 6).map(([ym, n]) => `${Number(ym.slice(5))}月 ${Math.floor(n / PLANES_PER_FLOWER)}輪`).join("・")}</p>
                )}
                <Link href="/thanks" className="mt-1 inline-block underline">💌 みんなに見せた紙飛行機を見る</Link>
              </div>
            )}
            {open === "read" ? (
              planes.length === 0 ? (
                <p className="py-6 text-center text-sm text-[#5F6B64]">まだ届いていません。あなたから飛ばしてみませんか？<br />届いた紙飛行機は、あなただけが何度でも読み返せます。</p>
              ) : (
                <ul className="max-h-[60vh] space-y-2 overflow-y-auto">
                  {planes.map((p) => (
                    <li key={p.id} className="rounded-xl border border-[#EEEAE3] bg-[#FBFAF7] p-3">
                      <p className="text-sm leading-relaxed text-[#2F3A34]">{p.text}</p>
                      <p className="mt-1 flex items-center justify-end gap-1 text-right text-[11px] text-[#5F6B64]">
                        <OrigamiPlane size={14} /> {p.fromName}さんから・{new Date(p.at).toLocaleDateString("ja-JP", { timeZone: "Asia/Tokyo", month: "numeric", day: "numeric" })}
                      </p>
                    </li>
                  ))}
                </ul>
              )
            ) : (
              <div className="space-y-3">
                <select value={to} onChange={(e) => setTo(e.target.value)} aria-label="だれに" className="min-h-[44px] w-full rounded-lg border border-[#DDD6CB] bg-white px-3 text-sm">
                  <option value="">だれに飛ばしますか？</option>
                  {people.filter((p) => p.userId !== me).map((p) => (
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
                <label className="flex min-h-[40px] items-center gap-2 text-xs text-[#38443E]">
                  <input type="checkbox" checked={share} onChange={(e) => setShare(e.target.checked)} className="h-4 w-4 accent-[#3F5442]" />
                  みんなにも見せる（「みんなの紙飛行機」に出す）
                </label>
                <div className="flex items-center gap-2">
                  <p className="flex-1 text-xs text-[#5F6B64]">{msg || (share ? "相手に届き、「みんなの紙飛行機」にも出ます。" : "見られるのは、あなたと相手だけです。")}</p>
                  <button type="button" disabled={!to || !text.trim()} onClick={() => void send()} className="min-h-[44px] rounded-lg bg-[#3F5442] px-5 text-sm font-semibold text-white disabled:opacity-50">
                    <span className="inline-flex items-center gap-1.5">
                      {/* 第117便: 飛ばすボタンも折り紙の紙飛行機の絵に（飛行機の絵文字はやめる） */}
                      <OrigamiPlane size={18} /> 飛ばす
                    </span>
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


/** 第106便: 折り紙の紙飛行機（折り目の陰影つき・やさしい色の紙） */
export function OrigamiPlane({ size = 24 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
      {/* 右の翼（明るい面） */}
      <path d="M4 22 L44 6 L22 28 Z" fill="#F7EDE6" stroke="#D9C2B3" strokeWidth="0.8" strokeLinejoin="round" />
      {/* 左の翼（折り返し・少し暗い面） */}
      <path d="M22 28 L44 6 L28 42 Z" fill="#EBD6CA" stroke="#D9C2B3" strokeWidth="0.8" strokeLinejoin="round" />
      {/* 胴の折り目（いちばん暗い面） */}
      <path d="M22 28 L28 42 L24 30 Z" fill="#D9B8A8" />
      {/* 折り目の線 */}
      <path d="M22 28 L44 6" stroke="#CDB09F" strokeWidth="0.7" />
      {/* 和紙のような小さな柄 */}
      <circle cx="30" cy="16" r="1.1" fill="#E4A9A2" opacity="0.7" />
      <circle cx="34" cy="22" r="0.8" fill="#A9BFA6" opacity="0.7" />
    </svg>
  );
}
