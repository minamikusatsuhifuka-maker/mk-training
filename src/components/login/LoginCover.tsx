"use client";

// 第37便: 入り口の表紙（ログイン画面）
// 第78便: 左は「チワワの暮らし」の景色だけ（文字を重ねない）。名称・理念・日付・時間・天気・ひとことは右（LoginInfo）にまとめる
// - 景色・部屋・家具・眠る場所・眠る時間・天気・季節はホームと同じ（PortalScene）
// - ログイン前なので、予定・締切など院内の情報は出さない
import { useEffect, useState } from "react";
import { PortalDogCover } from "@/components/portal-dog/PortalDogCover";
import { DogFace } from "@/components/portal-dog/PortalDog";
import { dogDayOf } from "@/lib/portal-dog-days";
import { WeatherStrip } from "@/components/WeatherStrip";
import { XmasTree } from "@/components/home/GardenScene";
import { DOG_AWAKE_W, SLEEP_POS, SceneStage, stagePos, usePortalScene } from "@/components/home/PortalScene";
import { jstHour, phaseOf, type DayPhase } from "@/lib/day-phase";
import { isSleepHour } from "@/lib/mascot-care";

/** 表紙の写真（public/ からのパス）。null のあいだは写真なし */
export const COVER_PHOTO: string | null = null;

const WEEK = ["日", "月", "火", "水", "木", "金", "土"];

const COVER_LINE: Record<DayPhase, string> = {
  morning: "おはようございます！今日もよろしくね",
  day: "こんにちは！ログインして、今日のことを見てみよう",
  evening: "おつかれさまです！今日もありがとう",
  night: "今日も一日おつかれさまです。おやすみなさい……",
};
function greeting(phase: DayPhase): string {
  const day = dogDayOf(new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Tokyo" }));
  if (day) return day.line;
  return COVER_LINE[phase];
}

/** 1分ごとに時刻を進める */
function useNow(): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 60e3);
    return () => clearInterval(t);
  }, []);
  return now;
}

/** 左：チワワの暮らし（景色だけ） */
export function LoginCover() {
  const now = useNow();
  const ymd = now.toLocaleDateString("sv-SE", { timeZone: "Asia/Tokyo" });
  const asleep = isSleepHour(jstHour(now));
  const scene = usePortalScene(now, asleep);
  const [level, setLevel] = useState(9);
  useEffect(() => {
    const t = setTimeout(() => {
      try {
        const v = Number(localStorage.getItem("portal_garden_level"));
        if (v >= 1 && v <= 9) setLevel(v);
      } catch {
        /* 読めない端末は既定の庭 */
      }
    }, 0);
    return () => clearTimeout(t);
  }, []);

  if (COVER_PHOTO) {
    return (
      <div className="relative h-full w-full overflow-hidden" data-login-cover>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={COVER_PHOTO} alt="" className="absolute inset-0 h-full w-full object-cover" />
      </div>
    );
  }
  return (
    <div className="relative h-full min-h-[200px] w-full overflow-hidden" data-login-cover suppressHydrationWarning>
      <SceneStage scene={scene} level={level} tree={false}>
        {scene.season === "xmas" && !scene.indoor && <XmasTree style={{ right: "4%", bottom: "6%", height: "62%", width: "auto", aspectRatio: "120 / 130" }} />}
        <div style={asleep && scene.indoor ? SLEEP_POS : stagePos(96, 30, DOG_AWAKE_W)}>
          <PortalDogCover hat={dogDayOf(ymd)?.hat ?? null} asleep={asleep} fill />
        </div>
      </SceneStage>
    </div>
  );
}

/** 右：名称・理念・日付と時間・天気・チワワのひとこと */
export function LoginInfo() {
  const now = useNow();
  const ymd = now.toLocaleDateString("sv-SE", { timeZone: "Asia/Tokyo" });
  const dow = new Date(`${ymd}T12:00:00+09:00`).getUTCDay();
  const hm = now.toLocaleTimeString("ja-JP", { timeZone: "Asia/Tokyo", hour: "2-digit", minute: "2-digit" });
  const h = jstHour(now);
  const phase = phaseOf(h);
  return (
    <div className="space-y-3 text-[#38443E]" suppressHydrationWarning>
      <div>
        <p className="text-[13px] font-semibold tracking-wide text-[#5F6B64]">
          南草津皮フ科 <span className="tracking-[0.18em]">STAFF PORTAL</span>
        </p>
        <p className="mt-2 text-[15px] font-semibold">感謝、誠実、分かち愛</p>
        <p className="text-[13px] text-[#4A5650]">変化を楽しむ最高のチーム医療</p>
      </div>
      <p className="text-2xl font-bold tabular-nums" suppressHydrationWarning>
        {Number(ymd.slice(5, 7))}月{Number(ymd.slice(8, 10))}日（{WEEK[dow]}）<span className="ml-2 text-lg font-semibold text-[#4A5650]">{hm}</span>
      </p>
      <WeatherStrip variant="home" />
      <p className="flex items-start gap-2 rounded-xl border border-[#E3DED6] bg-[#FBF8F3] px-3 py-2 text-sm" suppressHydrationWarning>
        <DogFace size={26} mood={isSleepHour(h) ? "sleepy" : "idle"} />
        <span className="pt-0.5">{greeting(phase)}</span>
      </p>
    </div>
  );
}
