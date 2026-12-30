// 第160便: 📝 日々の取り組み（第1段：今日の記録＝日報）— 院長の決定 2026-12-30
// - 普段の出勤日も、一言でも記録できる（書くのは①だけでもよい）
// - 休診日に出勤した日は、目的・取り組み・実施結果・振り返り（と ◎○△）を必ず書く → 休診日の記録にもそのまま入る（入れ直さない）
// - 一度の入力で届く：②学び→ポートフォリオ／③共有→みんなの共有（第2段）／④明日→翌日の今日やること・（選べば）タスク／⑤引継ぎ→引継ぎ
//   💡改善したい→みんなの声／💐ありがとう→紙飛行機（それぞれの仕組みの決まりのまま）
// - 公開範囲：みんな（既定）／担当だけ／自分だけ。記録の数や文の長さは評価に使わない（ほかの人には数を出さない）
// 保存先：content_store の daily_log:<userId>（サーバー専用。読み書きは /api/daily だけ）

export const DAILY_PREFIX = "daily_log:";
export const dailyKey = (userId: string) => `${DAILY_PREFIX}${userId}`;
export const DAILY_FEATURE = "daily";

export type Visibility = "all" | "tanto" | "self";
export const VISIBILITIES: { id: Visibility; label: string; hint: string }[] = [
  { id: "all", label: "🌟 みんなに見せる", hint: "学びや気づきを分かち合う（おすすめ）" },
  { id: "tanto", label: "🔒 担当だけ", hint: "院長・担当にだけ" },
  { id: "self", label: "🙈 自分だけ", hint: "自分のメモ" },
];

export const QUICK_DID = ["予約の調整", "受付・会計", "在庫・発注", "施術・処置の介助", "施術練習", "マニュアル作り", "5S・清掃", "SNS・発信", "勉強会の準備", "新人さんのサポート"];

export type DailyEntry = {
  date: string; // YYYY-MM-DD（1日1件）
  did: string; // ① 今日やったこと（ひとことでよい）
  learned: string; // ② 学んだ・気づいた
  share: string; // ③ みんなに共有したい
  tomorrow: string; // ④ 明日やること
  handover: string; // ⑤ 引継ぎ
  visibility: Visibility;
  shareImportant: boolean; // 共有の重要度（投稿者が選ぶ・担当があとで変えられる）
  handoverDone: boolean;
  taskId: string; // ④をタスクにしたとき
  // 休診日に出勤した日だけ（必須）
  kyushinDayId: string;
  purpose: string; // 目的
  result: string; // 実施結果・成果
  review: string; // 振り返り
  score: number; // ◎3 ○2 △1
  from: string;
  to: string;
  likes: string[];
  at: string;
  updatedAt: string;
};
export type DailyLog = { entries: DailyEntry[] };

const s = (v: unknown, max = 1000) => (typeof v === "string" ? v.slice(0, max) : "");
const ymd = (v: unknown) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : "");
const hm = (v: unknown) => (typeof v === "string" && /^\d{2}:\d{2}/.test(v) ? v.slice(0, 5) : "");

export function normalizeEntry(v: unknown): DailyEntry | null {
  const o = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  const date = ymd(o.date);
  if (!date) return null;
  return {
    date,
    did: s(o.did, 2000),
    learned: s(o.learned, 2000),
    share: s(o.share, 2000),
    tomorrow: s(o.tomorrow, 1000),
    handover: s(o.handover, 1000),
    visibility: o.visibility === "tanto" || o.visibility === "self" ? o.visibility : "all",
    shareImportant: o.shareImportant === true,
    handoverDone: o.handoverDone === true,
    taskId: s(o.taskId, 60),
    kyushinDayId: s(o.kyushinDayId, 60),
    purpose: s(o.purpose, 300),
    result: s(o.result, 2000),
    review: s(o.review, 2000),
    score: [1, 2, 3].includes(Number(o.score)) ? Number(o.score) : 0,
    from: hm(o.from),
    to: hm(o.to),
    likes: (Array.isArray(o.likes) ? o.likes : []).filter((x): x is string => typeof x === "string").slice(0, 100),
    at: s(o.at, 40),
    updatedAt: s(o.updatedAt, 40),
  };
}

export function normalizeLog(v: unknown): DailyLog {
  const o = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  const entries = (Array.isArray(o.entries) ? o.entries : []).map(normalizeEntry).filter((e): e is DailyEntry => !!e);
  entries.sort((a, b) => b.date.localeCompare(a.date));
  return { entries: entries.slice(0, 800) };
}

export const isEmptyEntry = (e: Pick<DailyEntry, "did" | "learned" | "share" | "tomorrow" | "handover" | "result" | "review">) => ![e.did, e.learned, e.share, e.tomorrow, e.handover, e.result, e.review].some((x) => x.trim());

/** 見る人が、その記録を見られるか */
export function canSee(e: Pick<DailyEntry, "visibility">, ownerId: string, viewerId: string, viewerIsTanto: boolean): boolean {
  if (ownerId === viewerId) return true;
  if (e.visibility === "all") return true;
  if (e.visibility === "tanto") return viewerIsTanto;
  return false;
}
