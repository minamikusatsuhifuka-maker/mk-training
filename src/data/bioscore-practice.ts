// バイオスコア：写真で練習する（架空症例）
// 図は SkinIllustration の模式図。実在の患者ではない。

import type { DiseaseId } from "@/data/bioscore";
import type { SkinFindings } from "@/components/bioscore/SkinIllustration";

export type PracticeQuestion = {
  id: string;
  label: string;
  options: { value: number; text: string }[];
  answer: number;
  /** どの所見を見て、その点数にしたか */
  explain: string;
  /** 写真だけでは決めきれない項目なら true */
  needsTouch?: boolean;
};

export type PracticeCase = {
  id: string;
  title: string;
  disease: DiseaseId;
  story: string;
  site: string;
  findings: SkinFindings;
  questions: PracticeQuestion[];
  /** 写真だけでは判断できない所見（触診・問診で確認） */
  cannotJudge: string[];
};

const s03 = (labels: string[]) => labels.map((t, i) => ({ value: i, text: `${i}：${t}` }));
const EASI_OPT = s03(["なし", "軽度", "中等度", "高度"]);
const PASI_OPT = s03(["なし", "軽度", "中等度", "高度", "極めて高度"]);

export const PRACTICE_CASES: PracticeCase[] = [
  {
    id: "ad-arm",
    title: "症例1　アトピー性皮膚炎（30代・架空）",
    disease: "ad",
    site: "右前腕の内側〜肘の内側",
    story: "「夜になると腕がかゆくて目が覚める」。肘の内側を中心に湿疹がある。",
    findings: { erythema: 2, papule: 2, excoriation: 1, areaPct: 55, seed: 101 },
    questions: [
      {
        id: "er",
        label: "紅斑（赤み）は何点？",
        options: EASI_OPT,
        answer: 2,
        explain: "はっきり赤いが、濃い赤・暗い赤ではない。うすいピンク（1）より明らかに強いので「2：中等度」。",
      },
      {
        id: "ex",
        label: "掻破痕（掻き傷）は何点？",
        options: EASI_OPT,
        answer: 1,
        explain: "線状の掻き傷が数本だけで、出血やかさぶたが広がっていない。数本なら「1：軽度」。",
      },
      {
        id: "pa",
        label: "浮腫／丘疹（盛り上がり）は何点？",
        options: EASI_OPT,
        answer: 2,
        explain: "赤いぶつぶつが散らばって見えるので「2」が目安。ただし盛り上がりの高さは写真では分かりにくいので、指でなでて確かめてから決める。",
        needsTouch: true,
      },
    ],
    cannotJudge: [
      "盛り上がり（丘疹・浮腫）の高さ → 指でなでて触診",
      "かゆみの強さ（NRS）→ 本人に0〜10で答えてもらう（問診）",
      "夜に掻いて起きるか・睡眠への影響 → 問診",
    ],
  },
  {
    id: "ad-neck",
    title: "症例2　アトピー性皮膚炎・長く続く首の湿疹（40代・架空）",
    disease: "ad",
    site: "首の後ろ",
    story: "「何年も首の後ろを掻いている。皮膚がごわごわしてきた」。",
    findings: { erythema: 1, lichen: 3, excoriation: 2, areaPct: 70, seed: 202 },
    questions: [
      {
        id: "li",
        label: "苔癬化（皮膚の厚み）は何点？",
        options: EASI_OPT,
        answer: 3,
        explain: "しわ（皮溝）が格子状に深く刻まれている＝皮膚が厚くなったサイン。格子が細かく濃いので「3：高度」。最終的にはつまんで厚みを確かめる。",
        needsTouch: true,
      },
      {
        id: "ex",
        label: "掻破痕（掻き傷）は何点？",
        options: EASI_OPT,
        answer: 2,
        explain: "線状の傷が多数あるが、出血・かさぶたが一面に広がるほどではない。多数なら「2：中等度」。",
      },
      {
        id: "er",
        label: "紅斑（赤み）は何点？",
        options: EASI_OPT,
        answer: 1,
        explain: "長く続いた湿疹は赤みより厚みが目立つ。赤みはうすいピンク程度なので「1：軽度」。厚みに引っぱられて赤みを高くつけないこと。",
      },
    ],
    cannotJudge: [
      "皮膚の厚み・硬さ → つまんで反対側の皮膚と比べる（触診）",
      "掻く頻度・かゆみの強さ → 問診",
    ],
  },
  {
    id: "pn-leg",
    title: "症例3　結節性痒疹（60代・架空）",
    disease: "pn",
    site: "両すね（この図は片側。反対側にも同じくらいある）",
    story: "「すねの硬いぶつぶつがとにかくかゆい」。図の片すねに見える結節を数える。",
    findings: { nodules: 12, seed: 303 },
    questions: [
      {
        id: "cnt",
        label: "両すねで合計何個くらい？（反対側も同じ数とする）",
        options: [
          { value: 0, text: "0〜5個" },
          { value: 1, text: "6〜19個" },
          { value: 2, text: "20〜100個" },
          { value: 3, text: "100個超" },
        ],
        answer: 2,
        explain: "図の片すねに12個 → 両すねで約24個。20〜100個の範囲。",
      },
      {
        id: "igapns",
        label: "IGA PN-S は何点？",
        options: s03(["0個", "1〜5個", "6〜19個", "20〜100個", "100個超"]),
        answer: 3,
        explain: "IGA PN-S は結節の数で決まる。24個は「20〜100個」なので「3」。数えるのは硬く盛り上がった結節だけ。",
      },
    ],
    cannotJudge: [
      "硬く盛り上がっているか（治った跡の平らな色素沈着は数えない）→ 触診",
      "かゆみの強さ（NRS・かゆみスコア）→ 問診",
      "背中・腕など写っていない部位 → 全身を見て数える",
    ],
  },
  {
    id: "pso-elbow",
    title: "症例4　尋常性乾癬（50代・架空）",
    disease: "pso",
    site: "左肘",
    story: "「肘の白いかさぶたが取れても、またすぐできる」。",
    findings: { erythema: 3, scale: 3, induration: 3, plaque: true, areaPct: 70, seed: 404 },
    questions: [
      {
        id: "er",
        label: "紅斑（赤み）は何点？（PASIは0〜4）",
        options: PASI_OPT,
        answer: 3,
        explain: "濃い赤で境界がはっきりしている。紫がかった暗い赤（4）ではないので「3：高度」。",
      },
      {
        id: "sc",
        label: "鱗屑（白いかさぶた）は何点？",
        options: PASI_OPT,
        answer: 3,
        explain: "厚い白い鱗屑が皮疹全体を覆っている →「3」。積み重なって盛り上がるほどなら「4」。入浴や外用で取れている日もあるので、直前の処置も聞く。",
      },
      {
        id: "in",
        label: "浸潤（厚み）は何点？",
        options: PASI_OPT,
        answer: 3,
        explain: "影がはっきりつくほど盛り上がって見えるので「3」が目安。ただし厚みは写真では決めきれない。必ず指でなでて段差を確かめる。",
        needsTouch: true,
      },
    ],
    cannotJudge: [
      "皮疹の厚み（浸潤）→ 指でなでて段差を触診",
      "関節の痛み・腫れ・朝のこわばり → 問診（関節症性乾癬の手がかり）",
      "直前に鱗屑を落としたか（入浴・外用）→ 問診",
    ],
  },
  {
    id: "ad-area",
    title: "症例5　面積スコアの練習（アトピー性皮膚炎・架空）",
    disease: "ad",
    site: "体幹（背中）",
    story: "この図を背中全体とみなし、湿疹がある割合を見積もる。",
    findings: { erythema: 2, papule: 1, areaPct: 22, seed: 505 },
    questions: [
      {
        id: "area",
        label: "面積スコアは？",
        options: [
          { value: 1, text: "1：1〜9%" },
          { value: 2, text: "2：10〜29%" },
          { value: 3, text: "3：30〜49%" },
          { value: 4, text: "4：50〜69%" },
        ],
        answer: 2,
        explain: "湿疹は図の左側およそ1/5（約20%）。10〜29%なので「2」。迷ったら、患者さんの手のひら（指を含む）を当てて何枚分かを数える。",
      },
    ],
    cannotJudge: ["写真の写っていない範囲 → 実際に全体を見て見積もる"],
  },
];
