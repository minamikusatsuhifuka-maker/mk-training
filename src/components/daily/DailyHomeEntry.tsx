"use client";

// 第160便: ホームの「今日やること」に「📝 今日の記録」を出す（まだ書いていない日だけ・前回の「明日やること」も添える）
import { useEffect, useState } from "react";
import Link from "next/link";

export function DailyHomeEntry() {
  const [s, setS] = useState<{ needToday: boolean; tomorrow: string } | null>(null);
  useEffect(() => {
    let alive = true;
    fetch("/api/daily?summary=1", { cache: "no-store", credentials: "same-origin" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => alive && j && setS({ needToday: !!j.needToday, tomorrow: String(j.tomorrow ?? "") }))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);
  if (!s || (!s.needToday && !s.tomorrow)) return null;
  return (
    <Link href="/daily" className="mt-2 flex items-center gap-3 rounded-xl border border-gray-100 bg-white p-3 transition-colors hover:bg-gray-50 active:bg-gray-100" data-daily-home>
      <div className="min-w-0 flex-1">
        {s.tomorrow && <p className="truncate text-sm font-medium text-gray-900">➡️ 前回決めたこと：{s.tomorrow.split("\n")[0]}</p>}
        {s.needToday && <p className={s.tomorrow ? "text-xs text-gray-600" : "truncate text-sm font-medium text-gray-900"}>📝 今日の記録（ひとことでOK）</p>}
      </div>
      <span className="text-gray-400">›</span>
    </Link>
  );
}
