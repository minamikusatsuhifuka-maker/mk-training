// 機能フラグ基盤（指示書103）
// 新機能を「実装済みだが非表示」の状態で安全に保持するためのフラグ集。
// content_store の単一キー portal_feature_flags に { features, updatedAt } で保存。
// - キー未存在時は全機能OFF（フェイルセーフ）。
// - features 内の未知IDは無視・欠けているIDはOFF扱い（前方互換）。
// - 既存の portal_features（実装済みUIの表示スイッチ・既定ON）とは別物で併存する。
//   こちらは「未リリース機能の解禁」用で既定OFF。実装パターンは portal-features.ts を踏襲。
// 管理UIは /admin/portal「⚙ 機能」タブ下部の「機能の表示設定」セクション。

import { loadPortalObject, savePortalObject } from "./portal-store";
// 227 §1: 「わたしの可能性ノート」の説明に、本人に見えるタブをそのまま並べる
import { visibleGrowthTabs } from "./growth-tabs";

export const FEATURE_FLAGS_KEY = "portal_feature_flags";

// 機能ID（指示書103で固定・以後のフェーズ（指示書104〜114想定）で変更禁止）
export const FEATURE_IDS = [
  "hiyari",
  "kizuki",
  "thanks",
  "manual_draft",
  "chorei",
  "benkyokai",
  "self_review",
  "one_on_one",
  // 221: 1on1の書き起こしの取り込み（AI）。既定OFF・院長と検証用アカウントはプレビューで使える
  "one_on_one_transcript",
  "onboarding",
  "calendar",
  "hr_portal", // 人事制度ポータル（指示書116・Phase 5）
  "events", // イベント機能（指示書132・Phase 5）
  // ── お楽しみ演出パック（指示書146・5演出それぞれ独立フラグ・既定OFF）──
  "mascot_duty", // 146-A: 月替わりマスコット当番
  "slogan_show", // 146-B: 月初のスローガン発表演出
  "monthly_digest", // 146-C: 分かち愛マンスリーダイジェスト
  "seasonal_skin", // 146-D: 季節の装飾
  "anniversary", // 146-E: 入職記念日・誕生日のお祝い
  // ── スタッフ育成カルテ 第1便（指示書179）──
  "growth_record", // 179-C: 本人ページ「わたしの可能性ノート」（学び・目標・1on1の約束）。既定OFF＝説明後に院長がON
  // ── 1on1の事前アンケート（指示書197・197-補）──
  "one_on_one_presurvey", // 197: 本人が1on1の前に答える9問（/one-on-one/presurvey）。既定OFF＝説明後に院長がON
  // 204 §6-2: 知らせをメールでも送る切り替え（画面表記は206 Aで改名）。**既定OFF**。
  //   197 C-2 で足したこのフラグをそのまま使う（新しいフラグは作らない）。
  //   送信の設定（RESEND_API_KEY）が無い間は、ONにしても送られない（理由を返すだけ）。
  "presurvey_alert_email",
  // ── 1on1の日程調整（指示書205）──
  // 院長が枠を作り、スタッフが自分で予約する（/one-on-one/booking）。**既定OFF**。
  // OFFの間はスタッフに出さず、1on1の予定の知らせ（前日・当日）も送らない。
  "one_on_one_booking",
  // 240: 1on1カレンダー（いつ・誰が1on1かをスタッフ全員で見る）。**既定OFF**。OFFの間は院長と検証用アカウントだけ
  "one_on_one_calendar",
  // 243: 院長のGoogleカレンダーの予定を院内カレンダーに出す。**既定OFF**。OFFの間は院長と検証用アカウントだけ
  "director_calendar",
  // 245: 院長のGoogleカレンダーの「予定あり」の時間は1on1を予約できないようにする。**既定OFF**（画面ではない・判定はサーバー）
  "director_calendar_busy",
  // ── お知らせ・イベント（指示書228）──
  // 画像・ファイルを貼れるお知らせと、出欠をとるイベント（/notices）。**既定OFF**。
  // OFFの間は院長と検証用アカウントだけが使える（プレビュー・判定はサーバー）。
  "notices",
  // 228 §5: お知らせ・イベントの知らせをメールでも送る。**既定OFF**。
  //   OFFでもアプリ内の知らせ（一覧の印・メニューの印・ホームの帯）は出る。
  "notices_email",
  // ── ガントチャート（指示書250）──
  // いろいろな計画を月・四半期・年でスタッフ全員と共有する（/gantt）。**既定OFF**。
  // OFFの間は院長と検証用アカウントだけが見られる（プレビュー・判定はサーバー）。
  "gantt",
  // ── 当院の歩み（指示書253）──
  // ガントチャートから残した出来事と、開業などの過去の出来事の年表（/ayumi）。**既定OFF**。
  // OFFの間は院長と検証用アカウントだけが見られる。院長が入口の【P.30】を書き足し、出来事を入れてからON。
  "ayumi",
  // ── 成長の道しるべ（指示書270）──
  // 8段のはしご・段ごとのステップ・技能の4段階・学びの地図（/michishirube）と、可能性ノートの「🧭 道しるべ」タブ。**既定OFF**。
  // OFFの間は院長と検証用アカウントだけが見られる（判定はサーバー）。
  "michishirube",
  // ── 休診日（第155便）──
  // 今の休診日アプリ（kyushin-dandori）をポータルへ移す（/kyushin）。**既定OFF**。
  // OFFの間は院長・任された人・調整役・検証用アカウントだけが見られる（移行と動作確認のあいだ、スタッフは今のアプリを使う）。
  "kyushin",
  // ── 役割（第167便）── 旧院内アプリ「役割の希望と担当表」の統合。**既定OFF**
  "yakuwari",
  // ── ロッカー・下駄箱・チーム（第169便）── **既定OFF**
  "locker",
  "teams",
  // ── 日々の取り組み（第160便）──
  // 今日の記録（日報）・みんなの記録・引継ぎ（/daily）。**既定OFF**。OFFの間は院長・河村・検証用アカウントだけ。
  "daily",
] as const;
export type FeatureId = (typeof FEATURE_IDS)[number];

