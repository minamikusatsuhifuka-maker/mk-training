// 管理画面の項目一覧と委任の可否（指示書183 B）— 純関数・定義の正本
//
// 【判定の規則（183 B-2）】
//   権限・アカウント・AI／課金・機微な個人情報・監査の記録に関わるものは**院長のみ**（委任できない）。
//   それ以外（研修コンテンツ・お知らせ・画面構成などの「中身の編集」）は幹部に委任できる。
//
// 【保存形式】157の menu_access（content_store の `menu_access`・サーバー専用キー）を流用し、
//   menus["admin:<項目key>"].allowed_user_ids = 指名された幹部の userId
//   menus["karte:<幹部userId>"].allowed_user_ids = その幹部が見られる担当スタッフの userId（183 A）
// 指名の保存は院長（app_metadata.role === "admin"）だけ（/api/admin/delegation）。幹部は自分の権限を変えられない。
//
// 【判定の場所】
//   ・/admin/* と /api/admin/* は proxy.ts が項目ごとに判定し、指名の無い項目は実在しないパスと同じ応答にする（158）
//   ・/api/content-store の管理者専用キーの書き込みは、その項目に指名された幹部だけ通す（contentKeys/contentPrefixes）
//   ・/api/admin/<項目> の各ルートは requireAdminItem(項目key) でもう一度判定する（関門が外れても素通りさせない）

/** 人材育成研修（受講者の指定は、この項目の委任で行う） */
export const PEOPLE_TRAINING_ITEM_KEY = "people-training";

export type AdminItem = {
  /** 項目key（= /admin/<key> のパス。ダッシュボードは "dashboard"） */
  key: string;
  label: string;
  href: string;
  /** 幹部に委任できるか。false は院長のみ（🔒） */
  delegable: boolean;
  /** 分類の理由（報告と管理画面に出す） */
  reason: string;
  /** この項目の画面が書く content_store のキー（完全一致） */
  contentKeys?: readonly string[];
  /** この項目の画面が書く content_store のキー（前方一致） */
  contentPrefixes?: readonly string[];
  /** 管理画面のメニューには出さない（別の画面の中にある機能を分類表に載せるため） */
  hidden?: true;
};

