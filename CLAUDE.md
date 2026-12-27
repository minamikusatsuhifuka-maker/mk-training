# 南草津皮フ科 スタッフ研修アプリ

## WHY: スタッフの医療基礎知識定着・安全な診療の土台を作る

## WHAT: Next.js15 App Router + TypeScript + Supabase + shadcn/ui

## HOW: コンポーネント→src/components/ ページ→src/app/ データ→src/data/

## ルール: TypeScript strict維持 / shadcn/ui優先 / 日本語UIのみ

## ルール: 院長のアカウントにはログインしない（2026-10-15 院長の決定・指示書255）
- 院長のアカウントにはログインしない（ログイン用リンクの発行・合言葉の変更・セッションの作成も含む）
- 院長の権限が要る確かめ（「任せる・外す」など院長だけの操作）は、手順を報告書に書いて院長に渡し、そこで止まる
- 検証用アカウント（テスト花子・テスト次郎）でできる確かめは、そちらで行う

## 確かめ方の決まり：本番は検証用アカウントでふつうにログインする（2026-11-10 院長の決定・指示書278）
- 本番で確かめるときは、テスト花子・テスト次郎のパスワードを Mac のキーチェーンから読み、ログイン画面にそのまま入れてふつうにログインする
  - テスト花子：`security find-generic-password -s mk-training-test-hanako -w`（アカウント名 hanako）
  - テスト次郎：`security find-generic-password -s mk-training-test-jiro -w`（アカウント名 jiro）
- パスワードは院長がキーチェーンに入れる。Claude Code は読むだけ。使ってよいのはこの2つだけ
- 読んだ値は、画面・ファイル・コミット・ログ・報告書・コマンドの記録に出さない（スクリプトの中で読み、入力欄に入れるだけ）。パスワードの欄が入力済みの画面を写真に撮らない
- キーチェーンに値が無い・ログインできないときは、止めて院長に頼む（ほかの方法でログインしない。何度も試さない）
- 本番の鍵（Supabase のトークン・サービスキー）は使わない（275の決まりのまま）。院長のアカウントにはログインしない（255）

## ルール: 端末ごとの表示・操作の確認（2026-12-27 院長の決定・第96便）
- 新しい機能・画面を足すときは、Windows PC・Mac・iPhone・iPad・Androidスマホ・Androidタブレット（縦・横）で崩れないかを確かめる
- 手元では Chrome のヘッドレスで 1440×900（PC）・1280×800／800×1280（タブレット横・縦）・390×844（スマホ）の画面写真を撮って見る。古い Chrome（UAを87に）でも見る
- タッチで押すものは高さ44px以上。横向きは左右、縦向きは上下に並べる
- CSSは postcss-preset-env で古いブラウザ向けに変換している（@layer・oklch・範囲 @media）。新しいCSSを直接書くときは、古いブラウザで崩れない書き方（@supports で分ける）にする

## ルール: 公開前は必ず `pnpm run verify`（2026-12-27 院長の指示・第97便）
- 公開（main への push）の前に `node scripts/verify-build.mjs`（= `pnpm run verify`）を通す。`npx next build` だけで済ませない（本番の build は生成ファイルの照合も行うため）
- 生成ファイル（src/lib/needs-guide-data.ts・needs-guide-docs-server.ts・michishirube-seed.ts・成功の原則のデータ）は手で直さない。元資料（docs/…/*.md）を直し、`pnpm run verify:fix` で作り直す
- 文言の一括置換などで src を直すときも、生成ファイルは対象から外す（直したいときは元資料を直す）
- GitHub でも push ごとに前段の確認（prebuild-checks）が回る

## ルール: 画面の部品をそろえる（2026-12-27 第103便）
- 保存・キャンセル・削除は `src/components/ui/form-actions.tsx` の `FormActions`（左に削除・右にキャンセル→保存）。一覧の追加は `AddButton`（右上）
- 管理画面で同じまとまりの画面は `AdminHubTabs`（src/components/admin/StaffAdminTabs.tsx）のタブで行き来させ、左メニューには代表の1項目だけ出す
- スタッフ一人の情報は「スタッフ一覧 → その人のページ」に集める（名前のリンクは必ずそこへ）。同じものに別の呼び名を付けない（例：メンバーノート→面談メモ）