// ── ページの公開スイッチ（指示書124）──
// 既存ページの「公開/非公開」制御。10機能（解禁型・既定OFF）と逆で【既定ON】。
// 保存データにIDが欠落していてもON扱い＝デプロイ直後・設定未保存でも既存ページは
// 従来どおり表示される（院長決定・最重要）。グループIDは複数ページで共有する。
export const PAGE_FLAG_IDS = [
  "page_members",
  "page_philosophy",
  "page_corporate_book", // コーポレートブック閲覧（指示書131・理念系=初日公開想定）
  "group_medical",
  "group_beauty",
  "page_tasks",
  "page_goals",
  "page_news_history",
  "page_operations",
  "page_library",
  "page_medical_fees",
  "page_expert",
  "page_growth_builder",
  "group_roles",
  "group_learning",
  "page_ai_incho",
] as const;
export type PageFlagId = (typeof PAGE_FLAG_IDS)[number];

// ナビ・ゲートが扱う全フラグID（10機能＋ページ公開スイッチ）
export type PortalFlagId = FeatureId | PageFlagId;
export const ALL_FLAG_IDS: readonly PortalFlagId[] = [
  ...FEATURE_IDS,
  ...PAGE_FLAG_IDS,
];

export type FeatureFlags = Record<PortalFlagId, boolean>;

// 既定値の正本（指示書124）: 10機能=false（解禁型）／page系=true（公開型）。
// getFeatureFlags はここから開始して保存値を上書きするため、
// 「キー未保存」「ID欠落」「取得失敗」「ロード前」のすべてがこの既定に倒れる。
export const DEFAULT_FEATURE_FLAGS: FeatureFlags = {
  hiyari: false,
  kizuki: false,
  thanks: false,
  manual_draft: false,
  chorei: false,
  benkyokai: false,
  self_review: false,
  one_on_one: false,
  one_on_one_transcript: false, // 221（既定OFF）
  onboarding: false,
  calendar: false,
  hr_portal: false, // 初期OFF（院長検証→ONでスタッフ公開・指示書116）
  events: false, // 初期OFF（解禁型・指示書132）
  mascot_duty: false, // 146-A
  slogan_show: false, // 146-B
  monthly_digest: false, // 146-C
  seasonal_skin: false, // 146-D
  anniversary: false, // 146-E
  growth_record: false, // 179-C（記録する項目と目的をスタッフに説明してからON）
  one_on_one_presurvey: false, // 197（質問の内容と「評価に使わない」ことを説明してからON）
  presurvey_alert_email: false, // 197 C-2（178のメール設定が終わってから）
  one_on_one_booking: false, // 205（枠の作り方とスタッフへの案内を説明してからON）
  one_on_one_calendar: false, // 240（既定OFF）
  director_calendar: false, // 243（既定OFF・院長が見え方を確かめてからON）
  director_calendar_busy: false, // 245（既定OFF・243のつながりを確かめてから院長がON）
  notices: false, // 228（既定OFF）
  notices_email: false, // 228 §5（既定OFF・178のメール設定が終わってから）
  gantt: false, // 250（既定OFF）
  ayumi: false, // 253（既定OFF）
  michishirube: false, // 270（既定OFF）
  locker: false, // 第169便（既定OFF）
  teams: false, // 第169便（既定OFF）
  yakuwari: false, // 第167便（既定OFF・取り込みと動作確認のあと院長がON）
  daily: false, // 第160便（既定OFF・動作確認が済んでから院長がON）
  kyushin: false, // 第155便（既定OFF・移行と動作確認が済んでから院長がON）
  page_members: true,
  page_philosophy: true,
  page_corporate_book: true,
  group_medical: true,
  group_beauty: true,
  page_tasks: true,
  page_goals: true,
  page_news_history: true,
  page_operations: true,
  page_library: true,
  page_medical_fees: true,
  page_expert: true,
  page_growth_builder: true,
  group_roles: true,
  group_learning: true,
  page_ai_incho: true,
};

