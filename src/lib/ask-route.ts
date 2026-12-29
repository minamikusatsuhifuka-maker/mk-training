// 第148便: 「🤖 AI院長」ひとつの入口。質問の言葉から、どのAIが答えるかを決める（AIは使わない・外部に送らない）
// 第151便: AIでの振り分け（/api/ask/sort）が使えないとき・待つあいだは、この言葉の判定を使う
// SBCの「メンター相川」にならい、入口はAI院長ひとつ。中で役割を分ける
export type AskRoute = "incho" | "medical" | "writing";

const MEDICAL = /薬|処方|用量|禁忌|相互作用|妊娠|授乳|年齢制限|何歳|小児|副作用|ステロイド|外用|内服|注射|生物学的|レセプト|算定|点数|摘要|保険|病名|疾患|症状|皮膚炎|ニキビ|ざ瘡|乾癬|蕁麻疹|じんましん|アトピー|水虫|いぼ|ほくろ|しみ|シミ|ピーリング|レーザー|ボトックス|ヒアルロン/;
const WRITING = /文章|文面|メール|お知らせ|案内文|議事録|下書き|整えて|書いて|作って|まとめて|要約|添削|言い換え|敬語|お礼状|返信/;

export function routeOf(q: string): AskRoute {
  const t = q.trim();
  if (WRITING.test(t) && !/薬|用量|算定|レセプト/.test(t)) return "writing";
  if (MEDICAL.test(t)) return "medical";
  return "incho";
}

export const ROUTE_LABEL: Record<AskRoute, { icon: string; name: string; desc: string }> = {
  incho: { icon: "🧭", name: "AI院長", desc: "理念・判断に迷ったとき・考え方・働き方" },
  medical: { icon: "💊", name: "くすり・算定", desc: "薬・禁忌・年齢制限・妊娠授乳・レセプト" },
  writing: { icon: "✍️", name: "文章づくり", desc: "お知らせ・メール・議事録などの文章" },
};
