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
          {/* 第117便: 飛んでいく絵も、ボタンと同じ折り紙の紙飛行機に */}
          <svg width="56" height="56" viewBox="0 0 48 48">
            <path d="M4 22 L44 6 L22 28 Z" fill="#F7EDE6" stroke="#D9C2B3" strokeWidth="0.8" strokeLinejoin="round" />
            <path d="M22 28 L44 6 L28 42 Z" fill="#EBD6CA" stroke="#D9C2B3" strokeWidth="0.8" strokeLinejoin="round" />
            <path d="M22 28 L28 42 L24 30 Z" fill="#D9B8A8" />
            <path d="M22 28 L44 6" stroke="#CDB09F" strokeWidth="0.7" />
            <circle cx="30" cy="16" r="1.1" fill="#E4A9A2" opacity="0.7" />
            <circle cx="34" cy="22" r="0.8" fill="#A9BFA6" opacity="0.7" />
          </svg>
          <span className="paper-plane-trail" />
        </div>
      ))}
    </div>
  );
}
