"use client";

// 第41便: 画面に出る知らせ（右下）— タスクの変更を、全体と担当の人に
// 30秒ごとに新しい知らせを見に行く。出したら「ここまで見た」にする。8秒で消える・押すとタスクへ
// 「全体の知らせを出さない」を選べる（自分が担当の知らせは出る）。ログイン画面などでは出さない
import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";

type Item = { id: string; personal: boolean; text: string; at: string };
const OFF_KEY = "notify_all_off";
const HIDE_ON = ["/login", "/join", "/reset-password"];

export function NotifyToasts() {
  const pathname = usePathname();
  const router = useRouter();
  const [shown, setShown] = useState<Item[]>([]);
  const [allOff, setAllOff] = useState(false);
  const seenIds = useRef(new Set<string>());
  const hidden = HIDE_ON.some((p) => pathname?.startsWith(p));

  useEffect(() => {
    try {
      const v = localStorage.getItem(OFF_KEY) === "1";
      void Promise.resolve().then(() => setAllOff(v));
    } catch {
      /* ignore */
    }
  }, []);

  const poll = useCallback(async () => {
    if (hidden || document.visibilityState !== "visible") return;
    const r = await fetch("/api/notify", { cache: "no-store", credentials: "same-origin" }).catch(() => null);
    if (!r || !r.ok) return;
    const j = (await r.json().catch(() => null)) as { items?: Item[] } | null;
    const fresh = (j?.items ?? []).filter((i) => !seenIds.current.has(i.id));
    if (fresh.length === 0) return;
    fresh.forEach((i) => seenIds.current.add(i.id));
    let off = false;
    try {
      off = localStorage.getItem(OFF_KEY) === "1";
    } catch {
      /* ignore */
    }
    const toShow = fresh.filter((i) => i.personal || !off).slice(0, 3);
    if (toShow.length) setShown((s) => [...toShow, ...s].slice(0, 3));
    void fetch("/api/notify", { method: "POST", credentials: "same-origin" }).catch(() => {});
  }, [hidden]);

  useEffect(() => {
    if (hidden) return;
    const first = setTimeout(() => void poll(), 3000);
    const t = setInterval(() => void poll(), 30000);
    const onVis = () => document.visibilityState === "visible" && void poll();
    document.addEventListener("visibilitychange", onVis);
    return () => {
      clearTimeout(first);
      clearInterval(t);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [poll, hidden]);

  useEffect(() => {
    if (shown.length === 0) return;
    const t = setTimeout(() => setShown((s) => s.slice(0, -1)), 8000);
    return () => clearTimeout(t);
  }, [shown]);

  if (hidden || shown.length === 0) return null;
  return (
    <div className="fixed bottom-4 right-4 z-50 flex w-[min(22rem,calc(100vw-2rem))] flex-col gap-2" aria-live="polite" data-notify-toasts>
      {shown.map((i) => (
        <div
          key={i.id}
          className={`rounded-xl border bg-white p-3 shadow-lg ${i.personal ? "border-[#E6D3CC]" : "border-gray-200"}`}
          role="status"
        >
          <button
            type="button"
            className="block w-full text-left"
            onClick={() => {
              setShown((s) => s.filter((x) => x.id !== i.id));
              router.push("/tasks");
            }}
          >
            <p className="text-[11px] font-semibold text-gray-500">{i.personal ? "あなたへの知らせ" : "みんなへの知らせ"}</p>
            <p className="mt-0.5 text-sm text-gray-900">{i.text}</p>
          </button>
          <div className="mt-1 flex justify-between text-[11px] text-gray-500">
            {!i.personal ? (
              <button
                type="button"
                className="underline underline-offset-2"
                onClick={() => {
                  try {
                    localStorage.setItem(OFF_KEY, allOff ? "0" : "1");
                  } catch {
                    /* ignore */
                  }
                  setAllOff(!allOff);
                  setShown((s) => s.filter((x) => x.personal));
                }}
              >
                みんなへの知らせを出さない
              </button>
            ) : (
              <span />
            )}
            <button type="button" onClick={() => setShown((s) => s.filter((x) => x.id !== i.id))} aria-label="閉じる">
              ✕
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}
