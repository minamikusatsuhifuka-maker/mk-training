// 第35便: みんなのホームの「今日の予定」に出す予定の言葉（院長が決める）
// Googleカレンダーの予定のうち、題名か場所にこの言葉のどれかが入っている予定だけをホームに出す。
// 南草津皮フ科の予定・アチーブメント関連・経営関連を出し、それ以外（個人の用事など）は出さない。
export const HOME_CALENDAR_WORDS_KEY = "home_calendar_words";

export const DEFAULT_HOME_CALENDAR_WORDS = [
  "南草津",
  "皮フ科",
  "皮膚科",
  "クリニック",
  "院内",
  "朝礼",
  "休診",
  "診療",
  "研修",
  "勉強会",
  "会議",
  "ミーティング",
  "面談",
  "アチーブメント",
  "頂点への道",
  "選択理論",
  "経営",
  "理念",
  "税理士",
  "社労士",
];

export function normalizeWords(raw: unknown): string[] {
  const list = Array.isArray(raw) ? raw : typeof raw === "string" ? raw.split(/[\n,、，]/) : [];
  const out: string[] = [];
  for (const w of list) {
    if (typeof w !== "string") continue;
    const t = w.trim().slice(0, 30);
    if (t && !out.includes(t)) out.push(t);
    if (out.length >= 60) break;
  }
  return out;
}

export function matchesWords(text: string, words: string[]): boolean {
  const s = text.toLowerCase();
  return words.some((w) => s.includes(w.toLowerCase()));
}
