// 第109便: スタッフの画面も「入口は1つ」。同じまとまりの画面は上のタブで行き来し、左のメニューには代表の1つだけ出す。
// 画面やデータは消さない（タブ・棚から開ける）。
export type StaffHub = { id: string; title: string; tabs: { href: string; label: string }[] };

export const STAFF_HUBS: StaffHub[] = [
  {
    // 第114便: 「めざす姿（目標）」と「そのための取り組み（年間計画）」はつながった2段。上のタブで行き来する（どちらの入口も残す）
    id: "goals",
    title: "🎯 目標と年間計画",
    tabs: [
      { href: "/goals", label: "🎯 クリニックの目標（めざす姿）" },
      { href: "/gantt", label: "🏁 年間計画（目標に向けた取り組み）" },
    ],
  },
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
  { id: "beauty", title: "💬 美容・カウンセリング", desc: "美容メニュー・スキンケア・カウンセリング", keys: ["/cosmetic", "/skincare", "/counseling", "/counselor"] },
  { id: "practice", title: "🎯 練習", desc: "症例・ロールプレイ・クイズ・学習の進み具合", keys: ["/case-study", "/roleplay", "/quiz", "/progress"] },
  // 第113便: フロント・バックオフィス・算定は「毎日の仕事の道具」（日常業務）であり「学ぶもの」でもある。同じ画面を両方から開く（コピーは作らない）
  { id: "work", title: "🏢 業務の手引き", desc: "フロント業務・診療クラークの手順、算定・点数表、マニュアル・勉強会の資料（スライドもここから）", keys: ["/reception", "/clerk", "/medical-fees", "library-manual", "/benkyokai", "/manual-drafts"] },
  { id: "docs", title: "📖 資料・知識", desc: "資料庫・知識ベース・アチーブメント・格言", keys: ["/library", "/knowledge", "/achievement", "/quotes"] },
];
/** 棚にも並べるが、左のメニュー（日常業務）にも残すもの（毎日使う道具） */
const KEEP_IN_NAV = new Set(["/reception", "/clerk", "/medical-fees"]);

/** 左のメニューに出さない項目（タブ・棚から開く） */
export const HIDDEN_IN_STAFF_NAV = new Set<string>([
  ...STAFF_HUBS.filter((h) => h.id !== "goals").flatMap((h) => h.tabs.slice(1).map((t) => t.href)).filter((h) => h !== "/one-on-one"),
  "/one-on-one/booking",
  ...LEARN_SHELVES.flatMap((s) => s.keys).filter((k) => !KEEP_IN_NAV.has(k)),
  // 第109便: ありがとうカードは紙飛行機にまとめた（ホームの「✈️ 紙飛行機」から。みんなに見せるもの選べる）
  "/thanks",
  // 第148便: AIは「🤖 AI院長」ひとつから（係の画面は残す）。休暇の申請は freee人事労務へ
  "/assistant",
  "/ai-chat",
  "ai-incho",
  "/requests",
]);

export function hubOf(pathname: string): StaffHub | null {
  return STAFF_HUBS.find((h) => h.tabs.some((t) => t.href === pathname)) ?? null;
}
export function shelfOf(pathname: string) {
  // 日常業務にも残す画面では、学びの棚のタブは出さない（日常業務から来た人が迷わないように）
  if (KEEP_IN_NAV.has(pathname)) return null;
  return LEARN_SHELVES.find((s) => s.keys.some((k) => k === pathname)) ?? null;
}
export function hideHubChildren<T extends { items: { key: string }[] }>(cats: T[]): T[] {
  return cats.map((c) => ({ ...c, items: c.items.filter((i) => !HIDDEN_IN_STAFF_NAV.has(i.key)) })).filter((c) => c.items.length > 0);
}
