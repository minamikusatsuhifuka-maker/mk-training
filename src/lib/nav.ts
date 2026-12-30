// サイドバー（スタッフポータル）のナビ構成
// マスター（ハードコードの既定）＝各メニューの安定ID(key=ルート)・ラベル・所属カテゴリ。
// content_store(portal_nav_config) は「その上の配置情報」。設定が無い/壊れていればマスターにフォールバックする。

import { AI_INCHO_URL } from "./external-links";
import { PORTAL_CATEGORIES, navCategoryOf, navRankOf } from "./portal-categories";
import type { PortalFlagId, FeatureFlags } from "./feature-flags";

/**
 * 第73便: 左のメニューを、ホームの9つのカテゴリーと同じ分け方に組み直した。保存先を新しくした。
 * 前の並び（portal_nav_config）は消さずに残し、新しい保存がまだ無いあいだは、前の保存の
 * 「非表示」「表示名の上書き」「外部リンク」だけを引き継いで、新しい分け方で出す（migrateLegacyNavConfig）。
 */
export const NAV_CONFIG_KEY = "portal_nav_config_v2";
export const LEGACY_NAV_CONFIG_KEY = "portal_nav_config";
export const UNCATEGORIZED_ID = "uncategorized";
export const UNCATEGORIZED_LABEL = "未分類";

// --- マスター（既定構成） ---
export type MasterCategory = { id: string; label: string };
// external: true の項目は外部URL（別タブで開く。key はルートでなく一意ID）。指示書59
// featureId: フラグ連動。指定した項目はフラグOFFのときナビに表示されない。
//   10機能（指示書103・既定OFF）に加え、指示書124で既存ページの公開スイッチ
//   （page_*/group_*・既定ON）も同じ仕組みに載せた。直URLガードは PageAccessGate。
//   portal_nav_config の保存形状（key ベース）は変えない＝後方互換。
export type MasterItem = {
  key: string;
  href: string;
  label: string;
  categoryId: string;
  external?: true;
  featureId?: PortalFlagId;
  /**
   * 270: 院長が作ったグループ（id は保存の中にしかない）のうち、この名前のグループがあれば、
   * まだ置き場所が決まっていないときはそこに出す（無ければ categoryId）。院長がサイドバー構成で動かせば、そちらに従う。
   */
  preferCategoryLabel?: string;
};

export const MASTER_CATEGORIES: MasterCategory[] = [
  // 第73便: ホームの9つのカテゴリーと同じ分け方（正本は portal-categories.ts）。いちばん上はホーム・お知らせ・連絡・予定の共通
  { id: "home", label: "ホーム" },
  ...PORTAL_CATEGORIES.map((c) => ({ id: c.id, label: `${c.icon} ${c.name}` })),
];

