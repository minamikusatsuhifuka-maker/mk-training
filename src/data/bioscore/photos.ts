// バイオスコア：参考画像の登録データ
// - 「模式図」（このアプリが描くイラスト）と「院内承認済み写真」をはっきり分ける。
// - 院内承認済み写真は、院内で点数を決め、出典・使用許可・評価日がそろったものだけを登録する。
// - 患者写真は外部AIや開発環境に送らない。登録は院内PCで、個人が分からない形に加工してから行う。
// 現在は院内承認済み写真の登録はなく、すべて模式図。

export type ImageTopic = "erythema" | "papule" | "excoriation" | "lichen" | "induration" | "scale" | "area" | "nodule" | "iga";

export type TeachingImage = {
  id: string;
  kind: "模式図" | "院内承認済み写真";
  topic: ImageTopic;
  /** その画像の点数（模範スコア） */
  score: number;
  region?: "head" | "upper" | "trunk" | "lower";
  /** 画像の置き場所（院内ポータルの保存先のパス）。外部URLは使わない */
  path: string;
  /** どこから来た画像か（例：医師用EASI計算ツールの見本、院内撮影） */
  source: string;
  /** 教材として使ってよいという許可（誰が・いつ） */
  permission: string;
  /** 点数を決めた人と日付 */
  approvedBy: string;
  approvedDate: string;
  /** 撮影日＝評価日（写真と評価日の対応） */
  evalDate: string;
  /** 個人が分からない加工をしたか */
  deidentified: boolean;
  note?: string;
};

/** 院内承認済み写真の登録先。院内で点数を決めたあと、ここに1件ずつ追加する */
export const APPROVED_IMAGES: TeachingImage[] = [];

/** 登録の前にそろっている必要がある項目（画面に表示する） */
export const REGISTRATION_RULES = [
  "院内で点数（模範スコア）を決めていること（決めた人・日付）",
  "画像の出典と、教材として使う許可があること（医師用EASI計算ツールの画像は出典と使用許可を確認してから）",
  "撮影日と評価日が対応していること",
  "顔・入れ墨・ほくろなど個人が分かるところを写さない、または加工してあること",
  "院内PCで登録し、外部AI・開発環境・外部サービスに送らないこと",
];

export function approvedFor(topic: ImageTopic, score?: number): TeachingImage[] {
  return APPROVED_IMAGES.filter((i) => i.kind === "院内承認済み写真" && i.topic === topic && (score === undefined || i.score === score));
}