export const ADMIN_ITEMS: readonly AdminItem[] = [
  { key: "dashboard", label: "📊 ダッシュボード", href: "/admin", delegable: true, reason: "入口。中身の編集はしない" },
  // 第36便: 設定の入口をひとつに（スタッフ画面／ポータルの中身／管理画面 に分けて案内するだけ。中身の編集はしない）
  { key: "setup", label: "⚙ 設定のまとめ", href: "/admin/setup", delegable: false, reason: "設定の入口（院長のみ）" },
  // 第36便: 管理画面の左のメニューの並び（241 のグループ。もとは「サイドバー構成」の下にあった）
  { key: "admin-menu", label: "🗂 管理画面のメニューの並び", href: "/admin/admin-menu", delegable: false, reason: "管理画面のメニューのグループ（院長のみ）" },
  {
    key: "portal",
    label: "📣 ポータルの中身（お知らせ・気づき・朝礼など）",
    href: "/admin/portal",
    delegable: true,
    reason:
      "お知らせ・投稿・レイアウトなどの中身。ただし「⚙ 機能（機能フラグ・ページ公開）」「📝 自己評価」「🤝 1on1ノート」「📊 共有ログ・貢献」は院長のみ（機能設定・個人の記録・監査）",
    contentKeys: [
      "portal_news",
      "portal_news_archive",
      "portal_hiyari",
      "portal_thankyou",
      "portal_policy",
      "portal_today_word",
      "portal_home_layout",
      "tasks_page_layout",
      "portal_quick_access",
      "portal_sidebar_mode",
      "hiyari_reports",
      "hiyari_reactions",
      "kizuki_posts",
      "kizuki_reactions",
      "manual_drafts",
      "manual_draft_reactions",
      "chorei_data",
      "chorei_reactions",
      "benkyokai_posts",
      "benkyokai_reactions",
      "portal_library",
      "portal_library_log",
      "portal_news_reactions",
      "weekly_questions",
      "portal_question_schedule",
      "onboarding_template",
      "character_settings",
      "character_order",
      "portal_mascot_duty",
    ],
  },
  // 第22便⑤: メニューの画面ごとの公開／準備中（機能スイッチを含むので院長のみ）
  {
    key: "publish",
    label: "👁 スタッフに見せる画面（公開・準備中）",
    href: "/admin/publish",
    delegable: false,
    reason: "どの画面をスタッフに見せるか（機能スイッチを含む＝機能設定）",
    contentKeys: ["portal_preparing", "growth_intro_mode"],
  },
  { key: "nav", label: "🧭 スタッフのメニューの並び", href: "/admin/nav", delegable: true, reason: "メニューの並びと表示名", contentKeys: ["portal_nav_config", "portal_nav_config_v2"] },
  { key: "knowledge-system", label: "🏛️ 組織知識ベース管理", href: "/admin/knowledge-system", delegable: true, reason: "研修コンテンツ", contentPrefixes: ["org_"] },
  { key: "ai-background", label: "🧭 背景情報・理念管理", href: "/admin/ai-background", delegable: false, reason: "AIに注入する背景情報（AI設定）" },
  { key: "knowledge", label: "📚 知識ベース管理", href: "/admin/knowledge", delegable: true, reason: "研修コンテンツ", contentKeys: ["knowledge_docs"] },
  { key: "diseases", label: "🦠 疾患管理", href: "/admin/diseases", delegable: true, reason: "研修コンテンツ", contentKeys: ["content_diseases"] },
  { key: "drugs", label: "💊 薬剤管理", href: "/admin/drugs", delegable: true, reason: "研修コンテンツ", contentKeys: ["content_drugs"] },
  { key: "quiz", label: "❓ クイズ管理", href: "/admin/quiz", delegable: true, reason: "研修コンテンツ", contentKeys: ["content_quiz"] },
  { key: "contraindications", label: "⚠️ 禁忌管理", href: "/admin/contraindications", delegable: true, reason: "研修コンテンツ", contentKeys: ["content_contraindications"] },
  { key: "counseling", label: "💬 カウンセリング管理", href: "/admin/counseling", delegable: true, reason: "研修コンテンツ", contentKeys: ["counseling_guides"] },
  { key: "cosmetic", label: "✨ 美容施術管理", href: "/admin/cosmetic", delegable: true, reason: "研修コンテンツ", contentKeys: ["cosmetic_items"] },
  { key: "skincare", label: "🧴 スキンケア管理", href: "/admin/skincare", delegable: true, reason: "研修コンテンツ", contentKeys: ["skincare_items"] },
  { key: "pregnancy", label: "🤰 妊娠授乳管理", href: "/admin/pregnancy", delegable: true, reason: "研修コンテンツ", contentKeys: ["pregnancy_drugs"] },
  { key: "interactions", label: "⚡ 相互作用管理", href: "/admin/interactions", delegable: true, reason: "研修コンテンツ", contentKeys: ["drug_interactions"] },
  { key: "medical-fees", label: "💴 算定点数管理", href: "/admin/medical-fees", delegable: true, reason: "研修コンテンツ", contentKeys: ["medical_fees"] },
  { key: "operations", label: "📋 業務チェック管理", href: "/admin/operations", delegable: true, reason: "業務手順", contentPrefixes: ["operations_"] },
  { key: "staff-members", label: "👥 スタッフ管理", href: "/admin/staff-members", delegable: true, reason: "名簿（タスクの担当者候補・ポートフォリオの入口）と氏名の変更（氏名のみ・連絡先は含まない）", contentKeys: ["staff_members"] },
  // 第37便: 年賀状・暑中見舞い・お歳暮・お中元の名簿と毎年の記録（マルチタスク業務）。取引先の住所が入るため任された人だけ
  { key: "flowers", label: "💐 お花の演出", href: "/admin/flowers", delegable: false, reason: "チワワの部屋の季節のお花・スタッフの誕生月の花束・お誕生日当日のチワワのひとこと（当院のお誕生日にお花を贈る文化）" },
  { key: "air-news", label: "📰 A.I.R.通信", href: "/admin/air-news", delegable: false, reason: "毎朝8時のA.I.R.通信の情報源（利用条件のメモつき）・件数・今すぐ作る・医療情報の確認・配信の結果" },
  // 第150便: ポータルとAI院長を、いつも良くし続ける仕組み（毎日・毎週・毎月）
  { key: "pdca", label: "🔄 改善のPDCA", href: "/admin/pdca", delegable: false, reason: "みんなの声・議題・AIの利用と減った時間を見て、次にすることを自動で提案。A.I.R.通信・ディープリサーチ・AI院長のPDCAへの入口" },
  { key: "ai-hub", label: "✨ AIの管理", href: "/admin/ai-hub", delegable: false, reason: "AIアシスタントの使う／使わない・文章のひな形・利用回数とエラー・院内で使っているAIの一覧・AIの種類（AI設定）・個人情報の歯止め・外部サービスとのつながり" },
  { key: "role-board", label: "🧑‍🤝‍🧑 みんなの担当・役割", href: "/admin/role-board", delegable: false, reason: "担当業務の追加・編集、担当者（主担当・副担当）、相談先、担当期間、関係する機能、公開範囲、引き継ぎ、担当者別・業務別の一覧、変更履歴" },
  { key: "quote-of-day", label: "📜 今日の格言の指定", href: "/admin/quote-of-day", delegable: false, reason: "ホーム・朝礼に出す今日の格言（登録済みの200件から、日付ごとに指定。指定が無い日は順番どおり）" },
  { key: "quality-world", label: "🖼 上質世界の壁（チワワの部屋）", href: "/admin/quality-world", delegable: false, reason: "チワワの部屋の壁に飾る上質世界（価値観・クリニック・家族・仲間・歩み・未来の美容棟・願望・ビジョン）の題名・ひとこと・開く画面・願望の言葉" },
  { key: "gifts", label: "📇 関係先の名簿（取引先・年賀状）", href: "/admin/gifts", delegable: true, reason: "スタッフ以外で関わる方（取引先・連携先・士業など）の連絡先・院内の担当・先方の担当の移り変わりと、年賀状・暑中見舞い・お歳暮・お中元の記録" },
  // 第158便: 🗓️ 休診日管理（休診日ごとの希望・確定・記録を一画面で。担当＝河村が確定する。院長と河村は同じ権限）
  { key: "teams", label: "👥 チーム", href: "/admin/teams", delegable: true, reason: "チーム（常設・プロジェクト）を作る・しまう。メンバー・取り組みを直す。旧院内アプリ（チームボード）からの取り込み" },
  { key: "locker", label: "🔐 ロッカー・下駄箱", href: "/admin/locker", delegable: true, reason: "置き場ごとの地図でロッカー・下駄箱を使う人・番号・使う／使わないを直す。旧院内アプリからの取り込み" },
  { key: "yakuwari", label: "🎭 役割管理", href: "/admin/yakuwari", delegable: true, reason: "研修・院内イベントの企画ごとの役割・指名・希望・抽選・担当表。公開の状態（したく中・受付中・受付終了・担当決定）を一目で見て切り替える。旧院内アプリからの取り込み" },
  { key: "kyushin", label: "🗓️ 休診日管理", href: "/admin/kyushin", delegable: true, reason: "休診日ごとの出勤希望・未回答・確定・午前午後の人数・記録を一画面で。Googleカレンダーから取り込む・休診日の追加と編集・出勤の確定・担当の設定・メンバーの勤務曜日と対象・データ移行とバックアップ" },
  { key: "task-categories", label: "🏷️ タスクの設定（分類・リンク）", href: "/admin/task-categories", delegable: true, reason: "タスクの分類と、あわせて使う場所のリンク", contentKeys: ["task_category_config", "task_related_links"] },
  // 197: 1on1の事前アンケートの質問。1on1は「個人の記録」の系統なので院長のみ（183 B-2・/admin/portal の🤝1on1タブと同じ扱い）
  {
    key: "presurvey",
    label: "📝 1on1の事前アンケートの質問",
    href: "/admin/presurvey",
    delegable: false,
    reason: "1on1（個人の記録）の設問設計。院長のみ",
    contentKeys: ["one_on_one_presurvey_config"],
  },
  // 204 §5: 事前アンケートの**回答の閲覧だけ**を幹部に任せられる（質問の編集は上の presurvey＝院長のみ）。
  //   任せても見られるのは「担当に指定したスタッフの分だけ」（判定は presurvey-access-server）。
  //   パスを /admin/presurvey とは別の区切りにしているのは、proxy が /admin/<第1区切り> で
  //   項目を引くため（/admin/presurvey/... にすると質問の編集と同じ項目＝院長のみになってしまう）。
  // 205: 1on1の日程調整。226 §0-1 の院長の決定で**委任できる**ようにした。
  //   任された人は院長の代わりに院長の1on1の日程を管理する（期間・枠づくり・休みのブロック・予約の確認）。
  //   幹部自身の枠は作らない（この画面が扱うのは院長の日程だけ）。
  //   事前アンケートの**回答**は別項目（presurvey-answers）なので、この委任だけでは見られない。
  {
    key: "one-on-one-slots",
    label: "🗓 1on1の日程",
    href: "/admin/one-on-one-slots",
    delegable: true,
    reason: "1on1の枠と予約（誰がいつ面談するか＝個人の記録）。",
  },
  {
    key: "presurvey-answers",
    label: "📝 1on1の事前アンケートの回答",
    href: "/admin/presurvey-answers",
    delegable: true,
    reason: "担当に指定したスタッフの回答の閲覧だけ（質問の編集・他のスタッフの回答は含まない）",
  },
  // 228 §3・§4: イベントの出欠と参加の記録。任された人は、すべてのイベントの出欠の一覧（スタッフの画面）と、
  //   参加の確定・直し・この画面の参加の記録（いつ・誰が・どのイベントに参加したか）を見られる。既定は誰もいない。
  //   判定は requireAdminItem（この画面とAPI）と notices-server の canSeeRsvpList（スタッフの画面のAPI）。
  {
    key: "notice-attendance",
    label: "📣 イベントの出欠・参加記録",
    href: "/admin/notice-attendance",
    delegable: true,
    reason: "イベントの出欠と参加の記録（誰がいつ参加したか＝個人の記録）。",
  },
  // 人材育成研修（欲求別成長支援ガイド STEP3-2）。院長が「⚙ 委任」で受講者（幹部）を指定・解除する。
  //   指定された人は「📘 欲求別成長支援ガイド」（/admin/people-training/guide）も見られる。
  //   ガイドは同じ区切り（/admin/people-training/...）の下に置き、proxy と API の判定をこの項目1つに揃えた。
  //   スタッフの欲求の値・診断結果は、ガイドにも研修にも出さない。
  {
    key: PEOPLE_TRAINING_ITEM_KEY,
    label: "🎓 人材育成研修",
    href: "/admin/people-training",
    delegable: true,
    reason: "院長が指定した管理者向けの研修（欲求別成長支援ガイド STEP3-2）。ここで任せた人が受講者になり、「📘 欲求別成長支援ガイド」も見られる。スタッフの診断結果は含まない",
  },
  // 250 §3: ガントチャート（スタッフの画面 /gantt）で計画を足す・直す・消す・並べ替えができる人。既定は誰もいない。
  //   見るのはスタッフ全員。分類を直すのは院長だけ（委任しても分類は直せない）。判定は gantt-server の authorizeGantt。
  //   管理画面の中に画面は無いので、メニューには出さない（hidden）。
  {
    key: "gantt",
    label: "🏁 年間計画",
    href: "/gantt",
    delegable: true,
    reason: "計画（院の取り組み・行事・採用と教育など）を書くこと。分類の編集は含まない（院長のみ）",
    hidden: true,
  },
  // 253 §4: 当院の歩み（スタッフの画面 /ayumi）で出来事を足す・直す・消す、ガントチャートから残す、声を消す人。既定は誰もいない。
  //   入口の文を直すのは院長だけ（委任しても直せない）。判定は ayumi-server の authorizeAyumi。管理画面の中に画面は無い（hidden）。
  {
    key: "ayumi",
    label: "📜 当院の歩み",
    href: "/ayumi",
    delegable: true,
    reason: "当院の歩み（歴史の年表）の出来事を書くこと。入口の文（創業の歴史・精神）の編集は含まない（院長のみ）",
    hidden: true,
  },
  // 270 §2-2: 成長の道しるべの中身（ステップ・技能の業務一覧・学びのステップ・学びの地図・【院長が直す】の印）を直す人。既定は誰もいない。
  //   判定は requireAdminItem（この画面と /api/admin/michishirube）。保存は clinic_staff_growth（content_store のキーは持たない）。
  {
    key: "michishirube",
    label: "🧭 成長の道しるべ（中身）",
    href: "/admin/michishirube",
    delegable: true,
    reason: "成長の道しるべ（段ごとのステップ・技能の業務一覧・学び）の中身の編集。スタッフ一人ひとりの進み具合は含まない",
  },
  // 271 §2: 全員の既定のフォント（種類と大きさ）を決める人。既定は誰もいない。
  //   「⚙ 機能」タブは院長だけ（委任できない）ので、任せられるよう独立した画面にした。保存は /api/admin/font-default だけ。
  {
    key: "font-default",
    label: "🔤 全員の既定のフォント",
    href: "/admin/font-default",
    delegable: true,
    reason: "画面の見た目（フォントの種類と文字の大きさ）の既定。一人ひとりの選択は含まない（本人だけが変えられる）",
  },
  { key: "staff-accounts", label: "🔐 アカウント招待", href: "/admin/staff-accounts", delegable: false, reason: "アカウント・招待コード・仮パスワード（権限・アカウント）" },
  {
    key: "profile-fields",
    label: "🪪 プロフィール項目管理",
    href: "/admin/profile-fields",
    delegable: true,
    reason: "プロフィールの項目・役職・価値観の語（表示の設定）",
    contentKeys: ["profile_field_config", "profile_role_config", "members_card_config"],
  },
  { key: "biologics", label: "💉 生物学的製剤管理", href: "/admin/biologics", delegable: true, reason: "研修コンテンツ", contentPrefixes: ["biologics_"] },
  { key: "expert", label: "⭐ エキスパート要件管理", href: "/admin/expert", delegable: true, reason: "研修コンテンツ", contentKeys: ["expert_roles"] },
  // 226 §0-2: 院長の決定で**委任できる**ようにした。任された人は1人あたり月◯回まで（初期値30・院長が変えられる）。
  //   回数の判定はサーバー（lib/deep-research/quota-server.ts）。画面に出す説明の数字は設定の値を使う。
  { key: "deep-research", label: "🔬 ディープリサーチ", href: "/admin/deep-research", delegable: true, reason: "AIの利用（課金）。" },
  { key: "changelog", label: "📝 更新履歴", href: "/admin/changelog", delegable: true, reason: "閲覧のみ" },
  { key: "settings", label: "⚙️ AI設定", href: "/admin/settings", delegable: false, reason: "AIのプロバイダ・モデル設定（AI／課金）" },
  { key: "delegation", label: "🔑 任せる機能・育成の担当", href: "/admin/delegation", delegable: false, reason: "権限・指名の設定そのもの" },
  // 189: 経歴・入職時の想いの一括削除の本人確認。院長のみ（機微な個人情報の削除）
  { key: "delete-password", label: "🗑 削除用パスワードの設定", href: "/admin/delete-password", delegable: false, reason: "一括削除の本人確認（機微な個人情報の削除）" },
  // 191: 検証用アカウントと架空データの作成・削除（アカウント＝権限）
  { key: "test-seed", label: "🧪 検証用データ", href: "/admin/test-seed", delegable: false, reason: "アカウントの作成・削除（権限・アカウント）" },
  // 201: 院長の四象限マトリクス（プライオリティマネジメント）。院長のみ・委任不可。
  //   タスクの本文（やること・メモ・9マス）は院長の思考そのもので、スタッフの画面には一切出さない。
  //   保存先は private_store（owner_id＝院長）なので content_store のキーは持たない。
  { key: "priority-matrix", label: "🧭 四象限マトリクス", href: "/admin/priority-matrix", delegable: false, reason: "院長が注力することを決めるための記録（機微な個人の記録）" },
  // 192: 院内端末の登録・番号ログインの開始（ログインの守りに関わる＝権限）
  { key: "terminals", label: "🖥 院内端末", href: "/admin/terminals", delegable: false, reason: "院内端末の登録・番号ログインの開始／停止（ログインの守り）" },
  // 184: 採用資料（履歴書・適性検査）は育成カルテの中の機能。院長のみ（179の決定）で委任できない
  { key: "hiring-docs", label: "📁 採用資料（履歴書・適性検査・経歴）", href: "/staff-growth", delegable: false, reason: "履歴書原本・適性検査・経歴（機微な個人情報）", hidden: true },
] as const;

