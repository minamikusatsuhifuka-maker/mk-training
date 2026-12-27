// 第88便: AIの利用の記録と、予算・上限の判定（サーバー専用）
// - すべてのAI呼び出し（Gemini）のトークン数から、月ごと・機能ごとの概算金額を記録する（だれが何を聞いたかは記録しない）
// - 新しい機能（AIアシスタント・A.I.R.通信）は、開始/停止・利用対象者・機能の上限・AI全体の予算をサーバー側で確かめてから呼ぶ
// - 既存の機能は記録だけ（「予算に達したら既存の機能も止める」にしたときだけ止める）
import type { User } from "@supabase/supabase-js";
import { serverGetContentRow, serverPutContentRow } from "@/lib/content-store-server";
import { isAdminUser } from "@/lib/admin-role";
import { createSupabaseAdminClient } from "@/lib/supabase-admin";
import { isMailConfigured, portalOrigin, sendPortalMail } from "@/lib/mail-send";
import { AI_BUDGET_KEY, aiMeterKey, costYen, emptyRow, normalizeBudget, type AiBudgetSettings, type AiFeatureKey, type AiMeter } from "@/lib/ai-budget";

export const thisYm = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Tokyo" }).slice(0, 7);

export async function loadBudget(): Promise<AiBudgetSettings> {
  return normalizeBudget((await serverGetContentRow(AI_BUDGET_KEY).catch(() => null))?.data);
}
export async function loadMeter(ym = thisYm()): Promise<AiMeter> {
  const d = (await serverGetContentRow(aiMeterKey(ym)).catch(() => null))?.data as Partial<AiMeter> | undefined;
  return { total: { ...emptyRow(), ...(d?.total ?? {}) }, byFeature: d?.byFeature ?? {}, warnedAt: d?.warnedAt };
}

/** 1回分を記録する（失敗してもAIの結果は返す） */
export async function recordAiUsage(feature: string, usage: { inTok: number; outTok: number; ok: boolean }) {
  try {
    const [b, m] = await Promise.all([loadBudget(), loadMeter()]);
    const yen = usage.ok ? costYen(b, usage.inTok, usage.outTok) : 0;
    const add = (row: AiMeter["total"]) => ({
      ...row,
      calls: row.calls + (usage.ok ? 1 : 0),
      errors: row.errors + (usage.ok ? 0 : 1),
      inTok: row.inTok + usage.inTok,
      outTok: row.outTok + usage.outTok,
      yen: Math.round((row.yen + yen) * 100) / 100,
    });
    m.total = add(m.total);
    m.byFeature[feature] = add({ ...emptyRow(), ...(m.byFeature[feature] ?? {}) });
    // 予算の○％・100％を超えたら、管理者にメールで知らせる（月に1回ずつ）
    const pct = b.monthlyBudgetYen > 0 ? (m.total.yen / b.monthlyBudgetYen) * 100 : 0;
    let notify: "warn" | "limit" | null = null;
    if (pct >= 100 && !m.limitNotifiedAt) {
      m.limitNotifiedAt = new Date().toISOString();
      notify = "limit";
    } else if (pct >= b.warnPercent && !m.warnedAt) {
      m.warnedAt = new Date().toISOString();
      notify = "warn";
    }
    await serverPutContentRow(aiMeterKey(thisYm()), "admin", m);
    if (notify) await notifyAdmins(notify, m.total.yen, b);
  } catch {
    /* 記録できなくても止めない */
  }
}

/** 役に立った・減った時間（分）を記録する */
export async function recordAiFeedback(feature: string, minutes: number) {
  const m = await loadMeter();
  const row = { ...emptyRow(), ...(m.byFeature[feature] ?? {}) };
  row.helpful = (row.helpful ?? 0) + 1;
  row.minutesSaved = (row.minutesSaved ?? 0) + minutes;
  m.byFeature[feature] = row;
  m.total.helpful = (m.total.helpful ?? 0) + 1;
  m.total.minutesSaved = (m.total.minutesSaved ?? 0) + minutes;
  await serverPutContentRow(aiMeterKey(thisYm()), "admin", m);
}

/** 新しい機能を使ってよいか（使えない理由を返す。null＝使ってよい） */
export async function aiFeatureBlocked(feature: AiFeatureKey, user: User | null): Promise<string | null> {
  const [b, m] = await Promise.all([loadBudget(), loadMeter()]);
  const f = b.features[feature];
  if (!f.enabled) return "この機能は準備中です（院長・事務長が管理画面で開始すると使えます）";
  if (user && f.audience === "admins" && !isAdminUser(user)) return "この機能はいま試験運用中です（院長・事務長だけが使えます）";
  if ((m.byFeature[feature]?.yen ?? 0) >= f.monthlyLimitYen) return "今月の利用上限に達したため、来月まで止まっています";
  if (m.total.yen >= b.monthlyBudgetYen) return "AI全体の今月の予算に達したため、来月まで止まっています";
  return null;
}

/** 既存の機能：予算に達していて「既存の機能も止める」になっていれば止める */
export async function aiAllStopped(): Promise<boolean> {
  const [b, m] = await Promise.all([loadBudget(), loadMeter()]);
  return b.stopAllAtLimit && m.total.yen >= b.monthlyBudgetYen;
}

/** 管理者（院長・事務長）にメールで知らせる。メールの設定が無ければ何もしない（管理画面には表示される） */
async function notifyAdmins(kind: "warn" | "limit", yen: number, b: AiBudgetSettings) {
  if (!isMailConfigured()) return;
  try {
    const admin = createSupabaseAdminClient();
    const { data } = await admin.auth.admin.listUsers({ perPage: 200 });
    const to = (data?.users ?? []).filter((u) => isAdminUser(u) && u.email).map((u) => u.email as string);
    const subject = kind === "limit" ? "【STAFF PORTAL】AIの今月の予算に達しました" : `【STAFF PORTAL】AIの利用が今月の予算の${b.warnPercent}%を超えました`;
    const text = `今月のAIの利用（概算）：${Math.round(yen).toLocaleString("ja-JP")}円 ／ 予算 ${b.monthlyBudgetYen.toLocaleString("ja-JP")}円\n${
      kind === "limit" ? "AIアシスタントとA.I.R.通信は、来月まで自動で止まっています。" : "このまま使うと予算に近づきます。"
    }\n\n管理画面「✨ AIの管理」：${portalOrigin()}/admin/ai-hub`;
    for (const t of to) await sendPortalMail(t, subject, text);
  } catch {
    /* 知らせられなくても止めない */
  }
}
