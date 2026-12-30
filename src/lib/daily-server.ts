// 第160便: 日々の取り組みの読み書き（サーバー専用）
import { serverGetContentRow, serverGetContentRowsByPrefix, serverPutContentRow } from "@/lib/content-store-server";
import { DAILY_PREFIX, dailyKey, normalizeLog, type DailyEntry, type DailyLog } from "@/lib/daily";
import { KYUSHIN_KEY, normalizePlan, type KyushinPlan } from "@/lib/kyushin";

export async function loadDailyLog(userId: string): Promise<DailyLog> {
  const row = await serverGetContentRow(dailyKey(userId)).catch(() => null);
  return normalizeLog(row?.data ?? null);
}

export async function saveDailyLog(userId: string, log: DailyLog, by: string): Promise<boolean> {
  return serverPutContentRow(dailyKey(userId), "admin", normalizeLog(log), by);
}

/** みんなの記録（全員分）。userId → 記録 */
export async function loadAllDailyLogs(): Promise<Map<string, DailyLog>> {
  const rows = await serverGetContentRowsByPrefix(DAILY_PREFIX).catch(() => []);
  const out = new Map<string, DailyLog>();
  for (const r of rows) out.set(r.id.slice(DAILY_PREFIX.length), normalizeLog(r.data));
  return out;
}

export async function loadKyushinPlan(): Promise<KyushinPlan> {
  const row = await serverGetContentRow(KYUSHIN_KEY).catch(() => null);
  return normalizePlan(row?.data ?? null);
}

/** 日報の1件を足す・直す（同じ日は上書き。いいねは残す） */
export async function upsertDailyEntry(userId: string, entry: DailyEntry, by: string): Promise<DailyLog | null> {
  const log = await loadDailyLog(userId);
  const old = log.entries.find((e) => e.date === entry.date);
  const next = { ...entry, likes: old?.likes ?? entry.likes, at: old?.at || entry.at, taskId: entry.taskId || old?.taskId || "" };
  log.entries = [next, ...log.entries.filter((e) => e.date !== entry.date)];
  return (await saveDailyLog(userId, log, by)) ? normalizeLog(log) : null;
}
