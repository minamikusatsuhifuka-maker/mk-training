"use client";

// 第167便: ポートフォリオの「🎭 担当した役割」— 役割の担当表から自動で出る（入れ直さない）
import { useEffect, useState } from "react";
import Link from "next/link";

type Item = { eventId: string; title: string; heldOn: string; role: string; done: number; total: number };

export function YakuwariPortfolio({ userId = "me" }: { userId?: string }) {
  const [list, setList] = useState<Item[] | null>(null);
  useEffect(() => {
    let alive = true;
    fetch(`/api/yakuwari?mine=${encodeURIComponent(userId)}`, { cache: "no-store", credentials: "same-origin" })
      .then((r) => (r.ok ? r.json() : { items: [] }))
      .then((j) => alive && setList(j.items ?? []))
      .catch(() => alive && setList([]));
    return () => {
      alive = false;
    };
  }, [userId]);
  if (!list || list.length === 0) return null;
  return (
    <section className="rounded-xl border border-gray-200 bg-white p-3" data-yakuwari-portfolio>
      <div className="flex items-center gap-2">
        <p className="flex-1 text-sm font-semibold text-gray-900">🎭 担当した役割</p>
        <Link href="/yakuwari" className="text-xs text-teal-700 underline">
          役割を開く
        </Link>
      </div>
      <ul className="mt-2 space-y-1.5">
        {list.slice(0, 12).map((r, i) => (
          <li key={i} className="rounded-lg bg-gray-50 px-3 py-2 text-sm">
            <span className="mr-2 text-xs text-gray-500">{r.heldOn ? `${Number(r.heldOn.slice(5, 7))}/${Number(r.heldOn.slice(8, 10))}` : ""}</span>
            <span className="text-gray-800">
              {r.title}：<b>{r.role}</b>
            </span>
            {r.total > 0 && <span className="ml-2 text-xs text-gray-500">やること {r.done}/{r.total}</span>}
          </li>
        ))}
      </ul>
    </section>
  );
}
