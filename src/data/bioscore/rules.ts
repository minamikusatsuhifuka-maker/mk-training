// バイオスコア：「迷ったときの決まり」（院内の統一ルール）
// 院内でルールを決めたり変えたりしたら、このファイルだけを書き換える（画面・はじめてガイド・看護記録に反映される）。
// status：院内で決めたものは "決定"、まだ案のものは "案"。日付は決めた日（案は空欄）。

export type DecisionRule = {
  id: string;
  /** いつ使うか（短く） */
  when: string;
  /** どうするか */
  rule: string;
  status: "決定" | "案";
  decidedDate?: string;
};

export const DECISION_RULES: DecisionRule[] = [
  { id: "lower", when: "隣り合う2つの点数で迷ったら", rule: "低い方の点数にする（例：2か3で迷ったら2）。", status: "案" },
  { id: "half", when: "EASIの症状（紅斑など）で迷ったら", rule: "中間点（1.5・2.5）を使ってよい。中間点と整数で迷うときも低い方にする。", status: "案" },
  { id: "average", when: "部位の中で強さがばらばらなら", rule: "いちばん悪い1か所ではなく、平均的な（いちばん多くを占める）ところで採点する。", status: "案" },
  { id: "area", when: "面積の％が区切りの近くで迷ったら", rule: "低い方の区切りにする（例：30％か29％か迷ったら29％）。", status: "案" },
  { id: "unseen", when: "見ていない・判断できないときは", rule: "0にせず空欄（未評価）のままにして、記録に残す。必要なら医師に伝える。", status: "案" },
  { id: "palm", when: "BSAを数えるときは", rule: "患者さん本人の手のひら（指を含む）で数える。看護師の手では数えない。", status: "案" },
];

export const RULES_NOTE = "院内の統一ルールです。内容を変えるときは、院内で決めてから rules.ts を書き換えます。";