// 227 §1: 本人に見えるタブ（「🔒 基本情報」は本人には出ない）を、画面の表記どおり並べた文字列。
//   書き写さず growth-tabs.ts（正本）から作る＝タブが変われば⚙ 機能の説明も一緒に変わる。
const MY_GROWTH_TABS_TEXT = visibleGrowthTabs({ basic: false, michishirube: false }) // 270: 道しるべは別のスイッチ
  .map((t) => t.label)
  .join("・");

// 機能定義一覧（管理画面と将来のナビ登録の両方がここを参照する。二重定義禁止）
export type FeatureMeta = {
  id: FeatureId;
  label: string;
  description: string;
  phase: 1 | 2 | 3 | 4 | 5;
};

export const FEATURE_META: FeatureMeta[] = [
  { id: "hiyari", label: "ヒヤリハット報告", description: "気づいた人が組織を救う、安全の分かち合い", phase: 1 },
  { id: "kizuki", label: "日々の気づき投稿", description: "小さな「あれ?」を言葉にする場", phase: 1 },
  { id: "thanks", label: "サンクスカード", description: "感謝を見える形で贈り合う", phase: 1 },
  { id: "manual_draft", label: "マニュアル下書き", description: "未来の仲間への贈り物を書く場", phase: 2 },
  { id: "chorei", label: "朝礼サポート", description: "輪番と学び共有の記録", phase: 2 },
  { id: "benkyokai", label: "勉強会アーカイブ", description: "月1勉強会の資料と学びの蓄積", phase: 2 },
  { id: "self_review", label: "自己評価シート", description: "半期面談・年次対話の入口", phase: 3 },
  { id: "one_on_one", label: "1on1ノート", description: "伴走の対話を記録する場", phase: 3 },
  { id: "one_on_one_transcript", label: "1on1の書き起こしの取り込み（AI）", description: "1on1の書き起こしを貼り付け（またはファイルで取り込み）、AIがまとめと記録欄の下書きを作る。書き起こしの原文は保存しない。使えるのは院長と、担当スタッフの1on1を記録する管理者だけ（同意は院長が口頭で説明していただく。アプリに同意の印はない）", phase: 5 },
  { id: "onboarding", label: "オンボーディング", description: "新しい仲間の最初の道しるべ", phase: 4 },
  { id: "calendar", label: "院内カレンダー", description: "勉強会・イベントの予定共有", phase: 4 },
  { id: "hr_portal", label: "人事制度ポータル", description: "等級・評価・給与・ステージ移行の閲覧とFAQ・検索", phase: 5 },
  { id: "events", label: "イベント", description: "行事・思い出の記録（資料と写真をクリニックの歴史として蓄積）", phase: 5 },
  { id: "mascot_duty", label: "月替わりマスコット当番", description: "毎月の当番キャラをホームに常駐表示（月初に1回お披露目）", phase: 5 },
  { id: "slogan_show", label: "月間スローガン発表演出", description: "月初の初回アクセス時にキャラが今月の意識目標を運んでくる", phase: 5 },
  { id: "monthly_digest", label: "分かち愛マンスリーダイジェスト", description: "前月のありがとう・気づき・良いこと共有を1枚に（実投稿の抜粋のみ）", phase: 5 },
  { id: "seasonal_skin", label: "季節の装飾", description: "月ごとのささやかな飾り（桜・あじさい・紅葉・雪など）", phase: 5 },
  { id: "anniversary", label: "記念日のお祝い", description: "入職記念日・誕生日に本人のホームだけでお祝い（誕生日は本人が設定した場合のみ）", phase: 5 },
  { id: "growth_record", label: "私のポートフォリオ（旧 わたしの可能性ノート）", description: `本人が ${MY_GROWTH_TABS_TEXT} を見て書けるページ（/my-growth）。記録する項目と目的を説明してからONにする`, phase: 5 },
  { id: "one_on_one_presurvey", label: "1on1の事前アンケート", description: "本人が1on1の前に答える9問（/one-on-one/presurvey）。回答は1on1画面のRWDEPの各欄の隣に並ぶ。評価には使わないことを説明してからONにする", phase: 5 },
  { id: "one_on_one_booking", label: "1on1の日程調整", description: "院長が実施期間・曜日・時間帯・刻みを決めて枠を作り、スタッフが空き枠を自分で予約する（/one-on-one/booking）。予約は「次回1on1の予定」として登録され、事前アンケートの期限もそこから決まる。スタッフが自分で予約・変更・取り消しできるのは実施日の4日前まで。ONにすると1on1の前日・当日の朝8時に予定の知らせも出る", phase: 5 },
  // 206 A: 名前を中身に合わせた。このスイッチ1つで204と205の両方のメールが決まるため、
  //   旧名「事前アンケートの知らせをメールでも送る」では205のメールも兼ねていることが伝わらなかった。
  //   **保存しているキー（presurvey_alert_email）と今の状態は変えていない**（表示だけの変更）。
  { id: "one_on_one_calendar", label: "🗓 1on1カレンダー", description: "ログインしたスタッフ全員に、メニュー「🗓 1on1カレンダー」（/one-on-one/calendar）で、「🗓 1on1の日程」で確定している予約の日時と名前だけを出す（📋 リスト・🗓 月表示）。空いている枠・院長の予定がある日・面談する側の名前・1on1の中身（事前アンケート・記録・まとめ）は出さない。検証用アカウントの予約は、院長と検証用アカウントにだけ出す。ONにすると「🗓 1on1の予約」に「予約した日時と名前は、1on1カレンダーでスタッフ全員に表示されます。」の文も出る", phase: 5 },
  { id: "director_calendar", label: "院長の予定を院内カレンダーに出す", description: "ログインしたスタッフ全員に、「🗓 院内カレンダー」で院長のGoogleカレンダーの予定を、色を変えて出す（📋 リスト・🗓 月表示・週表示・日付を押したとき）。1件ごとに出すのは時刻と題名だけ（場所・説明・参加者は出さない）。Googleカレンダーで「非公開」にした予定は、題名を出さず時刻と「院長の予定」だけ。「🗓 1on1カレンダー」には出さない。OFFの間は、院長と検証用アカウントにだけ出る", phase: 5 },
  { id: "director_calendar_busy", label: "院長のGoogleカレンダーの予定がある時間は1on1を予約できないようにする", description: "院長のGoogleカレンダーで「予定あり」になっている予定と少しでも重なる1on1の枠は、「🗓 1on1の予約」で、ほかの人が予約済みの枠と同じく出さない（理由・題名は出さない）。予約する瞬間にもサーバーでもう一度確かめ、ふさがっていれば断る（スタッフが日程を変えるとき・院長や任された管理者が予約を入れる・動かすときも同じ）。「空き時間」の予定ではふさがない（終日の予定はふつう「空き時間」）。枠は消さず、Googleカレンダーで予定を消したり動かしたりすれば、また予約できる。すでにある予約は消さない・動かさない（「🗓 1on1の日程」に⚠が出る）。Googleカレンダーが読めないときは、24時間以内に読めた結果を使い、それも無ければ予約を受け付けて「🗓 1on1の日程」に⚠を出す。243の院長のGoogleカレンダーのつながりを確かめてからONにする", phase: 5 },
  { id: "notices", label: "📣 お知らせ・イベント", description: "スタッフ全員がお知らせ・イベントをつくれる（/notices）。画像・PDF・Wordを貼れる（画像は位置情報などを消して本文の中に出す）。イベントは「出席」「欠席」で答えられ、出欠を見られるのは、つくった人・院長・「任せる機能・育成の担当」で指定した管理者だけ。開催のあとに参加を確定すると、管理画面「📣 イベントの参加記録」に残る（院長と指定した管理者だけ）", phase: 5 },
  { id: "gantt", label: "🏁 年間計画", description: "院の取り組み・年間の行事・研修・採用と教育の計画などを、月・四半期・年の横棒でスタッフ全員に見せる（/gantt）。年は年度（11月始まり・10月締め）で区切る。計画ごとに「つながるクリニック目標」を選ぶと、クリニック目標の画面に計画の一覧と進み具合が出る。計画を足す・直す・消す・並べ替えができるのは院長と、「任せる機能・育成の担当」で「🏁 年間計画」を任された管理者だけ。分類を直せるのは院長だけ。四象限マトリクスの項目は「年間計画に出す」をチェックしたものだけが出る（出るのは名前・期間・状態だけ。メモ・9マス・任せる相手は出ない）。OFFの間は院長と検証用アカウントだけが見られる", phase: 5 },
  { id: "ayumi", label: "📜 当院の歩み", description: "当院の歩み・歴史の年表（/ayumi）。入口にコーポレートデザインブックの「創業の歴史・精神」。出来事を足す・直す・消す、年間計画から残すのは院長と、「任せる機能・育成の担当」で「📜 当院の歩み」を任された管理者だけ。入口の文を直せるのは院長だけ。「関わった人」に選ばれたスタッフは、自分のひとこと（関わった人の声）を書ける。管理画面の売上の「📈 クリニックの歩み」とは別のもの。OFFの間は院長と検証用アカウントだけが見られる", phase: 5 },
  { id: "michishirube", label: "🧭 成長の道しるべ", description: "ログインしたスタッフ全員に、メニュー「🧭 成長の道しるべ」（/michishirube）で、8段のはしごと3つの柱・使い方・段ごとのステップと学びのステップ・技能の4段階チェック表・学びの地図・支える人の流れを出す（給与・手当の話は出さない）。中身を直せるのは院長と、「任せる機能・育成の担当」で「🧭 成長の道しるべ（中身）」を任された人。可能性ノートの「🧭 道しるべ」タブ（今いる段・ステップの進み具合・技能の4段階・学びの3点セット）もこのスイッチに従う。OFFの間は院長と検証用アカウントだけが見られる", phase: 5 },
  { id: "kyushin", label: "🗓️ 休診日", description: "今の休診日アプリ（kyushin-dandori）の出勤希望・確定・出勤の記録・引継ぎ・みんなの記録を、ポータルの「🗓️ 休診日」（/kyushin）で使う。ログインはポータルだけ（名前えらび・合言葉なし）。人はポータルの名簿から自動で決まり、産休・育休・休職中の人は外れる。ふりかえりは本人の「私のポートフォリオ」に、ありがとうは紙飛行機で届く。ホームの「今日やること」に希望の締切・記録・確定待ちが出る。ONにすると院内アプリの入口もこちらに。OFFの間は院長・任された人・担当・検証用アカウントだけが見られる（スタッフは今のアプリを使う）", phase: 5 },
  { id: "daily", label: "📝 日々の取り組み", description: "今日の記録（日報）を、普段の出勤日も一言から書ける（①今日やったこと／②学んだ・気づいた／③みんなに共有したい／④明日やること／⑤引継ぎ。どれか1つでよい）。休診日に出勤した日は 目的・取り組み・実施結果・振り返りが必須で、休診日の記録にもそのまま入る。②は私のポートフォリオに、⑤は引継ぎに、④はあしたの今日やること（選べばタスク）に出る。公開範囲は みんな／担当だけ／自分だけ。記録の数や文の長さは評価に使わない。OFFの間は院長・河村・検証用アカウントだけが見られる", phase: 5 },
  { id: "yakuwari", label: "🎭 役割", description: "旧院内アプリ「役割の希望と担当表」をポータルで使う（/yakuwari）。研修・院内イベントの企画ごとに役割・指名・希望・抽選・担当表・やることのチェック・メモ。ログインはポータルだけ（名前えらび・合言葉なし）。人は名簿から自動で、休み中の人は対象・未回答から外れる。担当した役割は本人のポートフォリオに、希望の締切とやることはホームの「今日やること」に出る。管理画面「🎭 役割管理」で、したく中⇄受付中⇄受付終了⇄担当決定をいつでも切り替えられ、中身・指名・希望は消えない。OFFの間は院長・任された人・検証用アカウントだけ", phase: 5 },
  { id: "teams", label: "👥 チーム", description: "旧院内アプリ「チームボード」をポータルで使う（/teams）。チーム（常設・プロジェクト）ごとに、メンバー（リーダー・メンバー・サポート）・取り組み・タスク（手順・サポート）・チームの声（返信・👍）。チームはみんなが見られ、書けるのはメンバー。管理画面「👥 チーム」で新しいチーム・しまう・旧アプリから取り込み。OFFの間は院長・任された人・検証用アカウントだけ", phase: 5 },
  { id: "locker", label: "🔐 ロッカー・下駄箱", description: "旧院内アプリ「ロッカー・下駄箱」をポータルで使う（/locker）。置き場ごとの地図で、自分の場所とだれが使っているかが分かる。管理画面「🔐 ロッカー・下駄箱」でマスを押して使う人・番号・使う／使わないを直す。場所の移動の募集と抽選は第2段。OFFの間は院長・任された人・検証用アカウントだけ", phase: 5 },
  { id: "notices_email", label: "お知らせ・イベントをメールでも送る", description: "新しいお知らせ・イベントと、出欠の締切の3日前・前日（朝8時）の未回答の知らせを、アプリ内に加えてメールでも送る。メールに入れるのは題名とリンクだけ（本文・貼ったもの・出欠は入れない）。検証用アカウントには送らない。「📣 お知らせ・イベント」がOFFの間と、送信の設定（指示書178）が終わるまでは送られない", phase: 5 },
  { id: "presurvey_alert_email", label: "1on1の知らせ（事前アンケート・予定）をメールでも送る", description: "事前アンケートの知らせ（204）と、1on1の前日・当日の予定の知らせ（205）の両方に効きます。アプリ内の知らせに加えてメールでも送る（事前アンケートは提出期限の7日前・3日前・前日・当日、予定は前日・当日のいずれも朝8時）。本文は日付・期限・リンクだけ（回答の中身は入れない）。検証用アカウントには送らない。送信の設定（指示書178）が終わるまでは、ONにしても送られない", phase: 5 },
];