/** 管理画面のメニューには出ないが /admin 配下に存在するものは無い（存在すればここに足して分類する） */

export const ADMIN_MENU_PREFIX = "admin:";
export const KARTE_MENU_PREFIX = "karte:";

export function adminMenuKey(itemKey: string): string {
  return `${ADMIN_MENU_PREFIX}${itemKey}`;
}

export function karteMenuKey(managerUserId: string): string {
  return `${KARTE_MENU_PREFIX}${managerUserId}`;
}

export function findAdminItem(key: string): AdminItem | undefined {
  return ADMIN_ITEMS.find((i) => i.key === key);
}

/** /admin/<seg>/... → 項目key（/admin は dashboard）。/admin 配下でなければ null */
export function adminItemKeyForPath(pathname: string): string | null {
  if (pathname === "/admin" || pathname === "/admin/") return "dashboard";
  if (!pathname.startsWith("/admin/")) return null;
  const seg = pathname.slice("/admin/".length).split("/")[0];
  return seg || "dashboard";
}

/**
 * /api/admin/<seg>/... → その API を使える項目key。
 * ここに無い /api/admin ルートは院長のみ（アカウント・AI・監査ログなど）。
 * "my-items" はログイン済みなら誰でも（自分の指名内容だけを返す）。
 */
