// バイオスコア：⑤ 写真で練習する（架空症例・模式図）
// 初級：既存の5症例（1項目ずつ選ぶ）。中級：部位ごとにEASIを中間点込みで採点し、部位スコアまで出す。
// 模範スコアは開発側で作った仮の値で、院長の確認前。院内承認済み写真が登録されたら、photos.ts の形式で差し替える。

import { PRACTICE_CASES, type PracticeCase } from "@/data/bioscore-practice";
import type { SkinFindings } from "@/components/bioscore/SkinIllustration";
import type { RegionId } from "@/lib/bioscore/engine";

export const MODEL_STATUS = "模範スコアは院長確認前（仮）です";

export const BASIC_REGION: Record<string, RegionId> = {
  "ad-arm": "upper",
  "ad-neck": "head",
  "pn-leg": "lower",
  "pso-elbow": "upper",
  "ad-area": "trunk",
};

export type BasicCase = PracticeCase & { level: "初級"; region: RegionId };
export const BASIC_CASES: BasicCase[] = PRACTICE_CASES.map((c) => ({ ...c, level: "初級", region: BASIC_REGION[c.id] ?? "trunk" }));

export type SignKey = "erythema" | "papule" | "excoriation" | "lichen";

export type MidCase = {
  id: string;
  level: "中級";
  title: string;
  region: RegionId;
  age: number;
  site: string;
  story: string;
  /** 模式図に描く所見（整数で描画。中間点は解説で説明） */
  findings: SkinFindings;
  /** 写真の撮影日＝評価日（写真と評価日の対応） */
  evalDate: string;
  model: Record<SignKey, number> & { areaPct: number };
  explain: Record<SignKey | "area", string>;
  cannotJudge: string[];
};

export const MID_CASES: MidCase[] = [
  {
    id: "mid-upper",
    level: "中級",
    title: "中級1　上肢（20代・架空）",
    region: "upper",
    age: 24,
    site: "両腕。肘の内側から前腕にかけて",
    story: "「仕事中もかいてしまう」。両腕の内側に湿疹。手の甲はきれい。",
    findings: { erythema: 2, papule: 2, excoriation: 2, lichen: 1, areaPct: 35, seed: 611 },
    evalDate: "2026-11-20",
    model: { erythema: 2, papule: 1.5, excoriation: 2, lichen: 1, areaPct: 35 },
    explain: {
      erythema: "はっきり赤いが暗赤色ではないので2。",
      papule: "ぶつぶつは見えるが密集はしていない。1（触ってわずか）より目立つが2ほど高くない → 1.5。高さは触診で確かめる。",
      excoriation: "線状のかき傷が複数あり、一部にかさぶた → 2。",
      lichen: "肘の内側だけ少しごわつく → 1。",
      area: "上肢全体を100%として、病変は約35% → 面積スコア3。手の甲・上腕外側はきれいなので広く見積もりすぎない。",
    },
    cannotJudge: ["盛り上がりの高さ（触診）", "かゆみの強さ（問診）"],
  },
  {
    id: "mid-trunk",
    level: "中級",
    title: "中級2　体幹（40代・架空）",
    region: "trunk",
    age: 45,
    site: "背中と腰",
    story: "「背中が一面かゆい」。背中の上半分と腰に湿疹。",
    findings: { erythema: 3, papule: 2, excoriation: 3, lichen: 2, areaPct: 55, seed: 622 },
    evalDate: "2026-11-21",
    model: { erythema: 2.5, papule: 2, excoriation: 2.5, lichen: 2, areaPct: 55 },
    explain: {
      erythema: "濃い赤の部分もあるが、平均的なところははっきりした赤。2と3の間 → 2.5。いちばん赤いところだけで3にしない。",
      papule: "盛り上がりがはっきり見える → 2。",
      excoriation: "かき傷が多く、出血のあとも散らばるが全体ではない → 2.5。",
      lichen: "皮膚の線（皮溝）がはっきりし、厚い → 2。",
      area: "体幹（胸・腹・背中）を100%として、背中と腰で約55% → 面積スコア4。前面も確認してから決める。",
    },
    cannotJudge: ["前面（胸・腹）の病変（模式図は背中のみ）", "厚みの硬さ（触診）"],
  },
  {
    id: "mid-head",
    level: "中級",
    title: "中級3　頭頸部（7歳・架空）",
    region: "head",
    age: 7,
    site: "顔（ほほ・口のまわり）と首",
    story: "「顔をこすってしまう」。7歳以下は頭頸部の係数が0.2になる。",
    findings: { erythema: 2, papule: 1, excoriation: 1, lichen: 0, areaPct: 25, seed: 633 },
    evalDate: "2026-11-22",
    model: { erythema: 2, papule: 1, excoriation: 1, lichen: 0, areaPct: 25 },
    explain: {
      erythema: "ほほがはっきり赤い → 2。",
      papule: "触るとわずかにざらつく程度 → 1。",
      excoriation: "こすったあとが少し → 1。",
      lichen: "厚みはない → 0。子どもの顔では苔癬化はまれ。",
      area: "頭頸部を100%として約25% → 面積スコア2。7歳以下なので部位係数は0.2。",
    },
    cannotJudge: ["頭皮の病変（髪をかき分けて確認）", "かゆみ・睡眠への影響（保護者に問診）"],
  },
];

export const PRACTICE_NOTE =
  "練習の図はすべて模式図（架空）です。実際の患者写真は使いません。院内承認済み写真を登録するときは、出典・使用許可・院長の承認・評価日がそろったものだけにします。";
