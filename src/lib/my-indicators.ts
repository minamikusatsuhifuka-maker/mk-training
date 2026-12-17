// 第34便: わたしの画面の指標（本人だけ・private_store）
// - goal_checks / <YYYY-MM> : { weeks: ["2026-12-14", ...] }（今週やった✓。週は月曜はじまりの日付で数える）
// - activity_days / "me"     : { days: ["2026-12-17", ...] }（記録した日。続けて記録した日数に使う）
// 数字は本人を励ますためだけ。評価・ランキングには使わない。
import { getRecord, upsertRecord } from "@/lib/private-store-client";
import { jstTodayYmd } from "@/lib/library";

function ymdOf(d: Date): string {
  return d.toLocaleDateString("sv-SE", { timeZone: "Asia/Tokyo" });
}

/** その日をふくむ週の月曜日 */
export function weekMonday(ymd: string): string {
  // JST の正午で曜日を取る（月=0）
  const jstDow = (new Date(`${ymd}T12:00:00+09:00`).getUTCDay() + 6) % 7;
  const m = new Date(new Date(`${ymd}T12:00:00+09:00`).getTime() - jstDow * 86400000);
  return ymdOf(m);
}

/** その月にかかる週（月曜の日付）の一覧。月の中に月曜がある週だけ数える */
export function weeksOfMonth(ym: string): string[] {
  const [y, m] = ym.split("-").map(Number);
  const out: string[] = [];
  for (let day = 1; day <= 31; day++) {
    const d = new Date(Date.UTC(y, m - 1, day, 3));
    if (d.getUTCMonth() !== m - 1) break;
    if (d.getUTCDay() === 1) out.push(`${ym}-${String(day).padStart(2, "0")}`);
  }
  return out;
}

export async function loadWeekChecks(ym: string): Promise<string[]> {
  const rec = await getRecord<{ weeks?: string[] }>("goal_checks", ym).catch(() => null);
  return Array.isArray(rec?.data?.weeks) ? rec!.data!.weeks!.filter((w) => typeof w === "string") : [];
}

export async function saveWeekChecks(ym: string, weeks: string[]): Promise<void> {
  await upsertRecord("goal_checks", ym, { weeks: Array.from(new Set(weeks)).sort() });
}

export async function loadActivityDays(): Promise<string[]> {
  const rec = await getRecord<{ days?: string[] }>("activity_days", "me").catch(() => null);
  return Array.isArray(rec?.data?.days) ? rec!.data!.days!.filter((d) => typeof d === "string") : [];
}

/** 今日を「記録した日」に入れる（学び・ふりかえり・今週やった✓を保存したとき）。直近90日だけ持つ */
export async function markActivityToday(): Promise<void> {
  try {
    const today = jstTodayYmd();
    const days = await loadActivityDays();
    if (days.includes(today)) return;
    const next = [...days, today].sort().slice(-90);
    await upsertRecord("activity_days", "me", { days: next });
    window.dispatchEvent(new Event("mk-activity"));
  } catch {
    /* 記録できなくても、本来の保存はそのまま */
  }
}

/** 続けて記録した日数（今日か昨日まで続いている分） */
export function streakOf(days: string[], today: string): number {
  const set = new Set(days);
  const prev = (ymd: string) => ymdOf(new Date(new Date(`${ymd}T12:00:00+09:00`).getTime() - 86400000));
  let cur = set.has(today) ? today : prev(today);
  let n = 0;
  while (set.has(cur)) {
    n++;
    cur = prev(cur);
  }
  return n;
}