// key = ルート（既存メニューの安定ID）。ルートは変更しない。
export const MASTER_ITEMS: MasterItem[] = [
  { key: "/", href: "/", label: "🏠 ホーム", categoryId: "home" },
  { key: "/members", href: "/members", label: "👥 メンバー紹介", featureId: "page_members", categoryId: "home" },
  // 228: お知らせ・イベント（画像・ファイル・出欠）。既定OFF＝院長と検証用アカウントだけ
  { key: "/notices", href: "/notices", label: "📣 お知らせ・イベント", categoryId: "home", featureId: "notices" },
  // 第83便: 私の担当・役割（任された仕事・育成の担当・タスクを一か所に。管理画面に移らずに開く）
  { key: "/my-roles", href: "/my-roles", label: "🧑‍💼 私の担当・役割", categoryId: "home" },
  // 第89便: 📰 A.I.R.通信（毎朝8時・AIの要約と当院との関連・全員に共通の内容）
  { key: "/air-news", href: "/air-news", label: "📰 A.I.R.通信", categoryId: "research" },
  // 第87便: ✨ AIアシスタント（どのカテゴリーからでも使う共通の業務支援）
  // 第148便: AIの入口は「🤖 AI院長」ひとつ（中で、答える係を自動で選ぶ）
  { key: "/ask", href: "/ask", label: "🤖 AI院長", categoryId: "home" },
  { key: "/assistant", href: "/assistant", label: "✍️ 文章づくり（AI）", categoryId: "home" },
  // 第84便: みんなの担当・役割（誰が何を担当しているか・相談先）
  { key: "/roles", href: "/roles", label: "🧑‍🤝‍🧑 みんなの担当・役割", categoryId: "home" },
  // オンボーディングチェックリスト（指示書113。スタッフ向け表示名はやわらかく「はじめてガイド」）
  { key: "/onboarding", href: "/onboarding", label: "✅ はじめてガイド", categoryId: "home", featureId: "onboarding" },
  // 自己評価シート（指示書111・private_store 基盤・本人と院長のみ）
  { key: "/self-review", href: "/self-review", label: "📝 自己評価シート", categoryId: "home", featureId: "self_review" },
  // 1on1ノート（指示書112・private_store 基盤・本人＋ペア相手＋院長のみ）
  { key: "/one-on-one", href: "/one-on-one", label: "🤝 1on1ノート", categoryId: "home", featureId: "one_on_one" },
  // 1on1の事前アンケート（指示書197・197-補・本人が1on1の前に答える。既定OFF＝説明後に院長がON）
  { key: "/one-on-one/presurvey", href: "/one-on-one/presurvey", label: "📝 1on1の事前アンケート", categoryId: "home", featureId: "one_on_one_presurvey" },
  // 205: 1on1の日程調整。空き枠から自分で予約する
  { key: "/one-on-one/booking", href: "/one-on-one/booking", label: "🗓 1on1の予約", categoryId: "home", featureId: "one_on_one_booking" },
  // 240: 1on1カレンダー（確定した予約の日時と名前だけ・スタッフ全員）
  { key: "/one-on-one/calendar", href: "/one-on-one/calendar", label: "🗓 1on1カレンダー", categoryId: "home", featureId: "one_on_one_calendar" },
  // わたしの可能性ノート（指示書179-C・本人の学び／目標／1on1の約束。既定OFF＝説明後に院長がON）
  { key: "/my-growth", href: "/my-growth", label: "📄 私のポートフォリオ", categoryId: "growth", featureId: "growth_record", preferCategoryLabel: "成長・1on1" },
  // 成功の原則×行動例・考え方の例（ライブラリ）と、本人だけの「今週の一歩」。ログイン中のスタッフ全員（院長の承認済み）
  { key: "/growth-actions", href: "/growth-actions", label: "🌱 成長の行動例", categoryId: "growth", preferCategoryLabel: "成長・1on1" },
  // アチーブメントの教え（成功のサイクル・失敗のサイクル／人生の方程式／成功の公式／身につけたい7つの習慣）。静的・ログイン中のスタッフ全員
  { key: "/achievement", href: "/achievement", label: "🌱 アチーブメントの教え", categoryId: "growth", preferCategoryLabel: "成長・1on1" },
  // 270: 成長の道しるべ（8段のはしご・段ごとのステップ・技能の4段階・学びの地図）。既定OFF＝院長と検証用アカウントだけ
  { key: "/michishirube", href: "/michishirube", label: "🧭 成長の道しるべ", categoryId: "growth", featureId: "michishirube", preferCategoryLabel: "自己成長" },
  // 外部リンク（別タブ）。指示書59
  {
    key: "ai-incho",
    href: AI_INCHO_URL,
    label: "🤖 AI院長",
    categoryId: "home",
    external: true,
    featureId: "page_ai_incho", // 124: 外部リンクはナビ表示のみ制御
  },

  { key: "/philosophy", href: "/philosophy", label: "🏛️ 理念・院長の想い", featureId: "page_philosophy", categoryId: "philosophy" },
  // 格言（quotes_port・AirLinkから移植）。社内閲覧のみ・未ログインは本文を出さない
  { key: "/quotes", href: "/quotes", label: "💬 格言", categoryId: "philosophy" },
  // 第109便: 学びの25項目を4つの棚にまとめた入口（左のメニューにはこれだけ）
  { key: "/learn", href: "/learn", label: "📚 学びの棚", categoryId: "learn" },
  // コーポレートブック閲覧（指示書131・理念浸透の中核文書。実体は public/corporate-design-book.pdf）
  { key: "/corporate-book", href: "/corporate-book", label: "📕 コーポレートブック", featureId: "page_corporate_book", categoryId: "philosophy" },
  // 人事制度ポータル（指示書116）。理念→その実装としての制度の導線（院長決定）。
  // サブページ（/hr/*）は各ページの FeatureGate が直URLをガードする
  { key: "/hr", href: "/hr", label: "🧭 人事制度ポータル", featureId: "hr_portal", categoryId: "philosophy" },

  { key: "/knowledge", href: "/knowledge", label: "🏛️ 組織知識ベース", featureId: "group_medical", categoryId: "medical" },
  { key: "/diseases", href: "/diseases", label: "疾患", featureId: "group_medical", categoryId: "medical" },
  { key: "/drugs", href: "/drugs", label: "薬剤", featureId: "group_medical", categoryId: "medical" },
  { key: "/contraindications", href: "/contraindications", label: "禁忌・注意", featureId: "group_medical", categoryId: "medical" },
  { key: "/pregnancy", href: "/pregnancy", label: "🤰 妊娠・授乳と薬剤", featureId: "group_medical", categoryId: "medical" },
  { key: "/interactions", href: "/interactions", label: "⚡ 相互作用チェック", featureId: "group_medical", categoryId: "medical" },
  { key: "/biologics", href: "/biologics", label: "💉 生物学的製剤", featureId: "group_medical", categoryId: "medical" },
  // バイオスコア採点（看護師用：EASI・IGA・PASI の採点とカルテ用記録）
  { key: "/bioscore", href: "/bioscore", label: "🩺 バイオスコア採点", featureId: "group_medical", categoryId: "medical" },
  { key: "/age-restrictions", href: "/age-restrictions", label: "👶 年齢注意薬剤", featureId: "group_medical", categoryId: "medical" },

  { key: "/cosmetic", href: "/cosmetic", label: "美容メニュー", featureId: "group_beauty", categoryId: "beauty" },
  { key: "/skincare", href: "/skincare", label: "スキンケア", featureId: "group_beauty", categoryId: "beauty" },
  { key: "/counseling", href: "/counseling", label: "💬 カウンセリングガイド", featureId: "group_beauty", categoryId: "beauty" },

  // 第40便: 連絡（全体・職種・グループ・1対1・進捗の共有）
  { key: "/messages", href: "/messages", label: "📨 連絡", categoryId: "work" },
  // 第122便: 休暇の申請（出す → 管理者が「✅ 承認」で承認すると確定）
  // 第148便: 休暇の申請は freee人事労務 で行うので、メニューからは外す（画面・データは残す）
  { key: "/requests", href: "/requests", label: "📝 休暇の申請（旧）", categoryId: "work" },
  // 第127便: 院内の取り組みを、スタッフと外部のサポートメンバー（参加者だけ）で進める
  { key: "/projects", href: "/projects", label: "🤝 プロジェクト", categoryId: "work" },
  { key: "/tasks", href: "/tasks", label: "📋 みんなのタスク", featureId: "page_tasks", categoryId: "work" },
  { key: "/goals", href: "/goals", label: "🎯 クリニック目標", featureId: "page_goals", categoryId: "work" },
  { key: "/news-history", href: "/news-history", label: "📜 お知らせ履歴", featureId: "page_news_history", categoryId: "work" },
  // 日々の気づき投稿（指示書104）。フラグOFFの間はナビ非表示（featureId 連動・指示書103）
  { key: "/ideas", href: "/ideas", label: "💡 みんなの声", categoryId: "work" },
  // 第133便: 💡 は「改善提案」にそろえる（日々の気づきは 🍀）
  { key: "/kizuki", href: "/kizuki", label: "🍀 日々の気づき", categoryId: "work", featureId: "kizuki" },
  // サンクスカード全件一覧（指示書105・A案=既存 portal_thankyou を核に拡張）
  { key: "/thanks", href: "/thanks", label: "💌 みんなの紙飛行機", categoryId: "work", featureId: "thanks" },
  // ヒヤリハット報告（指示書106。既存「気づきシェア」portal_hiyari とは別機能・別キー hiyari_reports）
  { key: "/hiyari-report", href: "/hiyari-report", label: "🚨 ヒヤリハット報告", categoryId: "work", featureId: "hiyari" },
  // 朝礼サポート（指示書108・投稿駆動の輪番つき）
  { key: "/chorei", href: "/chorei", label: "🌅 朝礼サポート", categoryId: "work", featureId: "chorei" },
  { key: "/operations", href: "/operations", label: "📋 業務チェックリスト", featureId: "page_operations", categoryId: "work" },
  { key: "/library", href: "/library", label: "🗂️ 資料庫", featureId: "page_library", categoryId: "work" },
  // マニュアル＝資料庫のカテゴリ絞り込み済みビュー（別ページは作らない・指示書101。key は一意IDで可＝59の流儀）
  { key: "library-manual", href: "/library?category=マニュアル", label: "📖 マニュアル", featureId: "page_library", categoryId: "work" },
  // マニュアル下書き（指示書107）。資料庫系の並びに置く
  { key: "/manual-drafts", href: "/manual-drafts", label: "✍️ マニュアル下書き", categoryId: "work", featureId: "manual_draft" },
  // 勉強会アーカイブ（指示書109・資料は資料庫参照 libraryRefs）
  { key: "/benkyokai", href: "/benkyokai", label: "📖 勉強会アーカイブ", categoryId: "work", featureId: "benkyokai" },
  // イベント（指示書132・行事・思い出の記録。勉強会アーカイブ=学びの記録とは別機能）
  { key: "/events", href: "/events", label: "🎪 イベント", categoryId: "work", featureId: "events" },
  // 院内カレンダー（指示書114・Googleカレンダー読み取り・管理はGoogle側）
  { key: "/calendar", href: "/calendar", label: "🗓 院内カレンダー", categoryId: "work", featureId: "calendar" },
  // 年間計画（指示書250で「📊 ガントチャート」として作り、268で「🏁 年間計画」に改めた。URL は /gantt のまま＝ブックマーク・お知らせのリンクが切れない）
  { key: "/gantt", href: "/gantt", label: "🏁 年間計画", categoryId: "work", featureId: "gantt" },
  // 当院の歩み（指示書253・歴史の年表。管理画面の売上の「📈 クリニックの歩み」とは別）
  { key: "/ayumi", href: "/ayumi", label: "📜 当院の歩み", categoryId: "work", featureId: "ayumi" },
  // 第155便: 🗓️ 休診日（今の休診日アプリをポータルへ移した第1段）。スイッチ kyushin がOFFの間は院長・任された人・調整役・検証用だけ
  // 第160便: 📝 日々の取り組み（今日の記録・みんなの記録・引継ぎ）。スイッチ daily がOFFの間は院長・河村・検証用だけ
  { key: "/daily", href: "/daily", label: "📝 日々の取り組み", categoryId: "daily", featureId: "daily" },
  // 第167便: 🎭 役割（旧院内アプリ「役割の希望と担当表」）。スイッチ yakuwari がOFFの間は院長・任された人・検証用だけ
  { key: "/yakuwari", href: "/yakuwari", label: "🎭 役割", categoryId: "apps", featureId: "yakuwari" },
  // 第169便: 🔐 ロッカー・下駄箱（旧院内アプリ）。スイッチ locker がOFFの間は院長・任された人・検証用だけ
  // 第169便: 👥 チーム（旧院内アプリのチームボード）
  { key: "/teams", href: "/teams", label: "👥 チーム", categoryId: "apps", featureId: "teams" },
  { key: "/locker", href: "/locker", label: "🔐 ロッカー・下駄箱", categoryId: "apps", featureId: "locker" },
  { key: "/kyushin", href: "/kyushin", label: "🗓️ 休診日", categoryId: "apps", featureId: "kyushin" },
  { key: "/medical-fees", href: "/medical-fees", label: "💴 算定・点数表", featureId: "page_medical_fees", categoryId: "work" },
  { key: "/expert", href: "/expert", label: "⭐ エキスパートの働き方", featureId: "page_expert", categoryId: "work" },
  { key: "/growth-builder", href: "/growth-builder", label: "🚀 成長ロードマップ", featureId: "page_growth_builder", categoryId: "work" },
  // 以前モバイルのみに存在した役割別ページ（消えないようマスターに保持）
  { key: "/reception", href: "/reception", label: "🤝 フロント業務", featureId: "group_roles", categoryId: "work" },
  { key: "/clerk", href: "/clerk", label: "🖊️ 診療クラーク", featureId: "group_roles", categoryId: "work" },
  { key: "/counselor", href: "/counselor", label: "💬 カウンセラー", featureId: "group_roles", categoryId: "work" },

  { key: "/quiz", href: "/quiz", label: "クイズ", featureId: "group_learning", categoryId: "test" },
  { key: "/progress", href: "/progress", label: "📊 学習進捗", featureId: "group_learning", categoryId: "test" },
  // 第87便: 日常業務の「✨ AIアシスタント」と分けるため、名前を「医療・研修AI」に（中身はそのまま）
  // 第149便: 「🤖 AI院長」の係のひとつ。学習・テストのスイッチとは切り離して、いつも使えるように
  { key: "/ai-chat", href: "/ai-chat", label: "💊 くすり・算定AI", categoryId: "test" },
  { key: "/case-study", href: "/case-study", label: "🏥 症例学習", featureId: "group_learning", categoryId: "test" },
  { key: "/roleplay", href: "/roleplay", label: "🎭 ロールプレイ", featureId: "group_learning", categoryId: "test" },
];

