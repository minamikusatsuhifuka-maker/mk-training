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
    desc: "予定・タスク",
    tone: "bg-[#EFF3EE] border-[#CCD8CA]",
    entries: ["/daily", "/calendar", "/tasks", "/projects", "/doc-tasks", "/gantt", "/notices", "/news-history", "/messages", "/chorei", "/operations", "/reception", "/clerk", "/medical-fees"],
    // 第151便: 「休診時の段取り」はアプリなので院内アプリへ移した
  },
  {
    id: "apps",
    icon: "🧩",
    name: "院内アプリ",
    desc: "休診日の段取り・経費など",
    tone: "bg-[#F3EEEA] border-[#DCCFC6]",
    // 第123便: 休暇の申請（第122便）をここに。経費はLINE・物品は物品検索アプリ（アドレスがそろったらリンクに）
    // 第148便: 休暇の申請は freee人事労務（院内で使っているもの）へ
    // 第151便: freee人事労務は外の会社のサービスなので外部連携へ。休診時の段取りをここへ
    // 第153便: 休診日の段取りをポータルの中に作った（予定・立ち会い・関係先）
    // 第154便（院長の決定）: 今の休診日アプリ（希望・確定・記録・点検・関係先連絡）を段階的にポータルへ移す。移し終わるまでは今のアプリへつなぐ
    // 第155便: ポータル版「🗓️ 休診日」（スイッチONまでは院長・任された人・調整役・検証用だけに出る）と、今のアプリを並べる
    entries: ["/kyushin", "/yakuwari", { ext: "https://kyushin-dandori.vercel.app/", label: "🗓️ 休診日の段取り（今のアプリ）" }, { ext: "https://yakuwari-kibou.vercel.app/", label: "🎭 役割の希望と担当表（今のアプリ）" }, { soon: "チームボード" }, { soon: "経費精算（今はLINEの経費申請）" }, { soon: "物品の発注（今は物品検索アプリ）" }, { soon: "ロッカー・下駄箱の抽選" }, { soon: "院内アプリの登録（管理画面から足せるようにします）" }],
  },
  {
    id: "growth",
    icon: "🌱",
    name: "人材育成",
    desc: "1on1・目標",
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
    name: "A.I.R.通信",
    desc: "毎朝の新着",
    tone: "bg-[#F1EFF4] border-[#D6D0DE]",
    entries: ["/air-news"],
  },
  {
    id: "learn",
    icon: "📚",
    name: "学び",
    desc: "薬剤・資料",
    tone: "bg-[#F4F0E8] border-[#E0D6C3]",
    entries: [
      "/learn",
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
    desc: "防災・ヒヤリ",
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
    desc: "紙飛行機・改善提案・メンバー紹介",
    tone: "bg-[#F6EEF0] border-[#E4CFD4]",
    // 第111便: ありがとうはホームの「✈️ 紙飛行機」に一本化（ありがとうカードの一覧は紙飛行機の画面から）
    entries: ["/ideas", "/members", "/kizuki", "/events"],
  },
  {
    id: "links",
    icon: "🔗",
    name: "外部連携",
    desc: "Chatwork・freee・生成AI",
    tone: "bg-[#ECF0F3] border-[#CBD5DC]",
    entries: [
      // 第108便: 院内カレンダーは「日常業務」と重複していたので外した（日常業務から開く）
      { ext: "https://www.chatwork.com/", label: "💬 Chatworkを開く" },
      // 第151便: 院内アプリから移した（休暇の申請もここから）
      { ext: "https://p.secure.freee.co.jp/", label: "📝 freee人事労務（休暇の申請）" },
      // 第141便: 院内で使っている外部のサービスを、ここにまとめる（生成AI・デザイン）。患者さん・スタッフの個人情報は入れない
      { ext: "https://www.canva.com/", label: "🎨 Canva（デザイン）" },
      { ext: "https://gemini.google.com/", label: "✨ Gemini（生成AI）" },
      { ext: "https://chatgpt.com/", label: "💭 ChatGPT（生成AI）" },
      { ext: "https://claude.ai/", label: "🤖 Claude（生成AI）" },
      { soon: "Google Drive・フォーム・スプレッドシートの入口" },
    ],
  },
  {
    id: "history",
    icon: "🏛",
    name: "歴史と未来",
    desc: "理念・歩み",
    tone: "bg-[#F2F0EA] border-[#DAD5C8]",
    entries: ["/philosophy", "/ayumi", "/goals", "/corporate-book", { soon: "美容棟・未来のビジョン" }],
  },
];


/** 左のメニューのいちばん上に固定する共通の項目（ホーム・お知らせ・連絡・予定） */
// 第77便: 左のメニューの上はホームとお知らせだけ（連絡・カレンダーなどは「毎日の仕事」へ）
export const NAV_HOME_KEYS = ["/", "/notices", "/my-roles", "/roles", "/ask", "/assistant"];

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
