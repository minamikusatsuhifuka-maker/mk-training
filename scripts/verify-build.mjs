// 第97便: 公開前の確認を1つにまとめたもの（本番の Vercel と同じ「pnpm run build」を手元で通す）。
//   node scripts/verify-build.mjs        … 生成ファイルの照合・型・API認証・本番と同じビルド
//   node scripts/verify-build.mjs --fix  … 先に生成スクリプトで作り直してから確かめる（元資料を直したとき）
// 手元の環境は Google Fonts に届かないため、ビルドのあいだだけ layout.tsx のフォント読み込みを仮の値に差し替え、終わったら必ず元に戻す。
// 生成ファイル（needs-guide-docs-server.ts など）は手で直さない。元資料（docs/…/*.md）を直して --fix で作り直す。
import { execSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";

const run = (cmd) => execSync(cmd, { stdio: "inherit" });
const fix = process.argv.includes("--fix");

if (fix) {
  run("node scripts/build-needs-guide.mjs");
  run("node scripts/build-success-principles.mjs");
  run("node scripts/build-michishirube.mjs");
}
run("npx tsc --noEmit");
run("npx tsx scripts/test-permissions.ts");

const LAYOUT = "src/app/layout.tsx";
const original = readFileSync(LAYOUT, "utf8");
let stubbed = original;
const names = new Set();
stubbed = stubbed.replace(/import\s*\{([^}]*)\}\s*from\s*"next\/font\/google";?/g, (_m, list) => {
  for (const n of list.split(",")) {
    const t = n.trim();
    if (t) names.add(t.split(" as ").pop().trim());
  }
  return "";
});
if (names.size > 0) {
  const stub =
    'const _f = (..._a: unknown[]) => ({ variable: "", className: "", style: { fontFamily: "sans-serif" } });\n' +
    [...names].map((n) => `const ${n} = _f;\n`).join("");
  stubbed = stubbed.replace(/\n(?=(export|const|function))/, `\n${stub}`);
}
const restore = () => writeFileSync(LAYOUT, original);
process.on("SIGINT", () => {
  restore();
  process.exit(130);
});
try {
  writeFileSync(LAYOUT, stubbed);
  // package.json の build（check-api-auth・生成ファイルの照合3つ・next build）をそのまま通す
  run("pnpm run build");
  console.log("\n✅ 公開前の確認はすべて通りました");
} finally {
  restore();
}