// 実装済み機能の集合。各フェーズの実装指示書でIDを追加していく。
// ここに無いIDは管理画面に「未実装」バッジが付く（トグル自体は保存できる）。
export const IMPLEMENTED_FEATURES: ReadonlySet<FeatureId> = new Set<FeatureId>([
  "kizuki", // 指示書104: 日々の気づき投稿（/kizuki）
  "thanks", // 指示書105: サンクスカード全件一覧（/thanks・既存 portal_thankyou を核に拡張）
  "hiyari", // 指示書106: ヒヤリハット報告（/hiyari-report・既存 portal_hiyari とは別物）
  "manual_draft", // 指示書107: マニュアル下書き（/manual-drafts・資料庫昇格はステータス+リンク紐付け）
  "chorei", // 指示書108: 朝礼サポート（/chorei・投稿駆動の輪番つき）
  "benkyokai", // 指示書109: 勉強会アーカイブ（/benkyokai・資料は資料庫参照 libraryRefs）
  "self_review", // 指示書111: 自己評価シート（/self-review・private_store 基盤・提出後ロック）
  "one_on_one", // 指示書112: 1on1ノート（/one-on-one・本人＋ペア＋管理者のみ・サーバー側判定）
  "one_on_one_transcript", // 指示書221: 書き起こしの取り込み（AI・原文は残さない・同意は口頭）
  "onboarding", // 指示書113: オンボーディングチェックリスト（/onboarding・テンプレ公開＋進捗private）
  "calendar", // 指示書114: 院内カレンダー（/calendar・Google Calendar REST直叩き）— これで10機能すべて実装済み
  "hr_portal", // 指示書116: 人事制度ポータル（/hr 配下6ページ・静的コンテンツ＋検索）
  "events", // 指示書132-A: イベント機能（/events・clinic_eventsテーブル・指定メンバー制）
  "mascot_duty", // 指示書146-A
  "slogan_show", // 指示書146-B
  "monthly_digest", // 指示書146-C
  "seasonal_skin", // 指示書146-D
  "anniversary", // 指示書146-E
  "growth_record", // 指示書179-C: わたしの可能性ノート（/my-growth・学び／目標／1on1の約束）
  "one_on_one_presurvey", // 指示書197・197-補: 1on1の事前アンケート（/one-on-one/presurvey）
  "one_on_one_booking", // 指示書205: 1on1の日程調整（/one-on-one/booking・/admin/one-on-one-slots）
  "one_on_one_calendar", // 指示書240: 1on1カレンダー（/one-on-one/calendar）
  "director_calendar", // 指示書243: 院長の予定を院内カレンダーに（/calendar・判定はサーバー）
  "notices", // 指示書228: お知らせ・イベント（/notices・/admin/notice-attendance）
  "gantt", // 指示書250: ガントチャート（/gantt・判定はサーバー）
  "ayumi", // 指示書253: 当院の歩み（/ayumi・判定はサーバー）
  "michishirube", // 指示書270: 成長の道しるべ（/michishirube・可能性ノートの道しるべタブ・判定はサーバー）
  "kyushin", // 第155便: 休診日（/kyushin・判定はサーバー）
  "daily", // 第160便: 日々の取り組み（/daily・判定はサーバー）
  "yakuwari", // 第167便: 役割（/yakuwari・判定はサーバー）
  "locker", // 第169便: ロッカー・下駄箱（/locker・判定はサーバー）
  "teams", // 第169便: チーム（/teams・判定はサーバー）
  // notices_email はメールの切り替え（画面ではない）なので入れない＝プレビューでONに倒さない
]);

