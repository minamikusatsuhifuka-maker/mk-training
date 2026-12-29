// APIルートの認証漏れ検査（指示書161 §9 再発防止）
//
// 161の教訓: 「対策を決めたら、適用漏れがないことを機械的に確認できる形にする」。
// 145で決めた「サーバー側で権限を強制する」が、実際には58本中18本に入っていなかった。
// 目視では漏れる。よってビルドのたびに全ルートを機械的に数える。
//
// 判定:
//   1. src/app/api 配下の route.ts を全部見つける
//   2. 認証・認可のいずれかを呼んでいるか（下の GUARDS のどれか）
//   3. 呼んでいないものは PUBLIC_ROUTES に**明示的に**書かれていなければ失敗
//   4. PUBLIC_ROUTES に書いてあるのに実際は守られている／消えた場合も知らせる
//
// 実行: node scripts/check-api-auth.mjs（npm run build の前に走る）

import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";

const API_DIR = new URL("../src/app/api", import.meta.url).pathname;

/** ルート内でこれらのいずれかを呼んでいれば「自前で守っている」とみなす */
const GUARDS = [
  "requireLogin", // 161: ログイン必須（汎用）
  "requireAdmin", // 39: 管理者必須
  "requireAdminItem", // 183: 管理者 or その項目を委任された幹部（/api/admin/<項目>）
  "getSessionUser", // セッションを自分で見て判定している
  "authorizeDocTasks", // 154: 書類進捗ボード（指名制・非許可は404）
  "authorizeMemberNotes", // 149: メンバーノート（指名制・非許可は404）
  "authorizeStaffContacts", // 169: スタッフ連絡先（指名制・閲覧のみ／編集は管理者・非許可は404）
  "authorizeDirectorRetrospective", // 173: 院長の振り返り記録（管理者のみ・非許可は404）
  "authorizeGrowth", // 179: スタッフ育成カルテ／学びの記録（本人=フラグON時のみ・管理者=常に・非許可は404）
  "authorizeHiring", // 184: 採用資料（院長のみ・委任不可・非許可は404）
  "authorizeStaffFile", // 第11便: 資格（管理者のみ）・事務長代行の記録（管理者＋指名された代行・非許可は404）
  "authorizeEvents", // 128: イベント（閲覧=ログイン済み・投稿=編集者）
  "authorizeNotices", // 228: お知らせ・イベント（ログイン済み・スイッチOFFは院長と検証用だけ・出欠の一覧は限られた人）
  "authorizeGantt", // 250: ガントチャート（ログイン済み・スイッチOFFは院長と検証用だけ・書くのは院長と任された幹部）
  "authorizeMichiProgress", // 270 第2部: 可能性ノートの道しるべ（authorizeGrowth＋スイッチ・本人／院長／担当の幹部・非許可は404）
  "authorizeMichiView", // 270: 成長の道しるべ（ログイン済み・スイッチOFFは院長と検証用だけ）
  "authorizeAyumi", // 253: 当院の歩み（ログイン済み・スイッチOFFは院長と検証用だけ・書くのは院長と任された幹部・声は本人）
  "authorizeNeedsOverview", // 276: 欲求の一覧（院長＝DIRECTOR_USER_ID だけ・ほかの管理者も委任された幹部も404）
  "authorizeMessages", // 第40便: 連絡（ログイン済み＋有効なアカウント。会話ごとの読める人は accessOf・非許可は404）
  "getSessionUserIncludingExternal", // 第127便: 🤝 プロジェクト（外部メンバーも含めてログイン必須。参加者ごとの権限は route 内で判定）
  "authorizeQualifications", // 第120便: 資格・免許・賞状（ログイン済み＋有効なアカウント。本人＝自分の分だけ・管理者＝全員・ほかは404）
  "CRON_SECRET", // 155: Vercel Cron 用の共有鍵
  "HR_CHAT_KNOWLEDGE_TOKEN", // ai-incho からのサーバー間呼び出し
];

/**
 * 認証を通さずに到達してよいルート。**増やすときは理由を必ず書くこと。**
 * ここに書いたものは proxy.ts の PUBLIC_API_PATHS とも一致していなければならない。
 */
