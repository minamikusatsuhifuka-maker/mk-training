"use client";

// 第160便: ポートフォリオの「💡 日々の学び・気づき」— 今日の記録の②がそのまま出る（入れ直さない。見せる範囲はそのまま守る）
import { useEffect, useState } from "react";
import Link from "next/link";

type Item = { date: string; learned: string; kyushin: boolean };

export function DailyPortfolio({ userId = "me" }: { userId?: string }) {
  const [list, setList] = useState<Item[] | null>(null);
  useEffect(() => {
    let alive = true;
    fetch(`/api/daily?learn=${encodeURIComponent(userId)}`, { cache: "no-store", credentials: "same-origin" })
      .then((r) => (r.ok ? r.json() : { items: [] }))
      .then((j) => alive && setList(j.items ?? []))
      .catch(() => alive && setList([]));
    return () => {
      alive = false;
    };
  }, [userId]);
  if (!list || list.length === 0) return null;
  return (
    <section className="rounded-xl border border-gray-200 bg-white p-3" data-daily-portfolio>
      <div className="flex items-center gap-2">
        <p className="flex-1 text-sm font-semibold text-gray-900">💡 日々の学び・気づき</p>
        <Link href="/daily" className="text-xs text-teal-700 underline">
          日々の取り組みを開く
        </Link>
      </div>
      <ul className="mt-2 space-y-1.5">
        {list.slice(0, 10).map((r) => (
          <li key={r.date} className="rounded-lg bg-gray-50 px-3 py-2 text-sm">
            <span className="mr-2 text-xs text-gray-500">
              {Number(r.date.slice(5, 7))}/{Number(r.date.slice(8, 10))}
              {r.kyushin && " 🗓️"}
            </span>
            <span className="whitespace-pre-wrap text-gray-800">{r.learned}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