/**
 * 228: 画面ではなく「メールでも送るか」の切り替え（246から画面ではないほかの切り替えも）。IMPLEMENTED_FEATURES に入れない（プレビューでONに倒さない）ので、
 * 管理画面で「未実装」の印を付けないための一覧（印が付くと、使えない機能に見えてしまう）。
 */
export const MAIL_SWITCH_FEATURES: ReadonlySet<FeatureId> = new Set<FeatureId>([
  "presurvey_alert_email",
  "notices_email",
  // 246: 245の「予定がある時間は1on1を予約できない」も画面ではない切り替え（判定はサーバーの bookSlot）。
  //   IMPLEMENTED_FEATURES に入れるとプレビューで画面側だけONに見えるので、ここで「未実装」の印だけ外す
  "director_calendar_busy",
]);

// ページの公開設定の管理UI用メタ（指示書124・「📄 ページの公開設定」セクション）
export type PageFlagMeta = {
  id: PageFlagId;
  label: string;
  description: string;
};

export const PAGE_FLAG_META: PageFlagMeta[] = [
  { id: "page_members", label: "👥 メンバー紹介", description: "/members を公開します。" },
  { id: "page_philosophy", label: "🏛️ 理念・院長の想い", description: "/philosophy を公開します。" },
  { id: "page_corporate_book", label: "📕 コーポレートブック", description: "/corporate-book（Corporate Design Book の閲覧）を公開します。" },
  { id: "group_medical", label: "📚 医療知識（グループ）", description: "組織知識ベース・疾患・薬剤・禁忌・妊娠授乳・相互作用・生物学的製剤・年齢注意の8ページをまとめて公開します。" },
  { id: "group_beauty", label: "💄 美容知識（グループ）", description: "美容メニュー・スキンケア・カウンセリングガイドの3ページをまとめて公開します。" },
  { id: "page_tasks", label: "📋 みんなのタスク", description: "/tasks（タスク履歴含む）を公開します。" },
  { id: "page_goals", label: "🎯 クリニック目標", description: "/goals を公開します。" },
  { id: "page_news_history", label: "📜 お知らせ履歴", description: "/news-history を公開します。" },
  { id: "page_operations", label: "📋 業務チェックリスト", description: "/operations を公開します。" },
  { id: "page_library", label: "🗂️ 資料庫", description: "/library を公開します（ナビの「📖 マニュアル」ビューも連動します）。" },
  { id: "page_medical_fees", label: "💴 算定・点数表", description: "/medical-fees を公開します。" },
  { id: "page_expert", label: "⭐ エキスパートの働き方", description: "/expert を公開します。" },
  { id: "page_growth_builder", label: "🚀 成長ロードマップ", description: "/growth-builder を公開します。" },
  { id: "group_roles", label: "👥 役割別ガイド（グループ）", description: "受付・事務・カウンセラーの3ページをまとめて公開します。" },
  { id: "group_learning", label: "📝 学習・テスト（グループ）", description: "クイズ・学習進捗・AIアシスタント・症例学習・ロールプレイの5ページをまとめて公開します。" },
  { id: "page_ai_incho", label: "🤖 AI院長（外部リンク）", description: "メニューの「AI院長」リンクを表示します（外部サイトのため直URLは制御できません）。" },
];

