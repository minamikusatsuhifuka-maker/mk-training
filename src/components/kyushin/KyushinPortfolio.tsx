"use client";

// 第155便: ポートフォリオの「🗓️ 休診日の取り組み」— 出勤の目的とふりかえり（休診日の画面で書いたものがそのまま出る・二重に入れない）
import { useEffect, useState } from "react";
import Link from "next/link";

type Rec = { dayId: string; date: string; reason: string; from: string; to: string; score: number; purpose: string; review: string; handover: string; likes: number };
const ICON = ["", "△ もう少し", "○ できた", "◎ よくできた"];

export function KyushinPortfolio({ userId = "me" }: { userId?: string }) {
  const [list, setList] = useState<Rec[] | null>(null);
  useEffect(() => {
    let alive = true;
    fetch(`/api/kyushin?records=${encodeURIComponent(userId)}`, { cache: "no-store", credentials: "same-origin" })
      .then((r) => (r.ok ? r.json() : { records: [] }))
      .then((j) => alive && setList(j.records ?? []))
      .catch(() => alive && setList([]));
    return () => {
      alive = false;
    };
  }, [userId]);
  if (!list || list.length === 0) return null;
  return (
    <section className="rounded-xl border border-gray-200 bg-white p-3" data-kyushin-portfolio>
      <div className="flex items-center gap-2">
        <p className="flex-1 text-sm font-semibold text-gray-900">🗓️ 休診日の取り組み（{list.length}回）</p>
        <Link href="/kyushin" className="text-xs text-teal-700 underline">
          休診日を開く
        </Link>
      </div>
      <ul className="mt-2 space-y-2">
        {list.slice(0, 8).map((r) => (
          <li key={r.dayId} className="rounded-lg bg-gray-50 px-3 py-2 text-sm">
            <p className="text-xs text-gray-500">
              {Number(r.date.slice(5, 7))}/{Number(r.date.slice(8, 10))} {r.reason} {r.from && `${r.from}〜${r.to}`} {ICON[r.score] ?? ""} {r.likes > 0 && `👍${r.likes}`}
            </p>
            {r.purpose && <p className="font-medium text-gray-900">目的：{r.purpose}</p>}
            {r.review && <p className="whitespace-pre-wrap text-gray-700">{r.review}</p>}
          </li>
        ))}
      </ul>
    </section>
  );
}
