"use client";

// 第37便: 入り口の表紙（ログイン画面の左側・スマホでは上）
// - 院長が送った写真（COVER_PHOTO）を大きく出す。まだ無いときは、やわらかい色の面に日付だけ
// - ポータルのシンボル（院長の愛犬がモデルのブラックタンチワワ）が添えて、ひとこと言う（ログイン前なので、予定・締切など院内の情報は出さない）
// 写真は public/ に置く（ログイン前でも見える必要があるため。院内の情報が写っていないものにする）
// 第50便: シンボル犬は全身で動く（PortalDog）。いつも同じ子
import { PortalDogCover } from "@/components/portal-dog/PortalDogCover";
import { dogDayOf } from "@/lib/portal-dog-days";
import { WeatherStrip } from "@/components/WeatherStrip";
// 第58便: 表紙にも季節の庭（写真が無いとき）とクリスマスツリー
import { GardenScene, XmasTree, gardenSeasonOf } from "@/components/home/GardenScene";
// 第74便: 表紙もホームと同じ時間帯・天気・室内（夜・雨・雪・寒い日は、あたたかいおうちの中）
import { IndoorScene } from "@/components/home/IndoorScene";
import { jstHour, phaseOf, type DayPhase } from "@/lib/day-phase";
import { skyKindOf, tempOf, useWeather } from "@/lib/use-weather";
import { useEffect, useState } from "react";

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
  // 第55便: 特別な日（クリスマス・お正月など）のあいさつ
  const day = dogDayOf(new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Tokyo" }));
  if (day) return day.line;
  return COVER_LINE[phase];
}

export function LoginCover() {
  const now = new Date();
  const ymd = now.toLocaleDateString("sv-SE", { timeZone: "Asia/Tokyo" });
  const dow = new Date(`${ymd}T12:00:00+09:00`).getUTCDay();
  const season = gardenSeasonOf(ymd);
  const phase = phaseOf(jstHour(now));
  const { weather } = useWeather();
  const sky = skyKindOf(weather);
  const temp = tempOf(weather);
  const cold = temp !== null && temp <= 6;
  const indoor = phase === "night" || sky === "rain" || sky === "snow" || cold;
  // ホームで覚えた庭の育ち具合（この端末で一度ホームを開いていれば同じ庭）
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

  return (
    <div className="relative h-full min-h-[220px] w-full overflow-hidden bg-[#EFF3EE]" data-login-cover suppressHydrationWarning>
      {!COVER_PHOTO &&
        (indoor ? (
          <IndoorScene phase={phase} sky={sky} season={season} cold={cold} lightsOut={jstHour(now) >= 21 || jstHour(now) < 5} />
        ) : (
          <GardenScene level={level} season={season} tree={false} phase={phase} sky={sky} />
        ))}
      {COVER_PHOTO && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={COVER_PHOTO} alt="" className="absolute inset-0 h-full w-full object-cover" />
      )}
      {COVER_PHOTO && <div className="absolute inset-0 bg-gradient-to-t from-black/45 via-black/5 to-transparent" aria-hidden="true" />}
      <div className={`absolute left-6 top-6 rounded-xl ${COVER_PHOTO ? "text-white" : phase === "night" && !indoor ? "text-white" : "bg-white/70 px-3 py-2 text-[#38443E]"}`}>
        <p className="text-sm font-semibold tracking-wide">南草津皮フ科 <span className="tracking-widest">STAFF PORTAL</span></p>
        <p className="mt-1 text-3xl font-bold" suppressHydrationWarning>
          {Number(ymd.slice(5, 7))}月{Number(ymd.slice(8, 10))}日（{WEEK[dow]}）
        </p>
        {/* 第70便: 理念とキャッチコピー（正式な言葉のまま） */}
        <p className="mt-3 text-base font-semibold">感謝、誠実、分かち愛</p>
        <p className="text-sm">変化を楽しむ最高のチーム医療</p>
        {/* 第71便: 草津市の天気・警報（公開情報だけ） */}
        <div className="mt-3 max-w-md">
          <WeatherStrip variant="cover" />
        </div>
      </div>
      {season === "xmas" && !indoor && <XmasTree style={{ right: "6%", bottom: 12, height: 190, width: 176 }} />}
      <div className="absolute bottom-5 left-5 right-5 flex items-end gap-3">
        <PortalDogCover hat={dogDayOf(ymd)?.hat ?? null} asleep={phase === "night"} />
        <p className="mb-3 max-w-[60%] rounded-xl bg-white/95 px-3 py-2 text-sm text-gray-800 shadow-sm" suppressHydrationWarning>
          {greeting(phase)}
        </p>
      </div>
    </div>
  );
}