type StoredFeatureFlags = {
  features?: Record<string, unknown>;
  updatedAt?: string;
};

// content_store から取得してデフォルト規則を適用（未知ID無視・boolean以外は既定値）。
// 欠落IDの倒れる向きは DEFAULT_FEATURE_FLAGS が正本: 10機能=OFF／page系=ON（指示書124）
export async function getFeatureFlags(): Promise<FeatureFlags> {
  const obj = await loadPortalObject<StoredFeatureFlags | null>(
    FEATURE_FLAGS_KEY,
    null
  );
  const next = { ...DEFAULT_FEATURE_FLAGS };
  const src =
    obj && typeof obj === "object" && obj.features && typeof obj.features === "object"
      ? obj.features
      : null;
  if (src) {
    for (const id of ALL_FLAG_IDS) {
      const v = src[id];
      if (typeof v === "boolean") next[id] = v;
    }
  }
  return next;
}

// ─── プレビュー（指示書191-補・203 §1）───
//
// 「準備中」の機能を、**公開前に中の人だけが開けるようにする**ための仕組み。
//   ・院長（app_metadata.role === "admin"）… 203 §1。スタッフに出す前に自分で確かめる
//   ・検証用アカウント（app_metadata.test_seed）… 191-補。スタッフの立場で確かめる
// どちらも**保存された機能フラグは書き換えない**（スタッフから見た状態は変わらない）。
// 判定は必ずサーバー（/api/feature-flags）で行う。画面の値は表示のためだけに使う。
// **新しい機能フラグは作らない**（203 §1）。

