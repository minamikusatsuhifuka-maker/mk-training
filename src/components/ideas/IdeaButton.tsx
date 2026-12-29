"use client";

// 第133便: どの画面からでも 💡 改善提案（右下の丸いボタン）。押すと、いま開いている画面の名前つきで提案できる
// 医療安全の緊急の報告は 🚨 ヒヤリハットへ案内する（ここでは受けない）
import { useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { FormActions } from "@/components/ui/form-actions";
import { IDEA_KINDS, type IdeaKind } from "@/lib/ideas";

const input = "min-h-[44px] w-full rounded-lg border border-[#DDD6CB] bg-white px-3 text-sm";

export function IdeaForm({ onClose, onSent, screen, screenLabel }: { onClose: () => void; onSent?: () => void; screen: string; screenLabel: string }) {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [visibility, setVisibility] = useState<"all" | "admins">("all");
  const [kind, setKind] = useState<IdeaKind>("improve");
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");
  const [done, setDone] = useState(false);
  const send = async () => {
    if (!title.trim() && !body.trim()) return setMsg("提案の内容を入れてください");
    setSaving(true);
    setMsg("");
    const r = await fetch("/api/ideas", { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "same-origin", body: JSON.stringify({ action: "add", title, body, screen, screenLabel, visibility: kind === "consult" ? "admins" : visibility, kind }) }).catch(() => null);
    setSaving(false);
    if (!r?.ok) return setMsg(((await r?.json().catch(() => null)) as { error?: string } | null)?.error ?? "送れませんでした");
    setDone(true);
    onSent?.();
  };
  // 第152便: 左のメニューの中から開くと、ホームの部屋やタイルの下に隠れていた → body の直下に出す
  if (typeof document === "undefined") return null;
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label="改善提案" className="fixed inset-0 z-[120] flex items-end justify-center bg-black/30 sm:items-center sm:p-4" onClick={onClose}>
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-2xl bg-[#FAF8F4] p-4 sm:rounded-2xl" onClick={(e) => e.stopPropagation()}>
        <h2 className="text-lg font-bold text-[#2F3A34]">💡 みんなの声</h2>
        {done ? (
          <div className="mt-3 space-y-3">
            <p className="rounded-lg bg-[#EEF3EC] px-3 py-3 text-sm text-[#2F3A34]">ありがとうございます。担当に届きました。{visibility === "all" ? "「🌟 みんなの提案」に名前つきで出ます。" : "担当だけが見られます。"}対応状況や返事は「💡 みんなの声」の「🙋 わたしの声」で見られ、変わるとホームの通知でもお知らせします。</p>
            <div className="flex justify-end gap-2">
              <Link href="/ideas" onClick={onClose} className="inline-flex min-h-[44px] items-center rounded-lg border border-[#DDD6CB] bg-white px-4 text-sm">私の提案を見る</Link>
              <button type="button" onClick={onClose} className="min-h-[44px] rounded-lg bg-[#3F5442] px-4 text-sm font-semibold text-white">閉じる</button>
            </div>
          </div>
        ) : (
          <>
            <p className="mt-1 text-xs text-[#5F6B64]">改善したいこと・やってみたいこと・ほしいもの、気軽にどうぞ。毎月20日までの声は、その月の全体ミーティングの議題の候補になります。</p>
            <div className="mt-3 grid grid-cols-2 gap-2" role="radiogroup" aria-label="声の種類">
              {IDEA_KINDS.map((k) => (
                <button key={k.value} type="button" role="radio" aria-checked={kind === k.value} onClick={() => setKind(k.value)} className={`min-h-[44px] rounded-lg border px-3 text-left text-sm ${kind === k.value ? "border-[#3F5442] bg-[#E4ECE2] font-semibold" : "border-[#DDD6CB] bg-white"}`}>
                  {k.label}
                </button>
              ))}
            </div>
            {screenLabel && <p className="mt-2 text-xs text-[#5F6B64]">どの画面から：{screenLabel}</p>}
            <div className="mt-3 space-y-2">
              <input className={input} placeholder="ひとことで（例：予約表の文字を大きく）" value={title} onChange={(e) => setTitle(e.target.value)} aria-label="ひとことで" />
              <textarea className={`${input} min-h-[96px] py-2`} placeholder="くわしく（困っていること・アイデア・期待できること）。患者さんの名前などは書かないでください" value={body} onChange={(e) => setBody(e.target.value)} aria-label="くわしく" />
            </div>
            {kind === "consult" ? (
              <p className="mt-3 rounded-lg bg-[#F4F2EE] px-3 py-2 text-xs text-[#4F5A54]">💬 相談は、担当だけが見られます。</p>
            ) : (
            <fieldset className="mt-3 text-sm">
              <legend className="text-xs text-[#5F6B64]">だれに見せますか</legend>
              <div className="mt-1 grid gap-2 sm:grid-cols-2">
                {(
                  [
                    ["all", "🌟 みんなに見せる（おすすめ）", "名前と内容をスタッフ全員で分かち合い、いいね👍できます"],
                    ["admins", "🔒 担当だけ", "個人的な相談・機密のとき。ほかのスタッフには見えません"],
                  ] as const
                ).map(([v, l, d]) => (
                  <button key={v} type="button" aria-pressed={visibility === v} onClick={() => setVisibility(v)} className={`min-h-[56px] rounded-lg border px-3 py-2 text-left ${visibility === v ? "border-[#3F5442] bg-[#E4ECE2]" : "border-[#DDD6CB] bg-white"}`}>
                    <span className="block font-semibold text-[#2F3A34]">{l}</span>
                    <span className="block text-[11px] text-[#5F6B64]">{d}</span>
                  </button>
                ))}
              </div>
            </fieldset>
            )}
            <p className="mt-2 rounded-lg border border-[#F1C9C4] bg-[#FBEDEC] px-3 py-2 text-xs text-[#7A2F28]">
              🚨 医療安全にかかわる緊急のことは、こちらではなく <Link href="/hiyari-report" onClick={onClose} className="font-semibold underline">ヒヤリハット報告</Link> へ。
            </p>
            <FormActions saveLabel="出す" saving={saving} onCancel={onClose} onSave={send} message={msg ? <span className="text-xs text-[#A9443C]">{msg}</span> : undefined} />
          </>
        )}
      </div>
    </div>
  , document.body);
}

/**
 * どの画面からでも 💡 改善提案。
 * - floating：右下の丸いボタン（スマホ・タブレット。PCは左のメニューの下にあるので出さない＝カテゴリーに重ならない）
 * - menu：左のメニュー・☰ メニューの下（「使い方・ヘルプ」のとなり）
 */
export function IdeaButton({ variant = "floating", onOpen }: { variant?: "floating" | "menu"; onOpen?: () => void }) {
  const pathname = usePathname() ?? "/";
  const [open, setOpen] = useState(false);
  const [label, setLabel] = useState("");
  const start = () => {
    setLabel((document.querySelector("main h1")?.textContent ?? "").trim().slice(0, 60));
    onOpen?.();
    setOpen(true);
  };
  return (
    <>
      {variant === "menu" ? (
        <button type="button" onClick={start} className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-[13px] text-[#38443E] hover:bg-[#F3F1EC] pointer-coarse:min-h-11" data-idea-menu>
          <span aria-hidden="true">💡</span>みんなの声を出す
        </button>
      ) : (
        <button
          type="button"
          onClick={start}
          title="みんなの声を出す（この画面について）"
          aria-label="みんなの声を出す"
          className="fixed bottom-4 right-4 z-30 flex h-12 w-12 items-center justify-center rounded-full border border-[#E8D9A6] bg-[#FFF8DF] text-xl shadow-md hover:bg-[#FCEFC2] print:hidden lg:hidden"
          data-idea-button
        >
          💡
        </button>
      )}
      {open && <IdeaForm onClose={() => setOpen(false)} screen={pathname} screenLabel={label || (pathname === "/" ? "ホーム" : pathname)} />}
    </>
  );
}
