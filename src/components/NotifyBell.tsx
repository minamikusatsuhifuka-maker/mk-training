"use client";

// 第77便: 画面右上の通知（未読の連絡の件数）。押すと連絡へ
import Link from "next/link";
import { useEffect, useState } from "react";

/** 第78便: 未読の連絡の件数（左のメニュー・スマホの上の帯で使う） */
export function useUnreadCount(): number {
  const [n, setN] = useState(0);
  useEffect(() => {
    let alive = true;
    const load = () =>
      fetch("/api/messages", { cache: "no-store", credentials: "same-origin" })
        .then((r) => (r.ok ? r.json() : null))
        .then((j: { threads?: { unread: number }[] } | null) => alive && setN((j?.threads ?? []).reduce((s, t) => s + (t.unread || 0), 0)))
        .catch(() => {});
    void load();
    const t = setInterval(load, 60e3);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, []);
  return n;
}

export function NotifyBell({ dark = false }: { dark?: boolean }) {
  const n = useUnreadCount();
  return (
    <Link
      href="/messages"
      aria-label={n > 0 ? `通知 未読${n}件` : "通知"}
      title={n > 0 ? `未読の連絡 ${n}件` : "通知（未読はありません）"}
      className={`relative inline-flex h-10 w-10 items-center justify-center rounded-full ${dark ? "text-white hover:bg-white/10" : "text-[#38443E] hover:bg-[#EEF2EC]"}`}
    >
      <span className="text-xl" aria-hidden="true">🔔</span>
      {n > 0 && (
        <span className="absolute -right-0.5 -top-0.5 min-w-[18px] rounded-full bg-[#C2574F] px-1 text-center text-[11px] font-bold leading-[18px] text-white">{n > 99 ? "99+" : n}</span>
      )}
    </Link>
  );
}
