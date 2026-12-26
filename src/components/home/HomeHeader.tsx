"use client";

// 第72便: ホームの見出し（いちばん上・コンパクト）
// 第74便: 名称はPCでは左のメニューの上、スマホでは画面上部の帯にあるので、ここには出さない（重複をなくす）
// 日付・曜日・時間／時間帯のあいさつ（朝・昼・夕方・夜）／本日の診療も、四方よしの精神で。／理念・キャッチコピー（正式な言葉のまま）
import { useEffect, useState } from "react";
import Link from "next/link";

import { GREETING, phaseOf } from "@/lib/day-phase";

const WEEK = ["日", "月", "火", "水", "木", "金", "土"];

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
    <div className="relative w-full pr-16">
      {/* 第75便: ポータルの使い方は右上の ❓ ヘルプへ */}
      <Link href="/guide" className="absolute right-0 top-0 inline-flex min-h-[36px] items-center gap-1 rounded-full border border-[#E3DED6] bg-white px-3 text-xs font-medium text-[#38443E] hover:border-[#789480]">
        ❓ ヘルプ
      </Link>
      {jst && (
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5" suppressHydrationWarning>
          <p className="text-xl font-bold leading-tight text-[#38443E]">
            {jst.getMonth() + 1}月{jst.getDate()}日（{WEEK[jst.getDay()]}）
            <span className="ml-2 tabular-nums">
              {jst.getHours()}:{String(jst.getMinutes()).padStart(2, "0")}
            </span>
          </p>
          <p className="text-base font-semibold text-[#38443E]">{GREETING[phaseOf(jst.getHours())]}</p>
          <p className="text-sm text-[#4A5650]">本日の診療も、四方よしの精神で。</p>
        </div>
      )}
      <p className="mt-0.5 text-xs text-[#4A5650]">
        <span className="font-semibold">感謝、誠実、分かち愛</span>
        <span className="mx-1.5 text-gray-400">｜</span>変化を楽しむ最高のチーム医療
      </p>
    </div>
  );
}
