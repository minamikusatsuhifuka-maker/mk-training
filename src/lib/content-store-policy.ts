// content_store の書き込み権限ポリシー（指示書145）
// サーバー側（/api/content-store）で強制する唯一の正本。クライアントの判定には依存しない。
//
// 方針:
// - 読み取り: ログイン必須（未ログインで表示が必要な画面は存在しないため全キー一律）
// - 書き込み: 既定はログイン済みなら可（文化系の投稿・タスク・プロフィール等）。
//   下記の「管理者専用キー」だけは管理者のみ。既存UIで管理画面からしか書けないもの、
//   および lib 境界で isAdminUser を見ていたもの（clinic-metrics / gantt-goals / monthly-slogan 流儀）を
//   サーバー側の強制に格上げしたもの。
//
// 追加時の注意: スタッフが書くキーをここに入れると当該機能が壊れる。
// 管理画面からしか save 関数を呼んでいないことを確認してから追加すること。

// 完全一致で管理者のみ書き込み可
const ADMIN_ONLY_KEYS = new Set<string>([
  // 第133便: 💡 改善提案（書くのは /api/ideas だけ。だれが見られるかはサーバーで判定）
  "improvement_ideas",
  // 第130便: 💬 院長への相談・確認（院長・河村だけ）
  "director_inbox",
  // 第127便: 🤝 プロジェクト（読み書きは /api/projects だけ。参加者ごとの権限はサーバーで判定）
  "partner_projects",
  // 第126便: メンバーの区分（職種・勤務形態・拠点・アカウントのない人の在籍）。院長・河村だけ
  "staff_registry",
  // 第123便: 天気の基本設定（院長・河村だけ。読むのは /api/weather）
  "weather_settings",
  // 第105便: その他の任せごと・任せる操作の履歴（管理者だけ）
  "assignment_notes",
  "assignments_history",
  // 第91便: 管理業務の定期化（毎日・毎週・月初・月末の確認項目。院長・河村だけ）
  "admin_routines",
  // 第90便: お花の演出の設定（院長・河村だけ）
  "flower_settings",
  // 第87便: AIアシスタントの設定（使う／使わない・ひな形。院長・河村だけ）
  "ai_assistant_settings",
  // 第84便: 今日の格言の日付ごとの指定（院長だけ。読むのはサーバー）
  "quote_of_day_overrides",
  // 第80便: 上質世界の壁（院長だけが書く。読むのは /api/quality-world）
  "quality_world_wall",
  // 第35便: ホームの今日の予定に出す言葉（院長だけ。読み書きは /api/admin/home-calendar-words）
  "home_calendar_words",
  // 招待・アカウント系（露出すると誰でも入室できる）
  "join_config",
  // 241: 管理画面の左のメニューのグループ（決めるのは院長だけ。読むのはログイン済みなら誰でも＝幹部の左のメニューにも要る）
  "admin_menu_groups",
  // 第46便: 管理画面のメニューを一般的な並びに組み直した（前の保存は admin_menu_groups に残す）
  "admin_menu_groups_v2",
  // 第85便: 管理画面のメニューの振り分け（新しい9つのまとまり）
  "admin_menu_groups_v3",
  // 第90便: 目的別の10のまとまり
  "admin_menu_groups_v4",
  // 公開範囲・導線
  "portal_feature_flags",
  "portal_nav_config",
  "portal_nav_config_v2", // 第73便: 9つのカテゴリーに組み直した左のメニュー
  "portal_home_layout",
  // 166: クイックアクセスの表示項目・並び順／サイドメニューの既定開閉
  "portal_quick_access",
  "portal_sidebar_mode",
  // 271: 全員の既定のフォント（書くのは /api/admin/font-default だけ＝下の SERVER_WRITE_ONLY_KEYS）
  "portal_font_default",
  // AI 設定
  "gemini_model_setting",
  "ai_background_context",
  // 画面・項目の設定
  "character_settings",
  "character_order",
  "members_card_config",
  "profile_field_config",
  "profile_role_config",
  "self_review_config",
  // 197: 1on1の事前アンケートの質問（読みは全員＝スタッフが回答する・書きは院長のみ）
  "one_on_one_presurvey_config",
  "onboarding_template",
  "portal_question_schedule",
  // 146: 月替わりマスコット当番の手動上書き
  "portal_mascot_duty",
  // 147: 資料庫お掃除の「重複ではない」記録
  "library_cleanup_dismissed",
  // 経営情報（lib 境界で管理者チェック済みだったもの）
  "portal_monthly_slogan",
  "portal_metrics",
  "portal_gantt",
  // 172: 価値観キーワードの一覧（読みは全員・書きは下の SERVER_WRITE_ONLY_KEYS でさらに制限）
  "value_keywords_config",
  // 第20便: みんなのタスクの上に出す「あわせて使う場所」のリンク（タスクカテゴリ管理を任された人も書ける）
  "task_related_links",
  // 第22便⑤: メニューの項目ごとの準備中（院長だけ・/admin/publish）
  "portal_preparing",
  // 第26便: ポートフォリオの導入期（院長だけ・/admin/publish）
  "growth_intro_mode",
  // 第34便: 当番マスコットのお世話（全員共通）。書くのはサーバー（/api/mascot-care）だけ
  "mascot_care",
]);

