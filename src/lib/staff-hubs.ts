// 第109便: スタッフの画面も「入口は1つ」。同じまとまりの画面は上のタブで行き来し、左のメニューには代表の1つだけ出す。
// 画面やデータは消さない（タブ・棚から開ける）。
export type StaffHub = { id: string; title: string; tabs: { href: string; label: string }[] };

export const STAFF_HUBS: StaffHub[] = [
  {
    id: "oneonone",
    title: "🤝 1on1",
    tabs: [
      { href: "/one-on-one/booking", label: "① 予約する" },
      { href: "/one-on-one/presurvey", label: "② 事前アンケート" },
      { href: "/one-on-one", label: "③ 1on1ノート" },
      { href: "/one-on-one/calendar", label: "🗓 カレンダー" },
    ],
  },
  {
    id: "growth",
    title: "🧭 成長",
    tabs: [
      { href: "/michishirube", label: "🧭 道しるべ" },
      { href: "/growth-actions", label: "🌱 行動例" },
      { href: "/growth-builder", label: "🚀 ロードマップ" },
      { href: "/expert", label: "⭐ エキスパート" },
      { href: "/self-review", label: "📝 自己評価" },
      { href: "/hr", label: "🧭 人事制度" },
    ],
  },
];

/** 学びの棚（25項目を4つの棚に）。/learn に並べる */
export const LEARN_SHELVES: { id: string; title: string; desc: string; keys: string[] }[] = [
  { id: "clinical", title: "🩺 診療", desc: "薬剤・禁忌・相互作用・妊娠授乳・疾患", keys: ["/drugs", "/contraindications", "/interactions", "/pregnancy", "/age-restrictions", "/biologics", "/bioscore", "/diseases"] },
  { id: "beauty", title: "✨ 美容・カウンセリング", desc: "美容メニュー・スキンケア・カウンセリング", keys: ["/cosmetic", "/skincare", "/counseling", "/counselor"] },
  { id: "practice", title: "🎯 練習", desc: "症例・ロールプレイ・クイズ・学習の進み具合", keys: ["/case-study", "/roleplay", "/quiz", "/progress"] },
  { id: "docs", title: "📖 資料・マニュアル", desc: "資料庫・マニュアル・勉強会・知識ベース・格言", keys: ["/library", "library-manual", "/manual-drafts", "/benkyokai", "/knowledge", "/achievement", "/quotes"] },
];

/** 左のメニューに出さない項目（タブ・棚から開く） */
export const HIDDEN_IN_STAFF_NAV = new Set<string>([
  ...STAFF_HUBS.flatMap((h) => h.tabs.slice(1).map((t) => t.href)).filter((h) => h !== "/one-on-one"),
  "/one-on-one/booking",
  ...LEARN_SHELVES.flatMap((s) => s.keys),
  // 第109便: ありがとうカードは紙飛行機にまとめた（ホームの「✈️ 紙飛行機」から。みんなに見せるもの選べる）
  "/thanks",
]);

export function hubOf(pathname: string): StaffHub | null {
  return STAFF_HUBS.find((h) => h.tabs.some((t) => t.href === pathname)) ?? null;
}
export function shelfOf(pathname: string) {
  return LEARN_SHELVES.find((s) => s.keys.some((k) => k === pathname)) ?? null;
}
export function hideHubChildren<T extends { items: { key: string }[] }>(cats: T[]): T[] {
  return cats.map((c) => ({ ...c, items: c.items.filter((i) => !HIDDEN_IN_STAFF_NAV.has(i.key)) })).filter((c) => c.items.length > 0);
}