// 第73便: 所属と並びを9つのカテゴリーに合わせる（項目の key・ルート・機能スイッチは変えない）
for (const m of MASTER_ITEMS) {
  m.categoryId = navCategoryOf(m.key, m.categoryId === "test" ? "learn" : "daily");
  delete m.preferCategoryLabel;
}
MASTER_ITEMS.sort((a, b) => navRankOf(a.key) - navRankOf(b.key));

/** 第73便: 前の保存（portal_nav_config）から、非表示・表示名の上書き・外部リンクだけを引き継いだ新しい設定 */
export function migrateLegacyNavConfig(old: unknown): NavConfig | null {
  if (!old || typeof old !== "object") return null;
  const o = old as Partial<NavConfig>;
  const items = Array.isArray(o.items) ? o.items : [];
  const byKey = new Map(items.filter((x) => x && typeof x.key === "string").map((x) => [x.key, x]));
  const cats = MASTER_CATEGORIES.map((c, i) => ({ id: c.id, label: c.label, order: i }));
  const catIds = new Set(cats.map((c) => c.id));
  return {
    categories: cats,
    items: MASTER_ITEMS.map((m, i) => {
      const prev = byKey.get(m.key);
      return {
        key: m.key,
        categoryId: m.categoryId,
        order: i,
        ...(prev?.hidden ? { hidden: true } : {}),
        ...(prev?.labelOverride ? { labelOverride: prev.labelOverride } : {}),
      };
    }),
    links: (Array.isArray(o.links) ? o.links : []).map((l) => ({ ...l, categoryId: catIds.has(l.categoryId) ? l.categoryId : "apps" })),
  };
}

