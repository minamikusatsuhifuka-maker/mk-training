"use client";

// 第37便: 入り口の表紙（ログイン画面の左側・スマホでは上）
// - 院長が送った写真（COVER_PHOTO）を大きく出す。まだ無いときは、やわらかい色の面に日付だけ
// - 今月の当番マスコットが添えて、ひとこと言う（ログイン前なので、予定・締切など院内の情報は出さない）
// 写真は public/ に置く（ログイン前でも見える必要があるため。院内の情報が写っていないものにする）
import { CharacterSVG } from "@/components/CharacterNotification";
import { CHARACTER_CHOICES } from "@/lib/character-order";
import { autoMascotForYm, currentYm } from "@/lib/mascot-duty";

/** 表紙の写真（public/ からのパス）。null のあいだは写真なし */
export const COVER_PHOTO: string | null = null;

const WEEK = ["日", "月", "火", "水", "木", "金", "土"];

function greeting(): string {
  const h = Number(new Date().toLocaleString("en-US", { timeZone: "Asia/Tokyo", hour: "numeric", hourCycle: "h23" }));
  if (h < 10) return "おはようございます！今日もよろしくね";
  if (h < 17) return "こんにちは！ログインして、今日のことを見てみよう";
  return "おつかれさまです！今日もありがとう";
}

export function LoginCover() {
  const type = autoMascotForYm(currentYm());
  const name = CHARACTER_CHOICES.find((c) => c.type === type)?.label ?? "";
  const now = new Date();
  const ymd = now.toLocaleDateString("sv-SE", { timeZone: "Asia/Tokyo" });
  const dow = new Date(`${ymd}T12:00:00+09:00`).getUTCDay();

  return (
    <div className="relative h-full min-h-[220px] w-full overflow-hidden bg-[#EFF3EE]" data-login-cover suppressHydrationWarning>
      {COVER_PHOTO && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={COVER_PHOTO} alt="" className="absolute inset-0 h-full w-full object-cover" />
      )}
      {COVER_PHOTO && <div className="absolute inset-0 bg-gradient-to-t from-black/45 via-black/5 to-transparent" aria-hidden="true" />}
      <div className={`absolute left-6 top-6 ${COVER_PHOTO ? "text-white" : "text-[#3C4F3D]"}`}>
        <p className="text-sm font-semibold tracking-wide">南草津皮フ科 スタッフポータル</p>
        <p className="mt-1 text-3xl font-bold" suppressHydrationWarning>
          {Number(ymd.slice(5, 7))}月{Number(ymd.slice(8, 10))}日（{WEEK[dow]}）
        </p>
      </div>
      <div className="absolute bottom-5 left-5 right-5 flex items-end gap-3">
        <div className="shrink-0" style={{ animation: "mascotIdleBob 2.4s ease-in-out infinite" }}>
          <CharacterSVG type={type} size={88} />
        </div>
        <p className="mb-3 rounded-xl bg-white/95 px-3 py-2 text-sm text-gray-800 shadow-sm" suppressHydrationWarning>
          {name && <span className="mr-1 text-xs text-gray-500">{name}</span>}
          {greeting()}
        </p>
      </div>
    </div>
  );
}
