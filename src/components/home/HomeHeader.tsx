"use client";

// 第72便: ホームの見出し（いちばん上・コンパクト）
// 第74便: 名称はPCでは左のメニューの上、スマホでは画面上部の帯にあるので、ここには出さない（重複をなくす）
// 日付・曜日・時間／時間帯のあいさつ（朝・昼・夕方・夜）／本日の診療も、四方よしの精神で。／理念・キャッチコピー（正式な言葉のまま）
import { useEffect, useState } from "react";

import { GREETING, phaseOf } from "@/lib/day-phase";
import { TodayQuote } from "@/components/home/TodayQuote";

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
  // 第85便: 軸は理念とキャッチコピー。日付・時刻・あいさつは小さく1行、今日の格言は日々の学びとして1行
  // 「本日の診療も、四方よしの精神で。」は毎日の固定表示から外し、理念・院長の想いのページで意味と背景を伝える
  return (
    <div className="relative min-w-0 flex-1">
      {jst && (
        <p className="text-[13px] text-[#4F5A54]" suppressHydrationWarning>
          <span className="tabular-nums">
            {jst.getMonth() + 1}月{jst.getDate()}日（{WEEK[jst.getDay()]}） {jst.getHours()}:{String(jst.getMinutes()).padStart(2, "0")}
          </span>
          <span className="ml-2">{GREETING[phaseOf(jst.getHours())]}</span>
        </p>
      )}
      <p className="mt-0.5 text-lg font-bold leading-snug tracking-wide text-[#2F3A34]">感謝、誠実、分かち愛</p>
      <p className="text-[13px] font-medium tracking-wide text-[#56705A]">変化を楽しむ最高のチーム医療</p>
      <TodayQuote />
    </div>
  );
}
