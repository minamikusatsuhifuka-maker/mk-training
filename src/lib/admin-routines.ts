// 第91便: 管理業務の定期化（毎日・毎週・月初・月末・随時の確認項目）
// 保存先 content_store "admin_routines"（管理者だけが読み書き）。チェックは「その期間に済んだか」だけを持つ。
export const ADMIN_ROUTINES_KEY = "admin_routines";

export type RoutineFreq = "daily" | "weekly" | "month-start" | "month-end" | "anytime";
export const FREQ_LABEL: Record<RoutineFreq, string> = {
  daily: "毎日",
  weekly: "毎週",
  "month-start": "月初",
  "month-end": "月末",
  anytime: "随時",
};
export const FREQS = Object.keys(FREQ_LABEL) as RoutineFreq[];

export type RoutineItem = { id: string; title: string; freq: RoutineFreq; owner?: string; href?: string; dueDay?: number };
export type RoutineData = { items: RoutineItem[]; done: Record<string, string> };

const d = (id: string, freq: RoutineFreq, title: string, href?: string): RoutineItem => ({ id, freq, title, href });
export const DEFAULT_ROUTINES: RoutineItem[] = [
  d("d-approve", "daily", "承認・返信を確かめる", "/admin"),
  d("d-task", "daily", "タスクと締切を確かめる", "/tasks"),
  d("d-notice", "daily", "お知らせ・緊急の連絡を確かめる", "/notices"),
  d("w-duty", "weekly", "担当業務の進み具合を見る", "/admin/role-board"),
  d("w-mtg", "weekly", "面談・研修・チーム活動を確かめる", "/admin/staff-members"),
  d("w-next", "weekly", "翌週の予定を確かめる", "/calendar"),
  d("ms-goal", "month-start", "クリニック目標・個人目標を確かめる"),
  d("ms-plan", "month-start", "年間計画・研修計画を確かめる"),
  d("me-review", "month-end", "個人の振り返り・育成状況を見る", "/admin/staff-members"),
  d("me-kpi", "month-end", "KPI・経営実績を確かめる"),
  d("me-kaizen", "month-end", "業務改善を話し合う"),
  d("a-hr", "anytime", "入退職・産休育休・書類・資格", "/admin/staff-members"),
  d("a-perm", "anytime", "権限・各種設定の見直し"),
];

const ymd = (dt: Date) => dt.toLocaleDateString("sv-SE", { timeZone: "Asia/Tokyo" });

/** その項目の「いまの期間」の印。同じ印なら済み。月初・月末は表示する期間の外なら null */
export function periodOf(freq: RoutineFreq, now: Date): string | null {
  const t = ymd(now);
  const y = Number(t.slice(0, 4));
  const m = Number(t.slice(5, 7));
  const day = Number(t.slice(8, 10));
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  if (freq === "daily") return t;
  if (freq === "weekly") {
    const jstDow = new Date(`${t}T12:00:00+09:00`).getUTCDay(); // JST 正午は UTC でも同じ日付
    const back = (jstDow + 6) % 7; // 月曜はじまり
    const mon = new Date(`${t}T12:00:00+09:00`);
    mon.setUTCDate(mon.getUTCDate() - back);
    return `w${ymd(mon)}`;
  }
  if (freq === "month-start") return day <= 7 ? `ms${t.slice(0, 7)}` : null;
  if (freq === "month-end") return day > last - 7 ? `me${t.slice(0, 7)}` : null;
  return `a${t.slice(0, 7)}`;
}

export function normalizeRoutines(raw: unknown): RoutineData {
  const r = (raw && typeof raw === "object" ? raw : {}) as Partial<RoutineData>;
  const items = Array.isArray(r.items)
    ? r.items
        .filter((i): i is RoutineItem => !!i && typeof i.id === "string" && typeof i.title === "string" && FREQS.includes(i.freq))
        .slice(0, 80)
        .map((i) => ({
          id: i.id.slice(0, 40),
          title: i.title.slice(0, 80),
          freq: i.freq,
          owner: typeof i.owner === "string" ? i.owner.slice(0, 30) : undefined,
          href: typeof i.href === "string" && i.href.startsWith("/") ? i.href.slice(0, 120) : undefined,
        }))
    : DEFAULT_ROUTINES;
  const done: Record<string, string> = {};
  if (r.done && typeof r.done === "object") for (const [k, v] of Object.entries(r.done)) if (typeof v === "string") done[k.slice(0, 40)] = v.slice(0, 20);
  return { items, done };
}