// 262: 任された人（指名された人・管理者）にだけ出る項目。
// 見られるかどうかは各機能のサーバーの判定（probe・許可されていないと404）で決まり、ナビの設定では変えない。
// 既定ではどのグループにも入らず、左のメニューのいちばん下に出る（今までどおり）。
// 管理画面「🧭 サイドバー構成」でグループへ移すと、そのグループの中に出る（見られる人は同じ）。
// key はルート（マスター項目と同じ流儀）。マスターとは別の一覧に持つ＝resolveNav が誰にでも出す項目と混ざらない。
export type GatedItemKey =
  | "/doc-tasks"
  | "/admin/people-training/guide"
  | "/admin/people-training"
  | "/staff-contacts"
  | "/director-retrospective"
  | "/staff-growth"
  | "/gifts";
export type GatedItem = { key: GatedItemKey; href: string; label: string };
export const GATED_ITEMS: GatedItem[] = [
  { key: "/doc-tasks", href: "/doc-tasks", label: "📋 書類進捗" },
  { key: "/admin/people-training/guide", href: "/admin/people-training/guide", label: "📘 欲求別成長支援ガイド" },
  { key: "/admin/people-training", href: "/admin/people-training", label: "🎓 人材育成研修" },
  { key: "/staff-contacts", href: "/staff-contacts", label: "📇 スタッフ連絡先" },
  { key: "/director-retrospective", href: "/director-retrospective", label: "🧭 院長の振り返り記録" },
  { key: "/staff-growth", href: "/staff-growth", label: "📄 スタッフのポートフォリオ" },
  // 第52便: 関係先の名簿（院長と任された人だけ）
  { key: "/gifts", href: "/gifts", label: "📇 関係先の名簿（取引先・年賀状）" },
];
export const GATED_ITEM_BY_KEY = new Map<string, GatedItem>(GATED_ITEMS.map((g) => [g.key, g]));
export const isGatedKey = (key: string): key is GatedItemKey => GATED_ITEM_BY_KEY.has(key);

// --- 設定（content_store に保存する形） ---
export type NavCategory = { id: string; label: string; order: number; hidden?: boolean };
export type NavItemConfig = {
  key: string;
  categoryId: string;
  order: number;
  hidden?: boolean;
  labelOverride?: string;
};

// 管理画面から追加する外部リンク（指示書171）。
//
// 【なぜ links を別配列にするか】
// items[] は「マスターに存在するページの配置情報」であり、
// normalizeConfig がマスターに無いキーを捨てる前提で動いている（この性質は残したい）。
// 外部リンクは**設定そのものが実体**（マスターに対応物が無い）なので、別の配列で持つ。
// 保存先は同じ portal_nav_config（167の仕組みをそのまま拡張・新しい方式を持ち込まない）。
// links が無い既存データはそのまま「外部リンク0件」として読める＝後方互換。
export type NavLink = {
  id: string; // 一意ID（生成は addLink 側。key は `link:<id>`）
  label: string; // 表示名
  url: string; // https:// のみ（isSafeExternalUrl で検証）
  icon?: string; // 絵文字（任意）
  categoryId: string;
  order: number; // 同一カテゴリ内での位置。items と同じ番号空間を共有する
  hidden?: boolean;
};

export type NavConfig = {
  categories: NavCategory[];
  items: NavItemConfig[];
  links?: NavLink[];
};

// 外部リンク項目の key は `link:<id>`。マスターのキー（ルート or 一意ID）とは衝突しない。
export const LINK_KEY_PREFIX = "link:";
export const linkKeyOf = (id: string): string => `${LINK_KEY_PREFIX}${id}`;
export const isLinkKey = (key: string): boolean =>
  key.startsWith(LINK_KEY_PREFIX);
export const linkIdOf = (key: string): string =>
  key.slice(LINK_KEY_PREFIX.length);

