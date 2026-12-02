# バイオスコア：院内の症例写真を見本に追加する手順

採点画面の見本は、いまはすべて模式図（アプリが描いたイラスト）です。院内で点数を決めた症例写真は、次の手順で見本に足せます。足した写真は、同じ所見・同じ点数の模式図の上に「参考写真」として並びます。

## 先にそろえるもの（1枚ずつ）

1. **点数**：院内で決めた模範スコア。決めた人と日付も控えます。
2. **出典と許可**：院内で撮影した写真か、ほかの資料の写真か。教材として使ってよいという許可（誰が・いつ）。
3. **評価日**：撮影日と同じ日。写真と点数が同じ日のものであること。
4. **個人が分からない加工**：顔・入れ墨・ほくろ・アクセサリー・背景の名札などを写さないか、隠してあること。

## やってはいけないこと

- 患者写真を外部AI・開発環境（クラウドの作業環境を含む）・外部サービスに送らない。
- 写真ファイルを GitHub など院外の場所に置かない。作業は院内PCで行う。
- 外部URL（https://〜）の写真を見本に使わない。

## 手順（院内PCで行う）

1. 写真を加工し、ファイル名を内容が分かる名前にする（例：`erythema-2-upper-001.jpg`）。患者名・IDはファイル名に入れない。
2. ファイルを `public/bioscore/photos/` に置く。
3. `src/data/bioscore/photos.ts` の `APPROVED_IMAGES` に1件ずつ足す。

```ts
export const APPROVED_IMAGES: TeachingImage[] = [
  {
    id: "erythema-2-upper-001",
    kind: "院内承認済み写真",
    topic: "erythema",          // erythema / papule / excoriation / lichen / induration / scale / area / nodule / iga
    score: 2,                   // 院内で決めた点数
    region: "upper",            // head / upper / trunk / lower（分かれば）
    path: "/bioscore/photos/erythema-2-upper-001.jpg",
    source: "院内撮影",
    permission: "教材使用の同意あり（2027-01-10 取得）",
    approvedBy: "（点数を決めた人）",
    approvedDate: "2027-01-12",
    evalDate: "2027-01-10",
    deidentified: true,
  },
];
```

4. 画面で確かめる。項目が1つでも欠けている写真は、画面に出ません（`photoIssues` が足りない項目を返します）。

## メモ

- ログイン不要の確認用ファイル（bioscore-local.html）は写真を含めていません。写真の確認は院内ポータルの画面で行います。
- 見本の並びは点数の順です。選んだ点数と同じ点数の写真に枠が付きます。
