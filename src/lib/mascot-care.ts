// 第34便: みんなのホームの当番マスコット —「みんなで育てる」お世話の状態（全員共通）
//
// 保存先: content_store `mascot_care`（書けるのはサーバーだけ・/api/mascot-care）。
// だれがおやつをあげたかは名前もIDも残さず、その日だけの印（ハッシュ）で「1人1日1回」を数える。
// おなか・きげんは時間がたつと少しずつ下がる（読むときに計算する）。月が替わると次の当番に交代して元気に戻る。
import { isDogSleeping } from "./dog-rhythm";

export const MASCOT_CARE_KEY = "mascot_care";

export type MascotCare = {
  ym: string; // 当番の月 YYYY-MM
  fullness: number; // おなか 0..100
  mood: number; // きげん 0..100
  updatedAt: string;
  lastCareAt: string; // 最後にだれかがお世話した時刻
  feedDay: string; // feeders を数えている日 YYYY-MM-DD（JST）
  feeders: string[]; // その日おやつをくれた人の印（ハッシュ・名前は残さない）
  feedTotal: number; // その月のおやつの合計
  petTotal: number; // その月のなでた合計（庭が育つのは1人1日1回まで）
  petters: string[]; // その日なでてくれた人の印（ハッシュ）
  /** 第92便: みんなの街（月をまたいで育つ）。前の月までにたまった分。今月の分は feedTotal・petTotal から足す */
  townCarry?: number;
};

const clamp = (n: number) => Math.max(0, Math.min(100, Math.round(n)));

export function freshCare(ym: string, now: Date): MascotCare {
  const iso = now.toISOString();
  return { ym, fullness: 70, mood: 70, updatedAt: iso, lastCareAt: iso, feedDay: "", feeders: [], feedTotal: 0, petTotal: 0, petters: [] };
}

export function normalizeCare(raw: unknown, ym: string, now: Date): MascotCare {
  if (!raw || typeof raw !== "object") return freshCare(ym, now);
  const o = raw as Record<string, unknown>;
  const num = (v: unknown, d: number) => (typeof v === "number" && Number.isFinite(v) ? v : d);
  // 第92便: 月が替わっても、街の育ち（前の月までの分）は引き継ぐ
  if (o.ym !== ym) return { ...freshCare(ym, now), townCarry: num(o.townCarry, 0) + monthPoints(num(o.feedTotal, 0), num(o.petTotal, 0)) };
  const s = (v: unknown, d: string) => (typeof v === "string" ? v : d);
  return {
    ym,
    fullness: clamp(num(o.fullness, 70)),
    mood: clamp(num(o.mood, 70)),
    updatedAt: s(o.updatedAt, now.toISOString()),
    lastCareAt: s(o.lastCareAt, now.toISOString()),
    feedDay: s(o.feedDay, ""),
    feeders: Array.isArray(o.feeders) ? o.feeders.filter((x): x is string => typeof x === "string").slice(0, 200) : [],
    feedTotal: num(o.feedTotal, 0),
    petTotal: num(o.petTotal, 0),
    petters: Array.isArray(o.petters) ? o.petters.filter((x): x is string => typeof x === "string").slice(0, 200) : [],
    townCarry: num(o.townCarry, 0),
  };
}

function monthPoints(feedTotal: number, petTotal: number): number {
  return Math.max(0, Math.round(feedTotal * 2 + petTotal));
}

/** 時間がたった分だけ、おなか・きげんを下げる（寝ている間はゆっくり） */
export function decayCare(c: MascotCare, now: Date): MascotCare {
  const h = Math.max(0, (now.getTime() - new Date(c.updatedAt).getTime()) / 3600000);
  if (h <= 0) return c;
  return { ...c, fullness: clamp(c.fullness - 2.5 * h), mood: clamp(c.mood - 1.2 * h), updatedAt: now.toISOString() };
}

export function jstHour(now: Date): number {
  return Number(now.toLocaleString("en-US", { timeZone: "Asia/Tokyo", hour: "numeric", hourCycle: "h23" }));
}

export type MascotMood = "sleep" | "sulky" | "hungry" | "happy" | "normal";

/** 第77便→第86便: 眠る時間はチワワの生活リズム（dog-rhythm）に一本化：お昼寝12:00〜13:30・夜21:00〜6:00 */
export function isSleepHour(hour: number): boolean {
  return hour === 12 || hour >= 21 || hour < 6;
}

/** 画面に出す様子（第86便: お昼寝12:00〜13:30と夜21:00〜6:00は寝る／24時間だれもお世話しない・きげんが低いとすねる） */
export function mascotMoodOf(c: MascotCare, now: Date): MascotMood {
  if (isDogSleeping(now)) return "sleep";
  const sinceCare = (now.getTime() - new Date(c.lastCareAt).getTime()) / 3600000;
  if (sinceCare > 24 || c.mood < 25) return "sulky";
  if (c.fullness < 30) return "hungry";
  if (c.mood >= 70 && c.fullness >= 50) return "happy";
  return "normal";
}

/** 0..100 を ●○ の5段に */
export function dots(n: number): string {
  const k = Math.max(0, Math.min(5, Math.round(n / 20)));
  return "●".repeat(k) + "○".repeat(5 - k);
}


// 第35便: みんなで育てる庭（その月の当番と育てる。月が変わると新しい庭）
// おやつ1回＝2、なでる（1人1日1回まで数える）＝1。たまるほど芝生が広がり、花・木・家がふえる。
// 第92便: 「みんなの街」。月をまたいで育つ（townCarry）。景色の絵は Lv.9 まで、そこから先は数字だけ伸びる
export const GARDEN_STEPS = [0, 15, 40, 80, 140, 220, 320, 450, 600, 800, 1050, 1350, 1700, 2100, 2600, 3200];
export const SCENE_MAX_LEVEL = 9;

export function gardenOf(c: Pick<MascotCare, "feedTotal" | "petTotal"> & { townCarry?: number }): { level: number; points: number; next: number | null } {
  const points = Math.max(0, Math.round(c.feedTotal * 2 + c.petTotal + (c.townCarry ?? 0)));
  let level = 1;
  for (let i = 0; i < GARDEN_STEPS.length; i++) if (points >= GARDEN_STEPS[i]) level = i + 1;
  const next = level < GARDEN_STEPS.length ? GARDEN_STEPS[level] - points : null;
  return { level, points, next };
}