const API_ITEM_MAP: Record<string, string> = {
  gifts: "gifts",
  "value-keywords": "profile-fields",
  // 204 §5: 回答の一覧・本文を返すAPI（院長＋委任された幹部）
  "presurvey-answers": "presurvey-answers",
  // 226: 1on1の日程・ディープリサーチ（配下のサブルートもこの1行で判定される）
  "one-on-one-slots": "one-on-one-slots",
  "deep-research": "deep-research",
  // 228: イベントの参加の記録（院長＋委任された幹部）
  "notice-attendance": "notice-attendance",
  // 人材育成研修とガイド（院長・管理者＋受講者に指定された人）
  "people-training": PEOPLE_TRAINING_ITEM_KEY,
  // 270: 成長の道しるべの中身（院長＋任された人）
  michishirube: "michishirube",
  // 271: 全員の既定のフォント（院長＋任された人）
  "font-default": "font-default",
};

export function adminItemKeyForApiPath(pathname: string): string | null {
  if (!pathname.startsWith("/api/admin/")) return null;
  const seg = pathname.slice("/api/admin/".length).split("/")[0];
  return API_ITEM_MAP[seg] ?? null;
}

/** ログイン済みなら誰でも呼べる /api/admin 配下のルート（自分の情報だけを返す） */
export const ADMIN_API_SELF_PATHS = ["/api/admin/my-items"];

/** 指名された項目の集合で、そのキーを書いてよいか */
export function canDelegatedItemsWriteKey(itemKeys: readonly string[], contentKey: string): boolean {
  for (const k of itemKeys) {
    const item = findAdminItem(k);
    if (!item || !item.delegable) continue;
    if (item.contentKeys?.includes(contentKey)) return true;
    if (item.contentPrefixes?.some((p) => contentKey.startsWith(p))) return true;
  }
  return false;
}

/** 委任できる項目keyだけに絞る（保存前の検証） */
export function delegableItemKeys(): string[] {
  return ADMIN_ITEMS.filter((i) => i.delegable).map((i) => i.key);
}

/**
 * ポータル管理（/admin/portal）の中で院長だけが開けるタブ（183 B-2）。
 * ⚙機能＝機能フラグ・ページ公開設定／自己評価・1on1＝個人の記録／共有ログ・貢献＝人ごとの集計。
 */
export const PORTAL_TABS_ADMIN_ONLY: readonly string[] = ["features", "selfReview", "oneOnOne", "contrib"];
