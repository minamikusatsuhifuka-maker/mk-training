// 第74便: 日本時間の時間帯（朝・昼・夕方・夜）とあいさつ。表紙・ホーム・庭で同じものを使う
export type DayPhase = "morning" | "day" | "evening" | "night";

export function jstHour(d: Date = new Date()): number {
  return Number(d.toLocaleString("en-US", { timeZone: "Asia/Tokyo", hour: "numeric", hourCycle: "h23" }));
}

/** 朝 5〜9時台／昼 10〜15時台／夕方 16〜18時台／夜 19〜4時台 */
export function phaseOf(hour: number): DayPhase {
  if (hour >= 5 && hour < 10) return "morning";
  if (hour >= 10 && hour < 16) return "day";
  if (hour >= 16 && hour < 19) return "evening";
  return "night";
}

export const GREETING: Record<DayPhase, string> = {
  morning: "おはようございます",
  day: "こんにちは",
  evening: "おつかれさまです",
  night: "今日も一日おつかれさまです",
};