const PUBLIC_ROUTES = new Map([
  ["weather", "第71便: 草津市の天気・警報（気象庁の公開データだけ。スタッフ・院内の情報は含まない。表紙＝ログイン前でも使う）。"],
  ["join", "招待コードでの登録。ログイン前にしか呼べない。コード一致＋IPレート制限で守る。"],
  [
    "auth/pin-login",
    "192: 院内端末の番号ログイン。ログイン前にしか呼べない。管理画面のスイッチON（192-補）かつ端末の鍵（HttpOnly Cookie・サーバーにはハッシュのみ）の確認を最初に行い、満たさなければ既存の未認証と同じ応答。番号は scrypt、5回/15分・端末20回/時のロック、管理者は不可。",
  ],
]);

function findRoutes(dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out.push(...findRoutes(p));
    else if (name === "route.ts" || name === "route.js") out.push(p);
  }
  return out;
}

/**
 * 183: /api/admin 配下は「管理者判定」か「項目別判定」か「機能固有の認可」のどれかを必ず持つこと。
 * requireLogin だけのルートは、proxy の秘匿（159-D）に依存した素通りになるので許さない。
 * 例外は my-items（自分の指名内容だけを返す。proxy でもログイン済みなら通す）。
 */
const ADMIN_GUARDS = [
  "requireAdmin",
  "requireAdminItem",
  "authorizeDocTasks",
  "authorizeMemberNotes",
  "authorizeStaffContacts",
  "authorizeDirectorRetrospective",
  "authorizeGrowth",
  "authorizeHiring",
  "authorizeNeedsOverview", // 276: 院長だけ（isDirectorUser＝管理者で、かつ DIRECTOR_USER_ID と一致）
  "isAdminUser",
];
const ADMIN_SELF_ROUTES = new Set(["admin/my-items"]);

const files = findRoutes(API_DIR).sort();
const unguarded = [];
const guarded = [];

for (const f of files) {
  const name = relative(API_DIR, f).split(sep).slice(0, -1).join("/");
  const src = readFileSync(f, "utf8");
  if (GUARDS.some((g) => src.includes(g))) guarded.push(name);
  else unguarded.push(name);
}

const errors = [];

for (const name of unguarded) {
  if (!PUBLIC_ROUTES.has(name)) {
    errors.push(
      `認証されていないAPIルートです: /api/${name}\n` +
        `  → src/lib/require-login.ts の requireLogin() を先頭に入れてください。\n` +
        `  → 未認証で到達させるなら、理由を添えて scripts/check-api-auth.mjs の\n` +
        `     PUBLIC_ROUTES と src/proxy.ts の PUBLIC_API_PATHS の両方に追加してください。`
    );
  }
}

for (const f of files) {
  const name = relative(API_DIR, f).split(sep).slice(0, -1).join("/");
  if (!name.startsWith("admin/") || ADMIN_SELF_ROUTES.has(name)) continue;
  const src = readFileSync(f, "utf8");
  if (!ADMIN_GUARDS.some((g) => src.includes(g))) {
    errors.push(
      `管理者判定のない /api/admin ルートです: /api/${name}\n` +
        `  → requireAdmin()（院長のみ）か requireAdminItem("<項目key>")（委任可の項目）を入れてください。`
    );
  }
}

for (const name of PUBLIC_ROUTES.keys()) {
  if (!unguarded.includes(name)) {
    errors.push(
      `PUBLIC_ROUTES に /api/${name} がありますが、実際には認証されている（または消えた）ようです。\n` +
        `  → 一覧が実態とずれています。scripts/check-api-auth.mjs を直してください。`
    );
  }
}

console.log(
  `[check-api-auth] APIルート ${files.length} 本 / 認証あり ${guarded.length} 本 / ` +
    `未認証（明示的に許可）${unguarded.length} 本`
);

if (errors.length > 0) {
  console.error("\n[check-api-auth] 失敗\n");
  for (const e of errors) console.error(`- ${e}\n`);
  process.exit(1);
}