// 前方一致で管理者のみ書き込み可（研修コンテンツ・院内資料の原本）
const ADMIN_ONLY_PREFIXES = [
  "content_", // content_diseases / content_drugs / content_quiz / content_contraindications
  "operations_", // operations_reception / operations_clerk / operations_counselor
  "biologics_",
  "paper_planes_", // 第105便: 紙飛行機（画面からは書けない・/api/paper-planes だけ）
  "deep_research", // deep_research_index / deep_research:<id>
  "derived_material", // derived_materials_index / derived_material:<id>
  "org_", // org_manuals / org_skillmaps / org_knowledges
];

// 前方一致以外の単発コンテンツキー（管理画面のマスタ編集のみ）
const ADMIN_ONLY_CONTENT_KEYS = new Set<string>([
  "skincare_items",
  "cosmetic_items",
  "pregnancy_drugs",
  "drug_interactions",
  "counseling_guides",
  "medical_fees",
  "expert_roles",
  "knowledge_docs",
  "staff_members",
]);

// サーバー専用キー（指示書157）。/api/content-store 経由では**読むことも書くこともできない**。
// menu_access は「誰がどのメニューを開けるか」＝機能の存在に直結する情報で、
// ログイン済みなら誰でも読める既定の扱い（読み取りは全キー一律）に置くと秘匿が崩れるため。
// 読み書きは lib/menu-access-server.ts（service-role）と、それを使う管理者専用APIだけ。
const SERVER_ONLY_KEYS = new Set<string>([
  // 第133便: 共有されていない提案は本人と管理者だけ（スタッフ用の読み取り口からは読ませない）
  "improvement_ideas",
  // 第130便: 読み書きは /api/admin/director-inbox だけ
  "director_inbox",
  // 第127便: 🤝 プロジェクト（外部メンバーも参加するため、スタッフ用の読み取り口からは読ませない）
  "partner_projects",
  // 第126便: 読み書きは /api/admin/staff-registry と名簿API（サーバー）だけ（在籍・育休などを含むため）
  "staff_registry",
  // 第105便: 読み書きは /api/admin/assignments だけ
  "assignment_notes",
  "assignments_history",
  // 第91便: 管理業務の定期化（読み書きは /api/admin/routines だけ）
  "admin_routines",
  "menu_access",
  // 第88便: AIの予算・上限の設定（読み書きは /api/admin/ai-assistant とサーバーの判定だけ）
  "ai_budget_settings",
  // 第84便: みんなの担当・役割（公開範囲「管理者だけ」の下書きを含むため。読むのは /api/role-board、書くのは /api/admin/role-board）
  "role_board",
  // 第37便: ごあいさつ・贈り物名簿（取引先の住所・電話。読み書きは /api/admin/gifts＝院長と任された人だけ）
  "gift_book",
  // 第153便: 休診日の段取り（読み書きは /api/kyushin だけ）
  "kyushin_plan",
  "team_history", // 第170便: 👥 チームの変更の記録（旧アプリ team_board_events）
  "team_plan", // 第169便: 👥 チーム（読み書きは /api/teams だけ）
  "locker_plan", // 第169便: 🔐 ロッカー・下駄箱（読み書きは /api/locker だけ）
  "yakuwari_plan", // 第167便: 🎭 役割（読み書きは /api/yakuwari だけ）
  "kyushin_plan_before_remap", // 第166便: 名簿外の付け替えの前の控え
  // 第40便: 連絡のグループ（だれが入っているか。読み書きは /api/messages・/api/admin/message-groups だけ）
  "message_groups",
  // 277: 院長は欲求サーベイの資料とデータを見る（ONにできるのは院長だけ＝/api/admin/needs-overview だけが書く）
  "needs_director_view",
  // 172: 価値観キーワードの操作ログ（管理者だけが閲覧。/api/admin/value-keywords/logs 経由のみ）
  "value_keywords_log",
  // 196: クリニックの歩み CSV 取り込みの操作ログ（/api/admin/clinic-metrics-import 経由のみ）
  "clinic_metrics_import_log",
  // 226 §3: ディープリサーチの回数の上限と、月ごとの回数。
  //   任された幹部が自分の上限・回数を書き換えられないよう、サーバー専用にする
  //   （読み書きは lib/deep-research/quota-server.ts と、それを使う管理者APIだけ）。
  "deep_research_config",
  "deep_research_usage",
]);