/**
 * 外部リンクとして受け入れてよいURLか（指示書171 §3-1）。
 *
 * **https:// で始まるものだけ**を通す。`javascript:` `data:` `http:` などは弾く。
 * 保存時（管理画面）と描画時（resolveNav）の両方で通す＝
 * 不正な値がDBに入っていても**リンクとして表示されない**（フェイルクローズド）。
 */
export function isSafeExternalUrl(url: string | null | undefined): boolean {
  const t = (url ?? "").trim();
  if (!/^https:\/\//i.test(t)) return false;
  try {
    const u = new URL(t);
    return u.protocol === "https:" && !!u.hostname;
  } catch {
    return false;
  }
}

/** 外部リンクの表示ラベル（アイコン＋表示名）。マスター項目のラベル（絵文字込み）と同じ見た目に揃える */
export function linkLabelOf(l: Pick<NavLink, "label" | "icon">): string {
  const icon = (l.icon ?? "").trim();
  const label = (l.label ?? "").trim();
  return icon ? `${icon} ${label}`.trim() : label;
}

// --- 描画用に解決した形 ---
export type ResolvedItem = {
  key: string;
  href: string;
  label: string;
  external?: true;
  /**
   * 203（院長の返答）: その機能は保存された設定では「準備中」で、
   * 院長・検証用アカウントだけがプレビューで開けている。メニューに小さく「準備中」と出す。
   */
  preview?: true;
  /** 262: 任された人にだけ出る項目（描画側がサーバーの判定を見て、許可された人にだけ出す） */
  gated?: true;
};
export type ResolvedCategory = { id: string; label: string; items: ResolvedItem[] };

const masterIndex = new Map(MASTER_ITEMS.map((it, i) => [it.key, i]));

// マスターから既定の config を生成（「現在の構成を初期値として取り込む」用）
export function buildDefaultConfig(): NavConfig {
  return {
    categories: MASTER_CATEGORIES.map((c, i) => ({ id: c.id, label: c.label, order: i })),
    items: MASTER_ITEMS.map((it, i) => ({ key: it.key, categoryId: it.categoryId, order: i })),
    // 外部リンクの既定は0件（171 §2-3・歯止め5）。登録は院長が管理画面から行う
    links: [],
  };
}

export const MASTER_ITEM_BY_KEY = new Map(MASTER_ITEMS.map((it) => [it.key, it]));

const MASTER_CATEGORY_BY_ID = new Map(MASTER_CATEGORIES.map((c) => [c.id, c]));

// カテゴリ表示名の解決（指示書167）。
// 表示名は cfg の label（管理画面で編集可）、識別子は id（不変）。
// 空・空白のみで保存された場合はマスターの既定名にフォールバックする
// （見出しが消えて構造が分からなくなるのを防ぐ）。マスターに無いカスタムカテゴリは「未分類」。
export function categoryLabelOf(
  id: string,
  label: string | null | undefined
): string {
  const trimmed = (label ?? "").trim();
  if (trimmed) return trimmed;
  return MASTER_CATEGORY_BY_ID.get(id)?.label ?? UNCATEGORIZED_LABEL;
}

// 管理画面の編集用に config を正規化する。
// - マスターの全項目を必ず含める（欠けていれば既定カテゴリ末尾に補完）
// - マスターに無い古いキーは捨てる
// - 存在しないカテゴリを指す項目は「未分類」へ退避
// - order を各カテゴリ内で連番に振り直す
/** 270: preferCategoryLabel と同じ名前のグループ（あれば）の id */
function preferredCategoryId(m: MasterItem, cats: readonly { id: string; label: string }[]): string | null {
  if (!m.preferCategoryLabel) return null;
  return cats.find((c) => c.label.trim() === m.preferCategoryLabel)?.id ?? null;
}

export function normalizeConfig(cfg: NavConfig | null | undefined): NavConfig {
  const base = isValidConfig(cfg) ? cfg : buildDefaultConfig();

  let categories = base.categories
    .filter((c) => c && typeof c.id === "string")
    .map((c, i) => ({ id: c.id, label: categoryLabelOf(c.id, c.label), order: c.order ?? i, hidden: !!c.hidden }));
  if (categories.length === 0) {
    categories = MASTER_CATEGORIES.map((c, i) => ({ id: c.id, label: c.label, order: i, hidden: false }));
  }

  const catIds = new Set(categories.map((c) => c.id));

  const existing = new Map<string, NavItemConfig>();
  for (const it of base.items ?? []) {
    if (it && typeof it.key === "string" && masterIndex.has(it.key)) existing.set(it.key, it);
  }

  let needUncat = false;
  const items: NavItemConfig[] = MASTER_ITEMS.map((m, i) => {
    const e = existing.get(m.key);
    let categoryId = e?.categoryId ?? preferredCategoryId(m, categories) ?? m.categoryId;
    if (!catIds.has(categoryId)) {
      categoryId = UNCATEGORIZED_ID;
      needUncat = true;
    }
    return {
      key: m.key,
      categoryId,
      order: e?.order ?? 1000 + i,
      hidden: !!e?.hidden,
      ...(e?.labelOverride ? { labelOverride: e.labelOverride } : {}),
    };
  });

  // 262: 任された人にだけ出る項目は、グループに置かれているものだけを持つ
  //（置かれていないもの＝左のメニューのいちばん下。グループが無くなったものも、いちばん下へ戻す）
  const seenGated = new Set<string>();
  for (const it of base.items ?? []) {
    if (!it || typeof it.key !== "string" || !isGatedKey(it.key) || seenGated.has(it.key)) continue;
    if (!catIds.has(it.categoryId)) continue;
    seenGated.add(it.key);
    items.push({
      key: it.key,
      categoryId: it.categoryId,
      order: typeof it.order === "number" ? it.order : 9999,
      hidden: false,
    });
  }

  // 外部リンク（171）。形が壊れているものだけ落とし、URLが不正なものは残す
  //（管理画面で直せるようにするため。**表示側は resolveNav が弾く**＝フェイルクローズド）
  let links: NavLink[] = (base.links ?? []).filter(
    (l): l is NavLink =>
      !!l &&
      typeof l === "object" &&
      typeof l.id === "string" &&
      !!l.id &&
      typeof l.url === "string"
  );
  if (links.some((l) => !catIds.has(l.categoryId))) needUncat = true;
  links = links.map((l) => ({
    id: l.id,
    label: typeof l.label === "string" ? l.label : "",
    url: l.url,
    ...(l.icon ? { icon: l.icon } : {}),
    categoryId: catIds.has(l.categoryId) ? l.categoryId : UNCATEGORIZED_ID,
    order: typeof l.order === "number" ? l.order : 9999,
    hidden: !!l.hidden,
  }));

  if (needUncat && !catIds.has(UNCATEGORIZED_ID)) {
    categories.push({ id: UNCATEGORIZED_ID, label: UNCATEGORIZED_LABEL, order: categories.length, hidden: false });
  }

  categories = categories
    .slice()
    .sort((a, b) => a.order - b.order)
    .map((c, i) => ({ ...c, order: i }));

  // items と links はカテゴリ内で**同じ番号空間**を共有する（混在させて並び替えられるように）
  type Entry =
    | { kind: "item"; order: number; item: NavItemConfig }
    | { kind: "link"; order: number; link: NavLink };
  const byCat = new Map<string, Entry[]>();
  const push = (catId: string, e: Entry) => {
    if (!byCat.has(catId)) byCat.set(catId, []);
    byCat.get(catId)!.push(e);
  };
  for (const it of items) push(it.categoryId, { kind: "item", order: it.order, item: it });
  for (const l of links) push(l.categoryId, { kind: "link", order: l.order, link: l });

  const normItems: NavItemConfig[] = [];
  const normLinks: NavLink[] = [];
  for (const c of categories) {
    const list = (byCat.get(c.id) ?? []).slice().sort((a, b) => a.order - b.order);
    list.forEach((e, i) => {
      if (e.kind === "item") normItems.push({ ...e.item, order: i });
      else normLinks.push({ ...e.link, order: i });
    });
  }

  return { categories, items: normItems, links: normLinks };
}

function defaultResolved(
  flags?: FeatureFlags,
  previewIds?: ReadonlySet<string>
): ResolvedCategory[] {
  return MASTER_CATEGORIES.map((c) => ({
    id: c.id,
    label: c.label,
    items: MASTER_ITEMS.filter(
      (it) => it.categoryId === c.id && !isFeatureOff(it, flags)
    ).map((it) => ({
      key: it.key,
      href: it.href,
      label: it.label,
      ...(it.external ? { external: true as const } : {}),
      ...(isPreviewItem(it, previewIds) ? { preview: true as const } : {}),
    })),
  }));
}

/** 203: 保存はOFFで、プレビューで開けている項目か（メニューに「準備中」と出す） */
function isPreviewItem(m: MasterItem, previewIds?: ReadonlySet<string>): boolean {
  return !!(previewIds && m.featureId && previewIds.has(m.featureId));
}

// 機能フラグでOFFのナビ項目か（指示書103）。
// flags 省略時はフィルタしない（管理画面のナビ編集では全項目を扱うため）。
function isFeatureOff(m: MasterItem, flags?: FeatureFlags): boolean {
  return !!(flags && m.featureId && !flags[m.featureId]);
}

function isValidConfig(cfg: unknown): cfg is NavConfig {
  if (!cfg || typeof cfg !== "object") return false;
  const c = cfg as Partial<NavConfig>;
  return Array.isArray(c.categories) && Array.isArray(c.items);
}

// 「表示名の上書き」の解決（指示書123・正本はここ1箇所）。
// resolveNav（ナビ）と usePageTitle（ページ見出し）の両方がこれを使う。
// 未設定・空白のみ・不正 config は空文字＝呼び出し側の既定名にフォールバック。
export function navLabelOverride(
  cfg: NavConfig | null | undefined,
  key: string
): string {
  if (!isValidConfig(cfg)) return "";
  const it = cfg.items.find((i) => i && i.key === key);
  return renameLegacyWords(key, it?.labelOverride?.trim() ?? "");
}

// 268: 名前を改めた画面は、「🧭 サイドバー構成」で付けてある古い表示名の言葉も新しい名前で出す（保存してある値は書き換えない）。
//   例：「🏁目標・計画」→「🏁年間計画」（絵文字は付けてあるまま）
const RENAMED_WORDS: Record<string, [RegExp, string][]> = {
  "/gantt": [[/目標・計画|ガントチャート/g, "年間計画"]],
  // 第114便: 職種は看護師とマルチタスク。「受付・事務」の響きを今の働き方に合わせて改めた
  "/reception": [[/受付/g, "フロント業務"]],
  // 第118便: ありがとうカードは紙飛行機にまとめた（みんなに見せた紙飛行機の一覧）
  "/thanks": [[/ありがとうカード|サンクスカード/g, "みんなの紙飛行機"]],
  "/clerk": [[/事務/g, "診療クラーク"]],
};

export function renameLegacyWords(key: string, label: string): string {
  let out = label;
  for (const [re, to] of RENAMED_WORDS[key] ?? []) out = out.replace(re, to);
  return out;
}

// config を解決して描画用カテゴリ配列を返す。
// 不正・未設定はマスター（既定）にフォールバック。マスターにあって config に無い項目は既定カテゴリ末尾に自動表示。
// flags を渡すと機能フラグOFFの項目を除外する（指示書103・省略時は全項目）。
export function resolveNav(
  cfg: NavConfig | null | undefined,
  flags?: FeatureFlags,
  /** 203: 保存はOFFだがプレビューで開けている機能ID（院長・検証用アカウントのときだけ渡る） */
  previewIds?: ReadonlySet<string>
): ResolvedCategory[] {
  try {
    if (!isValidConfig(cfg)) return defaultResolved(flags, previewIds);

    // 表示するカテゴリ（hidden除外、order順）
    const visibleCats = cfg.categories
      .filter((c) => c && typeof c.id === "string" && !c.hidden)
      .slice()
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

    const catExists = new Map(cfg.categories.map((c) => [c.id, c]));
    const visibleCatIds = new Set(visibleCats.map((c) => c.id));

    const itemByKey = new Map<string, NavItemConfig>();
    for (const it of cfg.items) {
      if (it && typeof it.key === "string") itemByKey.set(it.key, it);
    }

    // バケツ: categoryId -> {item, order}
    const buckets = new Map<string, { item: ResolvedItem; order: number }[]>();
    const pushTo = (catId: string, item: ResolvedItem, order: number) => {
      if (!buckets.has(catId)) buckets.set(catId, []);
      buckets.get(catId)!.push({ item, order });
    };

    let needsUncategorized = false;

    for (const m of MASTER_ITEMS) {
      if (isFeatureOff(m, flags)) continue; // 機能フラグOFFはナビ非表示（指示書103）
      const conf = itemByKey.get(m.key);
      const resolved: ResolvedItem = {
        key: m.key,
        href: m.href,
        // 上書き解決は navLabelOverride に一元化（指示書123）
        label: navLabelOverride(cfg, m.key) || m.label,
        ...(m.external ? { external: true as const } : {}),
        ...(isPreviewItem(m, previewIds) ? { preview: true as const } : {}),
      };

      if (conf) {
        if (conf.hidden) continue; // 非表示
        // 所属カテゴリが存在し表示中ならそこへ。隠れ/未存在なら退避。
        if (visibleCatIds.has(conf.categoryId)) {
          pushTo(conf.categoryId, resolved, conf.order ?? 9999);
        } else if (catExists.has(conf.categoryId)) {
          // カテゴリ自体が hidden → 項目も非表示扱い
          continue;
        } else {
          needsUncategorized = true;
          pushTo(UNCATEGORIZED_ID, resolved, conf.order ?? 9999);
        }
      } else {
        // config に無い新規ページ → 既定カテゴリ末尾に自動表示（無ければ未分類）
        const order = 100000 + (masterIndex.get(m.key) ?? 0);
        const preferred = preferredCategoryId(m, visibleCats);
        if (preferred) {
          pushTo(preferred, resolved, order);
        } else if (visibleCatIds.has(m.categoryId)) {
          pushTo(m.categoryId, resolved, order);
        } else {
          needsUncategorized = true;
          pushTo(UNCATEGORIZED_ID, resolved, order);
        }
      }
    }

    // 262: 任された人にだけ出る項目をグループへ置いたもの。
    // グループが非表示・無いときは、ここでは出さず、いちばん下（gatedKeysOutsideGroups）に出る＝見えなくならない。
    // 見られる人の判定はここではしない（描画側がサーバーの判定を見る）。
    const seenGated = new Set<string>();
    for (const it of cfg.items) {
      if (!it || typeof it.key !== "string" || seenGated.has(it.key)) continue;
      const g = GATED_ITEM_BY_KEY.get(it.key);
      if (!g || !visibleCatIds.has(it.categoryId)) continue;
      seenGated.add(it.key);
      pushTo(it.categoryId, { key: g.key, href: g.href, label: g.label, gated: true as const }, it.order ?? 9999);
    }

    // 管理画面から追加された外部リンク（171）。マスターに実体が無いので config だけが情報源。
    // **URLが https:// でないものはここで捨てる**＝壊れた値が保存されていてもリンクは出ない。
    for (const l of cfg.links ?? []) {
      if (!l || typeof l.id !== "string" || l.hidden) continue;
      if (!isSafeExternalUrl(l.url)) continue;
      const label = linkLabelOf(l);
      if (!label) continue; // 表示名が無いものは出さない（押せない項目を並べない）
      const resolved: ResolvedItem = {
        key: linkKeyOf(l.id),
        href: l.url.trim(),
        label,
        external: true as const,
      };
      const order = typeof l.order === "number" ? l.order : 9999;
      if (visibleCatIds.has(l.categoryId)) {
        pushTo(l.categoryId, resolved, order);
      } else if (catExists.has(l.categoryId)) {
        continue; // カテゴリ自体が hidden → 項目も非表示扱い（マスター項目と同じ規則）
      } else {
        needsUncategorized = true;
        pushTo(UNCATEGORIZED_ID, resolved, order);
      }
    }

    const result: ResolvedCategory[] = visibleCats.map((c) => ({
      id: c.id,
      // 空欄で保存されたカテゴリ名は既定名にフォールバック（指示書167）
      label: categoryLabelOf(c.id, c.label),
      items: (buckets.get(c.id) ?? [])
        .sort((a, b) => a.order - b.order)
        .map((x) => x.item),
    }));

    if (needsUncategorized && buckets.has(UNCATEGORIZED_ID)) {
      result.push({
        id: UNCATEGORIZED_ID,
        label: UNCATEGORIZED_LABEL,
        items: buckets
          .get(UNCATEGORIZED_ID)!
          .sort((a, b) => a.order - b.order)
          .map((x) => x.item),
      });
    }

    // 何も表示できなくなる事故を防ぐ（安全網）
    const total = result.reduce((s, c) => s + c.items.length, 0);
    if (total === 0) return defaultResolved(flags, previewIds);

    return result;
  } catch {
    return defaultResolved(flags, previewIds);
  }
}

/**
 * 262: グループに置かれていない「任された人にだけ出る項目」（左のメニューのいちばん下に出す分）。
 * 並びは GATED_ITEMS の順（今までのいちばん下の並び）。
 */
export function gatedKeysOutsideGroups(resolved: ResolvedCategory[]): GatedItem[] {
  const placed = new Set<string>();
  for (const c of resolved) for (const it of c.items) if (it.gated) placed.add(it.key);
  return GATED_ITEMS.filter((g) => !placed.has(g.key));
}

// ─── 第4便：目的別の「おすすめの配置」（院長が1タップで適用できる推奨メニュー構成） ───
//
// 「何をしたいとき、どこを押すか」でカテゴリを分ける。項目は1つも消さない（移動と並びだけ）。
// 適用しても、表示名の上書き・外部リンク・項目の非表示設定は今のまま引き継ぐ。
// 適用は管理画面「🧭 サイドバー構成」のボタン＝押すのは院長（ここでは定義だけ）。

// 第19便: 「毎日使う → ときどき → 調べる」の順に。1on1と成長の道しるべはそれぞれ1つの分類にまとめる
//（ページそのものは消さない・院長が「おすすめの配置に整える」を押して保存したときだけ反映）
export const RECOMMENDED_CATEGORIES: { id: string; label: string }[] = [
  { id: "home", label: "☀️ 毎日使う" },
  { id: "daily", label: "🗓 ときどき使う（共有・報告）" },
  { id: "growth", label: "🤝 1on1" },
  { id: "michi", label: "🧭 成長の道しるべ" },
  { id: "learn", label: "📚 研修・マニュアル" },
  { id: "medical", label: "🔎 調べる（医療・美容）" },
  { id: "clinic", label: "🏛 理念・当院の計画" },
  { id: "manage", label: "🛠 スタッフ運営（院長・任された人）" },
];

/** 項目キー → おすすめのカテゴリ（並びはこの配列の順）。マスターと任された人の項目を全部置く */
export const RECOMMENDED_PLACEMENT: Record<string, string[]> = {
  home: ["/", "/tasks", "/operations", "/chorei", "/notices", "/my-growth", "/calendar"],
  daily: ["/daily", "/hiyari-report", "/kizuki", "/thanks", "/events", "/members", "/news-history", "ai-incho", "/kyushin"],
  growth: ["/one-on-one", "/one-on-one/presurvey", "/one-on-one/booking", "/one-on-one/calendar", "/self-review"],
  michi: ["/onboarding", "/michishirube", "/growth-actions", "/achievement", "/growth-builder", "/expert"],
  learn: [
    "/library",
    "library-manual",
    "/manual-drafts",
    "/benkyokai",
    "/quiz",
    "/progress",
    "/ai-chat",
    "/case-study",
    "/roleplay",
    "/reception",
    "/clerk",
    "/counselor",
  ],
  medical: [
    "/knowledge",
    "/diseases",
    "/drugs",
    "/contraindications",
    "/pregnancy",
    "/interactions",
    "/biologics",
    "/bioscore",
    "/age-restrictions",
    "/medical-fees",
    "/cosmetic",
    "/skincare",
    "/counseling",
  ],
  clinic: ["/philosophy", "/quotes", "/corporate-book", "/hr", "/goals", "/gantt", "/ayumi"],
  manage: [
    "/staff-growth",
    "/staff-contacts",
    "/doc-tasks",
    "/admin/people-training/guide",
    "/admin/people-training",
    "/director-retrospective",
    "/gifts",
  ],
};

/**
 * 今の構成に「おすすめの配置」をあてる純関数。
 * 引き継ぐもの: 表示名の上書き（labelOverride）・項目の非表示（hidden）・外部リンク（links）。
 * 変えるもの: カテゴリの分け方と並び順だけ。
 * おすすめに無い項目（将来増えた項目）は、マスターの既定カテゴリ…ではなく home の末尾に置いて見失わない。
 */
export function applyRecommendedNav(cfg: NavConfig | null | undefined): NavConfig {
  const base = normalizeConfig(cfg);
  const overrides = new Map(base.items.map((i) => [i.key, i] as const));

  const categories: NavCategory[] = RECOMMENDED_CATEGORIES.map((c, i) => ({
    id: c.id,
    label: c.label,
    order: i,
    hidden: false,
  }));

  const placed = new Set<string>();
  const items: NavItemConfig[] = [];
  for (const cat of RECOMMENDED_CATEGORIES) {
    const keys = RECOMMENDED_PLACEMENT[cat.id] ?? [];
    keys.forEach((key, i) => {
      // マスターにも任された人の一覧にも無いキーは置かない（孤児を作らない）
      if (!masterIndex.has(key) && !isGatedKey(key)) return;
      placed.add(key);
      const prev = overrides.get(key);
      items.push({
        key,
        categoryId: cat.id,
        order: (i + 1) * 10,
        hidden: !!prev?.hidden && !isGatedKey(key), // 任された人の項目は非表示の仕組みがない
        ...(prev?.labelOverride ? { labelOverride: prev.labelOverride } : {}),
      });
    });
  }
  // おすすめ表に無いマスター項目（将来の追加分）: home の末尾へ
  MASTER_ITEMS.forEach((m, i) => {
    if (placed.has(m.key)) return;
    const prev = overrides.get(m.key);
    items.push({
      key: m.key,
      categoryId: "home",
      order: 5000 + i,
      hidden: !!prev?.hidden,
      ...(prev?.labelOverride ? { labelOverride: prev.labelOverride } : {}),
    });
  });

  // 外部リンク: そのまま引き継ぎ。置き場のカテゴリが無くなったものは home の末尾へ
  const catIds = new Set(categories.map((c) => c.id));
  const links = (base.links ?? []).map((l, i) =>
    catIds.has(l.categoryId) ? l : { ...l, categoryId: "home", order: 9000 + i }
  );

  return { categories, items, ...(links.length > 0 ? { links } : {}) };
}
