// 第19便: 「見えてはいけないものが見えない」ことの自動テスト（純関数の部分）
//   実行: npx tsx scripts/test-permissions.ts   （失敗があれば終了コード1）
// API 全体の認証の有無は scripts/check-api-auth.mjs が確かめる。ここは「渡す前に削る」処理を確かめる。
import { withoutFamily, normalizeStaffContact } from "../src/lib/staff-contacts";
import { redactSurveyForViewer } from "../src/lib/survey-visibility";
import { NEED_DETAIL_ITEMS, NEED_KEYS, surveyCompletion } from "../src/lib/needs-survey";
import { visibleGrowthTabs } from "../src/lib/growth-tabs";
import { normalizeUsagePath } from "../src/lib/usage-stats";
import { hideTestSeed } from "../src/lib/test-seed-hide";

let fail = 0;
const ok = (name: string, cond: boolean) => {
  console.log(`${cond ? "✅" : "❌"} ${name}`);
  if (!cond) fail++;
};

// 1. 連絡先: 家族構成は管理者以外に渡さない
const c = normalizeStaffContact("c1", {
  userId: "u1",
  name: "テスト",
  family: [{ relation: "配偶者", count: "1", memo: "" }],
  emergency: [],
})!;
ok("連絡先: withoutFamily で家族構成が空になる", withoutFamily(c).family.length === 0);
ok("連絡先: 元のデータは書き換えない", c.family.length === 1);

// 2. サーベイ: 公開していない人の中身は渡さない／注力・現況は誰にも渡さない
const details = Object.fromEntries(NEED_DETAIL_ITEMS.map((i) => [i.key, { desire: 50, focus: 40, current: 30 }]));
const values = Object.fromEntries(NEED_KEYS.map((k) => [k, 60]));
ok("サーベイ: 非公開は null", redactSurveyForViewer({ visibility: "private", values, details } as never) === null);
const pub = redactSurveyForViewer({ visibility: "public_details", values, details } as never);
const leaked = JSON.stringify(pub ?? {}).match(/"(focus|current)"/);
ok("サーベイ: 詳細公開でも「注力」「現況」は渡さない", !!pub && !leaked);
const pubNoDetail = redactSurveyForViewer({ visibility: "public", values, details } as never);
ok("サーベイ: 「公開」（詳細なし）では詳細15項目を渡さない", !!pubNoDetail && Object.keys(pubNoDetail.details ?? {}).length === 0);

// 3. 入力状態: PDF・5項目・15項目・公開範囲がそろったときだけ「入力済み」
ok("入力状態: 画像だけでは一部入力済み", surveyCompletion({ visibility: "public_details", imageUrl: "https://x/a.jpg", values, details } as never).state === "partial");
ok("入力状態: PDF付きで全部そろえば入力済み", surveyCompletion({ visibility: "public_details", pdfUrl: "https://x/a.pdf", values, details } as never).state === "done");

// 4. 個人シート: 本人の画面には管理者タブ・基本情報タブを出さない
const own = visibleGrowthTabs({ basic: false, admin: false }).map((t) => t.key);
ok("個人シート: 本人用に「基本情報」「採用・管理者メモ」が無い", !own.includes("basic") && !own.includes("admin"));

// 5. 利用回数: 個人を特定できる道（IDつき）はまとめる
ok("利用回数: IDはまとめる", normalizeUsagePath("/staff-growth/2f1c9a7e-1234-4bcd-9a00-aa11bb22cc33") === "/staff-growth/[id]");
ok("利用回数: ログイン画面・APIは数えない", normalizeUsagePath("/login") === null && normalizeUsagePath("/api/x") === null);

// 6. 検証用アカウントの中身は本物のスタッフに渡さない
const hidden = hideTestSeed([{ authorId: "t1", text: "検証" }, { authorId: "u2", text: "本物" }], { ids: new Set(["t1"]), names: new Set() });
ok("検証用: 検証用アカウントの投稿は外す", Array.isArray(hidden) && hidden.length === 1);

console.log(fail === 0 ? "\nすべて合格" : `\n${fail}件 不合格`);
process.exit(fail === 0 ? 0 : 1);