// 前方一致のサーバー専用キー（指示書182）。
// survey_history:<userId> はサーベイの履歴（本人の過去の結果・画像）。読み書きは
// lib/survey-history-server.ts と /api/profile/survey（本人）・育成カルテ（管理者・公開分のみ）だけ。
// 277: 院長は欲求サーベイの資料とデータを見る（スイッチ・文・確認の記録）。読み書きは needs-director-view-server.ts だけ
// 第88便: ai_meter_YYYY-MM（AIの利用の記録）もサーバー専用
// 第105便: paper_planes_ … 紙飛行機（受け取った人の受信箱・送った数）。読み書きは /api/paper-planes だけ
// 第160便: 日々の取り組み（daily_log:<userId>。公開範囲があるため読み書きは /api/daily だけ）
const SERVER_ONLY_PREFIXES = ["daily_log:", "survey_history:", "needs_director_ack:", "ai_meter_", "ai_assistant_usage_", "air_news_", "paper_planes_"];

export function isServerOnlyContentKey(key: string): boolean {
  return SERVER_ONLY_KEYS.has(key) || SERVER_ONLY_PREFIXES.some((p) => key.startsWith(p));
}

// 読むのは全員可だが、書くのは専用の管理者APIだけ（指示書172）。
// /api/content-store 経由の書き込みを管理者にも許すと、操作ログ（172-4）を残さずに変えられてしまう。
// 書き込みは lib/value-keywords-server.ts（設定の保存とログの追記を必ず対で行う）だけ。
// 271: portal_font_default も同じ（直した日時と人を残すため、/api/admin/font-default だけが書く）。
const SERVER_WRITE_ONLY_KEYS = new Set<string>(["value_keywords_config", "portal_font_default"]);

export function isServerWriteOnlyContentKey(key: string): boolean {
  return SERVER_WRITE_ONLY_KEYS.has(key);
}

/** 書き込みに管理者権限が必要なキーか */
export function isAdminOnlyContentKey(key: string): boolean {
  if (ADMIN_ONLY_KEYS.has(key)) return true;
  if (ADMIN_ONLY_CONTENT_KEYS.has(key)) return true;
  return ADMIN_ONLY_PREFIXES.some((p) => key.startsWith(p));
}

// キーの形式チェック（想定外の値でテーブル全体を触られないため）
const KEY_RE = /^[\w.:-]{1,128}$/;

export function isValidContentKey(key: unknown): key is string {
  return typeof key === "string" && KEY_RE.test(key);
}

// 前方一致取得を許可するプレフィックス（現状はスタッフプロフィール一覧のみ）
const ALLOWED_PREFIXES = ["staff_profile:"];

export function isAllowedContentPrefix(prefix: unknown): prefix is string {
  return typeof prefix === "string" && ALLOWED_PREFIXES.includes(prefix);
}
