"use client";

// 第70便: 紙飛行機 — ありがとう・連絡を送ったとき、紙飛行機が画面を飛んで届く（楽しさのため・業務の邪魔はしない）
// - flyPaperPlane() を呼ぶと1回だけ飛ぶ（1.6秒）。画面の操作はさえぎらない（pointer-events: none）
// - 動きを控える設定の端末では飛ばさない
import { useEffect, useState } from "react";

const EVT = "portal:paper-plane";

export function flyPaperPlane(): void {
  if (typeof window === "undefined") return;
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
  window.dispatchEvent(new Event(EVT));
}

export function PaperPlaneLayer() {
  const [flights, setFlights] = useState<number[]>([]);
  useEffect(() => {
    const on = () => {
      const id = Date.now() + Math.random();
      setFlights((f) => [...f.slice(-2), id]);
      setTimeout(() => setFlights((f) => f.filter((x) => x !== id)), 1800);
    };
    window.addEventListener(EVT, on);
    return () => window.removeEventListener(EVT, on);
  }, []);
  if (flights.length === 0) return null;
  return (
    <div className="pointer-events-none fixed inset-0 z-[70] overflow-hidden" aria-hidden="true">
      {flights.map((id) => (
        <div key={id} className="paper-plane-flight absolute left-0 top-0">
          <svg width="56" height="56" viewBox="0 0 64 64">
            <path d="M4 30 L60 6 L40 58 L30 38 Z" fill="#FFFFFF" stroke="#5F735D" strokeWidth="2.5" strokeLinejoin="round" />
            <path d="M30 38 L60 6 L22 33 Z" fill="#DCE6DA" stroke="#5F735D" strokeWidth="2" strokeLinejoin="round" />
            <path d="M30 38 L28 50 L36 44" fill="#C8D6C5" stroke="#5F735D" strokeWidth="2" strokeLinejoin="round" />
          </svg>
          <span className="paper-plane-trail" />
        </div>
      ))}
    </div>
  );
}