/** プレビューしている理由（画面の帯の文言を分ける） */
export type PreviewReason = "" | "admin" | "test_seed";

/** 帯の見出し（203 §1・文言を変えないこと） */
export const FEATURE_PREVIEW_TITLE = "準備中：スタッフには表示されていません";

export const FEATURE_PREVIEW_DETAIL: Record<Exclude<PreviewReason, "">, string> = {
  admin:
    "院長だけが見ているプレビューです。スタッフに公開するときは、管理画面の「⚙ 機能」で この機能をONにしてください。",
  test_seed:
    "検証用アカウントだけが見ているプレビューです。一般のスタッフには「準備中」のままです。",
};

/**
 * プレビューできる立場かを決める（203 §3-7 をここ1か所で確かめられるようにする）。
 * **院長が先・次に検証用アカウント**。それ以外は空＝「準備中」のまま。
 * 役割の読み取りはサーバーだけが行い（feature-preview-server.ts）、この関数は判定の規則だけを持つ。
 */
export function previewReasonFor(roles: { isAdmin: boolean; testSeed: boolean }): PreviewReason {
  if (roles.isAdmin) return "admin";
  if (roles.testSeed) return "test_seed";
  return "";
}

/**
 * 実装済みの機能フラグ（IMPLEMENTED_FEATURES）だけをONに倒す。
 * page系（ページ公開・既定ON）は触らない。プレビューでない人には何もしない。
 */
export function withPreviewOverride(flags: FeatureFlags, preview: boolean): FeatureFlags {
  if (!preview) return flags;
  const next = { ...flags };
  for (const id of IMPLEMENTED_FEATURES) next[id] = true;
  return next;
}

/**
 * 「保存はOFFだが、プレビューで開けている」機能の一覧。
 * 画面はこれに当たる機能だけに帯を出す（ONの機能に帯を出さない）。
 */
export function previewFeatureIds(stored: FeatureFlags, preview: boolean): FeatureId[] {
  if (!preview) return [];
  return Array.from(IMPLEMENTED_FEATURES).filter((id) => !stored[id]);
}

// 単一機能の有効判定
export async function isFeatureEnabled(id: FeatureId): Promise<boolean> {
  const flags = await getFeatureFlags();
  return flags[id];
}

// キーを丸ごと更新（updatedAt は現在時刻）。初回保存でキーが自動作成される（SQL投入不要）。
export async function saveFeatureFlags(flags: FeatureFlags): Promise<boolean> {
  return savePortalObject(FEATURE_FLAGS_KEY, {
    features: flags,
    updatedAt: new Date().toISOString(),
  });
}
