// 第72便→第73便: STAFF PORTAL の9つのカテゴリー（ホームのタイルと左のメニューの、ただ1つの正本）
// entries の文字列は、左のメニューの項目の key（ふつうはルート）。ext は外部リンク、soon は準備中
export type Soon = { soon: string };
export type Ext = { ext: string; label: string };
export type PortalEntry = string | Soon | Ext; // string = 左のメニューの行き先（href）

export const ALWAYS_ENTRIES: Record<string, string> = {
  "/profile": "👤 マイプロフィール",
  "/profile#needs-survey": "🌱 5つの基本的欲求サーベイ",
};

export const PORTAL_CATEGORIES: { id: string; icon: string; name: string; desc: string; tone: string; entries: PortalEntry[] }[] = [
  {
    id: "daily",
    icon: "📋",
    name: "日常業務",
    desc: "予定・タスク・締切・年間計画",
    tone: "bg-[#EFF3EE] border-[#CCD8CA]",
    entries: ["/calendar", "/tasks", "/doc-tasks", "/gantt", "/notices", "/news-history", "/messages", "/chorei", "/operations", "/reception", "/clerk", "/medical-fees", { soon: "休診時の段取り" }],
  },
  {
    id: "apps",
    icon: "🧩",
    name: "院内アプリ",
    desc: "チームボード・経費精算・申請など",
    tone: "bg-[#F3EEEA] border-[#DCCFC6]",
    entries: [{ soon: "チームボード" }, { soon: "経費精算" }, { soon: "各種申請" }, { soon: "ロッカー・下駄箱の抽選" }, { soon: "院内アプリの登録（管理画面から足せるようにします）" }],
  },
  {
    id: "growth",
    icon: "🌱",
    name: "人材育成",
    desc: "ポートフォリオ・1on1・サーベイ・目標",
    tone: "bg-[#EEF2EC] border-[#C9D6C4]",
    entries: [
      "/my-growth",
      "/one-on-one",
      "/one-on-one/presurvey",
      "/one-on-one/booking",
      "/one-on-one/calendar",
      "/profile#needs-survey",
      "/self-review",
      "/michishirube",
      "/growth-actions",
      "/growth-builder",
      "/expert",
      "/hr",
      "/staff-growth",
      "/admin/people-training",
      "/admin/people-training/guide",
    ],
  },
  {
    id: "research",
    icon: "📰",
    name: "リサーチ",
    desc: "毎朝8時のA.I.R.タイムズ",
    tone: "bg-[#F1EFF4] border-[#D6D0DE]",
    entries: [{ soon: "A.I.R.タイムズ（毎朝8時のリサーチ・全スタッフ／院長／医師／幹部）" }, { soon: "過去の記事" }],
  },
  {
    id: "learn",
    icon: "📚",
    name: "学び",
    desc: "薬剤・禁忌・施術・研修資料・アチーブメント",
    tone: "bg-[#F4F0E8] border-[#E0D6C3]",
    entries: [
      "ai-incho",
      "/ai-chat",
      "/drugs",
      "/contraindications",
      "/interactions",
      "/pregnancy",
      "/age-restrictions",
      "/biologics",
      "/bioscore",
      "/diseases",
      "/cosmetic",
      "/skincare",
      "/counseling",
      "/counselor",
      "/case-study",
      "/roleplay",
      "/quiz",
      "/progress",
      "/library",
      "library-manual",
      "/manual-drafts",
      "/benkyokai",
      "/knowledge",
      "/achievement",
      "/quotes",
    ],
  },
  {
    id: "safety",
    icon: "🛡",
    name: "安全管理",
    desc: "気象・防災・ヒヤリハット・診療状況",
    tone: "bg-[#F5EDEC] border-[#E2CDCA]",
    entries: [
      "/hiyari-report",
      { ext: "https://www.jma.go.jp/bosai/warning/#area_type=class20s&area_code=2520200&lang=ja", label: "⚠️ 草津市の警報・注意報（気象庁）" },
      { ext: "https://www.city.kusatsu.shiga.jp/", label: "🏠 草津市の避難情報（草津市）" },
      { soon: "診療状況・緊急連絡（確認済みボタンつき）" },
    ],
  },
  {
    id: "plaza",
    icon: "💌",
    name: "みんなの広場",
    desc: "ありがとう・紙飛行機・気づき・イベント",
    tone: "bg-[#F6EEF0] border-[#E4CFD4]",
    entries: ["/thanks", "/kizuki", "/events", "/members"],
  },
  {
    id: "links",
    icon: "🔗",
    name: "外部連携",
    desc: "Googleカレンダー・Chatworkなど",
    tone: "bg-[#ECF0F3] border-[#CBD5DC]",
    entries: [
      "/calendar",
      { ext: "https://www.chatwork.com/", label: "💬 Chatworkを開く" },
      { soon: "Google Drive・フォーム・スプレッドシートの入口" },
    ],
  },
  {
    id: "history",
    icon: "🏛",
    name: "歴史と未来",
    desc: "理念・院長の想い・当院の歩み・ビジョン",
    tone: "bg-[#F2F0EA] border-[#DAD5C8]",
    entries: ["/philosophy", "/ayumi", "/goals", "/corporate-book", { soon: "美容棟・未来のビジョン" }],
  },
];


/** 左のメニューのいちばん上に固定する共通の項目（ホーム・お知らせ・連絡・予定） */
export const NAV_HOME_KEYS = ["/", "/notices", "/messages", "/calendar", "/onboarding"];

/** 左のメニューでの所属（ホーム固定 → 9カテゴリーの最初に出てくるところ → 見つからなければ fallback） */
export function navCategoryOf(key: string, fallback: string): string {
  if (NAV_HOME_KEYS.includes(key)) return "home";
  for (const c of PORTAL_CATEGORIES) if (c.entries.some((e) => e === key)) return c.id;
  return fallback;
}

/** 左のメニューでの並び順（カテゴリーの順 → カテゴリーの中の順） */
export function navRankOf(key: string): number {
  const h = NAV_HOME_KEYS.indexOf(key);
  if (h >= 0) return h;
  for (let ci = 0; ci < PORTAL_CATEGORIES.length; ci++) {
    const i = PORTAL_CATEGORIES[ci].entries.findIndex((e) => e === key);
    if (i >= 0) return (ci + 1) * 1000 + i;
  }
  return 99000;
}
