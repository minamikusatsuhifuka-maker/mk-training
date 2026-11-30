"use client";

// 第11便: 指名された事務長代行（管理者以外）にだけ、ホームに入口を出す
import { useEffect, useState } from "react";
import Link from "next/link";

export function DeputyHomeEntry() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    let alive = true;
    fetch("/api/staff-file/deputy?probe=1", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { ok?: boolean; isAdmin?: boolean } | null) => {
        if (alive && j?.ok && !j.isAdmin) setShow(true);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);
  if (!show) return null;
  return (
    <Link
      href="/deputy-notes"
      className="flex items-center justify-between gap-2 rounded-xl border border-slate-300 bg-white p-3 hover:bg-slate-50 min-h-[52px]"
    >
      <span className="text-sm font-bold text-gray-900">🗂 事務長代行の面談メモ・資料</span>
      <span className="text-xs text-teal-800 underline underline-offset-2">開く →</span>
    </Link>
  );
}
