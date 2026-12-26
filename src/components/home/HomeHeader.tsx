"use client";

// 第72便: ホームの見出し（いちばん上・コンパクト）
// 南草津皮フ科 STAFF PORTAL／理念／キャッチコピー（正式な言葉のまま）／日付・曜日・時間／時間帯のあいさつ
import { useEffect, useState } from "react";

const WEEK = ["日", "月", "火", "水", "木", "金", "土"];
function greetingOf(hour: number): string {
  if (hour < 10) return "おはようございます";
  if (hour < 17) return "こんにちは";
  return "おつかれさまです";
}

export function HomeHeader() {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    const tick = () => setNow(new Date());
    tick();
    const t = setInterval(tick, 30e3);
    return () => clearInterval(t);
  }, []);
  const jst = now ? new Date(now.toLocaleString("en-US", { timeZone: "Asia/Tokyo" })) : null;
  return (
    <div className="relative flex w-full flex-wrap items-end justify-between gap-x-4 gap-y-1">
      <div className="min-w-0">
        <p className="text-base font-bold text-gray-900">
          南草津皮フ科 <span className="tracking-widest">STAFF PORTAL</span>
        </p>
        <p className="text-xs text-gray-700">
          <span className="font-semibold">感謝、誠実、分かち愛</span>
          <span className="mx-1.5 text-gray-400">｜</span>変化を楽しむ最高のチーム医療
        </p>
      </div>
      {jst && (
        <div className="text-right" suppressHydrationWarning>
          <p className="text-lg font-bold leading-tight text-gray-900">
            {jst.getMonth() + 1}月{jst.getDate()}日（{WEEK[jst.getDay()]}）
            <span className="ml-2 tabular-nums">
              {jst.getHours()}:{String(jst.getMinutes()).padStart(2, "0")}
            </span>
          </p>
          <p className="text-xs text-gray-600">{greetingOf(jst.getHours())}</p>
        </div>
      )}
    </div>
  );
}
