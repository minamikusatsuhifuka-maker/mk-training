// バイオスコア：薬剤別の投与要件・保険算定ガイド
// 区分を混同しないため、1つ1つの記載に「どの資料の、どの種類の内容か」を持たせる。
//   添付文書／最適使用推進GL／留意事項通知／適正使用ガイド／臨床試験の基準／院内ルール／既存アプリ登録
// 公式資料で確かめられないものは status を「医事確認」「公式資料確認」にし、推測で埋めない。院内で決めた運用は「院内運用」。
// 改訂時は SOURCES の日付と各 Fact を直せば画面全体に反映される。

import type { Criterion, DiseaseId, MetricId } from "@/lib/bioscore/engine";
import { biologicDrugs } from "@/data/biologics";

export const CHECKED_DATE = "2026-12-02";

export type SourceKind = "添付文書" | "最適使用推進GL" | "留意事項通知" | "適正使用ガイド" | "臨床試験" | "院内ルール" | "既存アプリ";
export type Status = "確認済" | "院内運用" | "医事確認" | "公式資料確認";

export type Source = {
  id: string;
  kind: SourceKind;
  title: string;
  url?: string;
  revised?: string;
  effective?: string;
  checked: string;
};

export const SOURCES: Record<string, Source> = {
  dupiGL: {
    id: "dupiGL",
    kind: "最適使用推進GL",
    title: "最適使用推進ガイドライン デュピルマブ（アトピー性皮膚炎）",
    url: "https://www.mhlw.go.jp/content/12404000/001167635.pdf",
    revised: "平成30年4月（令和5年9月改訂）",
    checked: CHECKED_DATE,
  },
  dupiRece: {
    id: "dupiRece",
    kind: "留意事項通知",
    title: "保医発0925第4号 デュピルマブ製剤の留意事項の一部改正",
    url: "https://kouseikyoku.mhlw.go.jp/tokaihokuriku/iryo_hoken/yakka/000291363.pdf",
    revised: "令和5年9月25日",
    checked: CHECKED_DATE,
  },
  dupiRece2025: {
    id: "dupiRece2025",
    kind: "留意事項通知",
    title: "保医発1222第4号（ADの摘要欄は変更なし）",
    url: "https://kouseikyoku.mhlw.go.jp/kantoshinetsu/071223_004.pdf",
    revised: "令和7年12月22日",
    checked: CHECKED_DATE,
  },
  nemoGL: {
    id: "nemoGL",
    kind: "最適使用推進GL",
    title: "最適使用推進ガイドライン ネモリズマブ（アトピー性皮膚炎に伴うそう痒）",
    url: "https://www.mhlw.go.jp/content/12404000/001254159.pdf",
    revised: "令和4年5月（令和6年5月改訂）",
    checked: CHECKED_DATE,
  },
  nemoRece: {
    id: "nemoRece",
    kind: "留意事項通知",
    title: "保医発0521第2号 ネモリズマブ製剤の留意事項の一部改正",
    url: "https://www.mhlw.go.jp/content/12404000/001365034.pdf",
    revised: "令和6年5月21日",
    checked: CHECKED_DATE,
  },
  nemo30PI: {
    id: "nemo30PI",
    kind: "添付文書",
    title: "ミチーガ皮下注用30mgバイアル 添付文書",
    url: "https://www.pmda.go.jp/PmdaSearch/iyakuDetail/730155_4490408D1021_1_04",
    revised: "2025年6月改訂（第5版）",
    checked: CHECKED_DATE,
  },
  lebriPI: {
    id: "lebriPI",
    kind: "添付文書",
    title: "イブグリース 添付文書",
    url: "https://www.pmda.go.jp/PmdaSearch/iyakuDetail/530471_4490410G1025_1_03",
    revised: "2025年5月改訂（第3版）",
    checked: CHECKED_DATE,
  },
  lebriRece: {
    id: "lebriRece",
    kind: "留意事項通知",
    title: "レブリキズマブ製剤 保険適用上の留意事項（GL抄を含む）",
    url: "https://www.mhlw.go.jp/content/12404000/001242882.pdf",
    revised: "令和6年4月16日",
    effective: "令和6年4月17日",
    checked: CHECKED_DATE,
  },
  traloGL: {
    id: "traloGL",
    kind: "最適使用推進GL",
    title: "最適使用推進ガイドライン トラロキヌマブ（アトピー性皮膚炎）",
    url: "https://www.pmda.go.jp/files/000267744.pdf",
    revised: "令和5年3月（令和6年4月改訂）",
    checked: CHECKED_DATE,
  },
  traloRece: {
    id: "traloRece",
    kind: "留意事項通知",
    title: "保医発0314第5号 トラロキヌマブ製剤の留意事項",
    url: "https://kouseikyoku.mhlw.go.jp/kyushu/000269172.pdf",
    revised: "令和5年3月14日",
    checked: CHECKED_DATE,
  },
  riskPI: {
    id: "riskPI",
    kind: "添付文書",
    title: "スキリージ 添付文書",
    url: "https://www.pmda.go.jp/PmdaSearch/iyakuDetail/ResultDataSetPDF/112130_3999450G1028_1_10",
    revised: "2026年9月改訂（第6版）",
    checked: CHECKED_DATE,
  },
  riskGuide: {
    id: "riskGuide",
    kind: "適正使用ガイド",
    title: "スキリージ 適正使用ガイド（医療関係者向け）",
    url: "https://www.pmda.go.jp/RMP/www/112130/f4f1ec12-358c-4011-929f-2c19df297d5d/112130_3999450G1028_11_007RMPm.pdf",
    revised: "2026年11月作成",
    checked: CHECKED_DATE,
  },
  memo: { id: "memo", kind: "院内ルール", title: "院内の運用（スイッチ時のスコア）2026-12-02", checked: CHECKED_DATE },
  legacy: { id: "legacy", kind: "既存アプリ", title: "院内ポータル「生物学的製剤」ページの登録内容（2025-04-01）", checked: CHECKED_DATE },
};

export type Fact = { text: string; src?: string; status: Status };

export type Regimen = {
  label: string;
  /** 適用する年齢・体重 */
  minAge?: number;
  maxAgeEx?: number;
  minWeight?: number;
  maxWeightEx?: number;
  spec: string;
  initialMg: number;
  maintMg: number;
  intervalWeeks: number;
  text: string;
  src?: string;
  status: Status;
};

export type Lab = { name: string; what: string; why: string; when: string; src?: string; status: Status };

export type Indication = {
  disease: DiseaseId;
  label: string;
  minAge: number;
  maxAgeEx?: number;
  minWeight?: number;
  ageText: string;
  ageStatus: Status;
  ageSrc?: string;
  specs: string[];
  regimens: Regimen[];
  /** 採点で必要な項目（指標） */
  requiredMetrics: MetricId[];
  criteria: Criterion[];
  criteriaFacts: Fact[];
  exceptions: Fact[];
  priorTx: Fact[];
  facility: Fact[];
  doctorReq: { options: string[]; fact: Fact };
  continuation: Fact[];
  labs: Lab[];
  preChecks: Fact[];
  karte: string[];
  receipt: Fact[];
  commentCode: Fact;
  switchRule: Fact;
};

export type DrugDef = {
  id: string;
  name: string;
  generic: string;
  selfInjection: Fact;
  indications: Indication[];
  /** 既存アプリから引き継いだだけで、バイオスコア用の確認がまだのもの */
  legacy?: boolean;
};

const ADT_CRITERIA: Criterion[] = [
  { metric: "iga", min: 3, label: "IGA 3以上" },
  {
    metric: "easi",
    min: 16,
    label: "EASI 16以上",
    alternative: { metric: "headEasi", min: 2.4, label: "頭頸部EASI（目安2.4以上、7歳以下4.8以上）" },
  },
  { metric: "bsa", min: 10, label: "BSA 10%以上" },
];

const AD_LABS_COMMON = (src: string): Lab[] => [
  { name: "寄生虫感染の確認（問診）", what: "海外渡航歴・生肉の摂取・寄生虫治療歴", why: "寄生虫感染があれば投与前に治療すると定められている", when: "投与前", src, status: "確認済" },
];

const NO_CODE: Fact = { text: "レセプト電算処理システム用コメントコードは公式資料で未確認。医事スタッフが最新のコード表で確認する", status: "医事確認" };
// スイッチ時のスコア：公式資料に規定は見当たらない。院内の運用として決めた（2026-12-02）。
// 日本皮膚科学会の資料ではなく、院内の患者さんの症例にもとづく運用。
const SWITCH_UNKNOWN: Fact = {
  text: "院内の運用：スイッチ時も、摘要欄には初回導入時（1剤目の投与前）のスコアを記載する。公式資料には規定が見当たらない",
  src: "memo",
  status: "院内運用",
};
const MEMO_SWITCH: Fact = {
  text: "院内の運用：スイッチ時の現在のスコアは EASI 3〜7 程度でよい（前の薬で改善しているため低くなる）。院内症例にもとづく目安で、日本皮膚科学会の基準ではない。画面では自動判定しない",
  src: "memo",
  status: "院内運用",
};

const dupiDoctor = {
  options: ["施設要件ア（皮膚科5年以上・成人小児）", "施設要件イ（アレルギー3年以上を含む6年以上・成人のみ）", "施設要件ウ（小児科3年＋アレルギー3年を含む6年以上・小児のみ）"],
  fact: { text: "治療責任者の医師要件の区分（ア・イ・ウ）を摘要欄に記載", src: "dupiRece", status: "確認済" as Status },
};

export const DRUGS: DrugDef[] = [
  {
    id: "dupixent",
    name: "デュピクセント",
    generic: "デュピルマブ",
    selfInjection: { text: "自己投与は医師が妥当性を判断し、教育・訓練のうえで行う。保険上の在宅自己注射の扱いは医事確認", src: "dupiGL", status: "医事確認" },
    indications: [
      {
        disease: "ad",
        label: "既存治療で効果不十分なアトピー性皮膚炎",
        minAge: 0.5,
        minWeight: 5,
        ageText: "生後6か月以上（小児は体重5kg以上）",
        ageStatus: "確認済",
        ageSrc: "dupiGL",
        specs: ["300mgペン", "200mgペン"], // 院内で採用している規格（ペン型のみ・2026-12-03 院長の指示）
        regimens: [
          { label: "成人", minAge: 18, spec: "300mgペン", initialMg: 600, maintMg: 300, intervalWeeks: 2, text: "初回600mg、以後300mgを2週間隔", src: "dupiRece", status: "確認済" },
          { label: "小児 5〜15kg未満", maxAgeEx: 18, minWeight: 5, maxWeightEx: 15, spec: "200mgペン", initialMg: 200, maintMg: 200, intervalWeeks: 4, text: "200mgを4週間隔", src: "dupiRece", status: "確認済" },
          { label: "小児 15〜30kg未満", maxAgeEx: 18, minWeight: 15, maxWeightEx: 30, spec: "300mgペン", initialMg: 300, maintMg: 300, intervalWeeks: 4, text: "300mgを4週間隔", src: "dupiRece", status: "確認済" },
          { label: "小児 30〜60kg未満", maxAgeEx: 18, minWeight: 30, maxWeightEx: 60, spec: "200mgペン", initialMg: 400, maintMg: 200, intervalWeeks: 2, text: "初回400mg、以後200mgを2週間隔", src: "dupiRece", status: "確認済" },
          { label: "小児 60kg以上", maxAgeEx: 18, minWeight: 60, spec: "300mgペン", initialMg: 600, maintMg: 300, intervalWeeks: 2, text: "初回600mg、以後300mgを2週間隔", src: "dupiRece", status: "確認済" },
        ],
        requiredMetrics: ["iga", "easi", "headEasi", "bsa"],
        criteria: ADT_CRITERIA,
        criteriaFacts: [
          { text: "IGA 3以上、EASI 16以上（または顔面の広範囲に強い炎症：目安 頭頸部EASI 2.4以上、7歳以下4.8以上）、BSA 10%以上をすべて満たす", src: "dupiGL", status: "確認済" },
        ],
        exceptions: [{ text: "EASIが16未満でも、顔面の広範囲に強い炎症（頭頸部EASIが目安以上）なら対象になりうる。医師が判断する", src: "dupiGL", status: "確認済" }],
        priorTx: [
          { text: "前治療要件ア（成人）：ストロング以上のステロイド外用薬またはカルシニューリン阻害外用薬で直近6か月以上の適切な治療", src: "dupiRece", status: "確認済" },
          { text: "前治療要件イ（小児）：ミディアム以上で直近6か月以上", src: "dupiRece", status: "確認済" },
          { text: "前治療要件ウ：外用薬の過敏症・顕著な副作用で外用のみの継続が困難", src: "dupiRece", status: "確認済" },
        ],
        facility: [{ text: "施設要件（製造販売後調査、医薬品情報管理、重篤な過敏症への対応体制）", src: "dupiGL", status: "確認済" }],
        doctorReq: dupiDoctor,
        continuation: [{ text: "投与開始から16週後までに治療反応が得られない場合は中止。投与中は定期的に効果を確認", src: "dupiGL", status: "確認済" }],
        labs: [
          ...AD_LABS_COMMON("dupiGL"),
          { name: "血算（好酸球）", what: "好酸球数", why: "投与中は好酸球数の推移に注意とされている。開始前の値を控える", when: "投与前・医師の指示時", src: "dupiGL", status: "確認済" },
        ],
        preChecks: [
          { text: "生ワクチンの予定がないか", src: "dupiGL", status: "確認済" },
          { text: "保湿薬・抗炎症外用薬の併用を続ける説明", src: "dupiGL", status: "確認済" },
        ],
        karte: ["IGA・EASI（全身・頭頸部）・BSAと評価日", "前治療の内容と期間", "効果不十分の内容", "小児は体重"],
        receipt: [
          { text: "医師要件（施設要件ア・イ・ウ）のどれに該当するか", src: "dupiRece", status: "確認済" },
          { text: "前治療要件（ア・イ・ウ）のどれに該当するか", src: "dupiRece", status: "確認済" },
          { text: "IGAスコア", src: "dupiRece", status: "確認済" },
          { text: "全身または頭頸部のEASIスコア", src: "dupiRece", status: "確認済" },
          { text: "体表面積に占める病変の割合（%）", src: "dupiRece", status: "確認済" },
          { text: "小児の場合は体重（kg）", src: "dupiRece", status: "確認済" },
          { text: "継続投与時は投与開始時の情報を記載", src: "dupiRece", status: "確認済" },
        ],
        commentCode: NO_CODE,
        switchRule: SWITCH_UNKNOWN,
      },
      {
        disease: "pn",
        label: "結節性痒疹（効能・用法は公式資料確認）",
        minAge: 18,
        ageText: "公式資料で未確認（成人として仮表示）",
        ageStatus: "公式資料確認",
        specs: ["300mgペン"], // 院内で採用している規格（ペン型のみ・2026-12-03 院長の指示）
        regimens: [{ label: "公式資料確認", spec: "300mg", initialMg: 600, maintMg: 300, intervalWeeks: 2, text: "結節性痒疹の用法・用量は公式資料で未確認", status: "公式資料確認" }],
        requiredMetrics: ["pnCount", "igaPnS", "nrs", "itch"],
        criteria: [],
        criteriaFacts: [{ text: "結節性痒疹の投与基準は確認した資料に見当たらない", status: "公式資料確認" }],
        exceptions: [],
        priorTx: [{ text: "公式資料で未確認", status: "公式資料確認" }],
        facility: [{ text: "公式資料で未確認", status: "公式資料確認" }],
        doctorReq: { options: [], fact: { text: "公式資料で未確認", status: "公式資料確認" } },
        continuation: [{ text: "公式資料で未確認", status: "公式資料確認" }],
        labs: AD_LABS_COMMON("dupiGL"),
        preChecks: [],
        karte: ["結節の数・かゆみNRS・かゆみスコアと評価日"],
        receipt: [{ text: "摘要欄の記載事項は公式資料で未確認", status: "医事確認" }],
        commentCode: NO_CODE,
        switchRule: SWITCH_UNKNOWN,
      },
    ],
  },
  {
    id: "mitchga60",
    name: "ミチーガ 60mgシリンジ",
    generic: "ネモリズマブ",
    selfInjection: { text: "13歳以上の60mgシリンジは、医師が妥当性を判断し教育・訓練のうえで自己投与可。保険上の扱いは医事確認", src: "nemoGL", status: "医事確認" },
    indications: [
      {
        disease: "ad",
        label: "アトピー性皮膚炎に伴うそう痒（既存治療で効果不十分な場合に限る）",
        minAge: 13,
        ageText: "成人および13歳以上",
        ageStatus: "確認済",
        ageSrc: "nemoGL",
        specs: ["60mgシリンジ"],
        regimens: [{ label: "13歳以上", minAge: 13, spec: "60mgシリンジ", initialMg: 60, maintMg: 60, intervalWeeks: 4, text: "1回60mgを4週間隔（初回も同量）", src: "nemoGL", status: "確認済" }],
        requiredMetrics: ["nrsMin3d", "vasMin3d", "itchMin3d", "easi"],
        criteria: [
          { metric: "nrsMin3d", min: 5, label: "そう痒NRS 5以上（3日間すべて）", orWith: { metric: "vasMin3d", min: 50, label: "そう痒VAS 50以上（3日間すべて）" } },
          { metric: "itchMin3d", min: 3, label: "かゆみスコア 3以上（3日間すべて）" },
          { metric: "easi", min: 10, label: "EASI 10以上" },
        ],
        criteriaFacts: [
          { text: "投与2日前〜開始日の3日間すべてで「そう痒VAS 50以上 または NRS 5以上」かつ「かゆみスコア 3以上」、EASI 10以上", src: "nemoGL", status: "確認済" },
        ],
        exceptions: [{ text: "過敏症・禁忌で外用薬・内服薬が不適切な場合は、その前治療の併用は不要", src: "nemoGL", status: "確認済" }],
        priorTx: [
          { text: "ストロング以上のステロイド外用薬またはカルシニューリン阻害外用薬を4週間以上", src: "nemoGL", status: "確認済" },
          { text: "抗ヒスタミン薬または抗アレルギー薬の内服を2週間以上", src: "nemoGL", status: "確認済" },
        ],
        facility: [{ text: "施設要件（GLの記載に従う）", src: "nemoGL", status: "確認済" }],
        doctorReq: {
          options: ["医師要件ア（皮膚科5年以上）", "医師要件イ（成人のみ・アレルギー3年以上を含む6年以上）", "医師要件ウ（小児のみ・小児科3年＋アレルギー3年を含む6年以上）"],
          fact: { text: "医師要件ア〜ウのうち該当するものを摘要欄に記載", src: "nemoRece", status: "確認済" },
        },
        continuation: [{ text: "投与開始から16週後までに治療反応が得られない場合は中止", src: "nemoGL", status: "確認済" }],
        labs: [
          { name: "TARCは効果判定に使わない", what: "血清TARC", why: "投与後に一時的に上がるため、開始後しばらくは病勢の目安にならない", when: "—", src: "nemo30PI", status: "確認済" },
          { name: "定期採血", what: "必須検査の定めはない", why: "医師の指示があれば実施", when: "医師の指示時", src: "nemoGL", status: "確認済" },
        ],
        preChecks: [{ text: "重篤な過敏症の観察体制", src: "nemoGL", status: "確認済" }],
        karte: ["3日間（2日前・前日・当日）のNRSまたはVASとかゆみスコア", "EASIと評価日", "外用・内服の前治療と期間"],
        receipt: [
          { text: "医師要件ア〜ウのうち該当するもの", src: "nemoRece", status: "確認済" },
          { text: "ステロイド外用（ストロング以上）またはCI外用の治療期間（4週未満・未実施なら理由）", src: "nemoRece", status: "確認済" },
          { text: "抗ヒスタミン薬・抗アレルギー薬の内服期間（2週未満・未実施なら理由）", src: "nemoRece", status: "確認済" },
          { text: "そう痒VASまたはNRS（投与開始2日前〜開始日の3日間すべての値）", src: "nemoRece", status: "確認済" },
          { text: "かゆみスコア（3日間すべての値）", src: "nemoRece", status: "確認済" },
          { text: "EASIスコア", src: "nemoRece", status: "確認済" },
          { text: "継続投与時は投与開始時の情報を記載", src: "nemoRece", status: "確認済" },
        ],
        commentCode: NO_CODE,
        switchRule: SWITCH_UNKNOWN,
      },
    ],
  },
  {
    id: "mitchga30",
    name: "ミチーガ 30mgバイアル",
    generic: "ネモリズマブ",
    selfInjection: { text: "30mgバイアルの自己投与の記載はない。院内注射として扱う", src: "nemo30PI", status: "院内運用" },
    indications: [
      {
        disease: "ad",
        label: "アトピー性皮膚炎に伴うそう痒（既存治療で効果不十分な場合に限る）",
        minAge: 6,
        maxAgeEx: 13,
        ageText: "6歳以上13歳未満",
        ageStatus: "確認済",
        ageSrc: "nemoGL",
        specs: ["30mgバイアル"],
        regimens: [{ label: "6〜13歳未満", minAge: 6, maxAgeEx: 13, spec: "30mgバイアル", initialMg: 30, maintMg: 30, intervalWeeks: 4, text: "1回30mgを4週間隔（初回も同量）", src: "nemoGL", status: "確認済" }],
        requiredMetrics: ["itchMin3d", "easi"],
        criteria: [
          { metric: "itchMin3d", min: 3, label: "かゆみスコア 3以上（3日間すべて）" },
          { metric: "easi", min: 10, label: "EASI 10以上" },
        ],
        criteriaFacts: [{ text: "投与2日前〜開始日の3日間すべてで かゆみスコア 3以上、EASI 10以上", src: "nemoGL", status: "確認済" }],
        exceptions: [{ text: "60mgシリンジと30mgバイアルは生物学的同等性が確認されていない。13歳以上に60mgを使うときはシリンジ", src: "nemoGL", status: "確認済" }],
        priorTx: [
          { text: "ストロング以上のステロイド外用薬またはCI外用薬を4週間以上", src: "nemoGL", status: "確認済" },
          { text: "抗ヒスタミン薬または抗アレルギー薬の内服を2週間以上", src: "nemoGL", status: "確認済" },
        ],
        facility: [{ text: "施設要件（GLの記載に従う）", src: "nemoGL", status: "確認済" }],
        doctorReq: {
          options: ["医師要件ア（皮膚科5年以上）", "医師要件ウ（小児のみ・小児科3年＋アレルギー3年を含む6年以上）"],
          fact: { text: "医師要件のうち該当するものを摘要欄に記載", src: "nemoRece", status: "確認済" },
        },
        continuation: [{ text: "投与開始から16週後までに治療反応が得られない場合は中止", src: "nemoGL", status: "確認済" }],
        labs: [{ name: "TARCは効果判定に使わない", what: "血清TARC", why: "投与後に一時的に上がる", when: "—", src: "nemo30PI", status: "確認済" }],
        preChecks: [],
        karte: ["3日間のかゆみスコア", "EASIと評価日", "前治療と期間", "体重"],
        receipt: [
          { text: "医師要件のうち該当するもの", src: "nemoRece", status: "確認済" },
          { text: "外用薬・内服薬の治療期間（不足・未実施なら理由）", src: "nemoRece", status: "確認済" },
          { text: "かゆみスコア（3日間すべての値）", src: "nemoRece", status: "確認済" },
          { text: "EASIスコア", src: "nemoRece", status: "確認済" },
        ],
        commentCode: NO_CODE,
        switchRule: SWITCH_UNKNOWN,
      },
      {
        disease: "pn",
        label: "結節性痒疹（既存治療で効果不十分な場合）",
        minAge: 13,
        ageText: "成人および13歳以上",
        ageStatus: "確認済",
        ageSrc: "nemo30PI",
        specs: ["30mgバイアル"],
        regimens: [{ label: "13歳以上", minAge: 13, spec: "30mgバイアル", initialMg: 60, maintMg: 30, intervalWeeks: 4, text: "初回60mg（30mgバイアル2本）、以後30mgを4週間隔", src: "nemo30PI", status: "確認済" }],
        requiredMetrics: ["pnCount", "igaPnS", "nrs", "itch"],
        criteria: [],
        criteriaFacts: [
          { text: "結節性痒疹は最適使用推進ガイドラインの対象外。保険上の数値基準は医事確認", status: "医事確認" },
          { text: "（参考：臨床試験の組入れ基準であり投与基準ではない）PP-NRS 7以上、かゆみスコア 3以上、全身の結節 20個以上", src: "nemo30PI", status: "確認済" },
        ],
        exceptions: [],
        priorTx: [{ text: "既存治療で効果不十分であること（具体的な期間は公式資料確認）", src: "nemo30PI", status: "公式資料確認" }],
        facility: [{ text: "公式資料確認", status: "公式資料確認" }],
        doctorReq: { options: [], fact: { text: "医師要件の記載の要否は医事確認", status: "医事確認" } },
        continuation: [{ text: "公式資料確認", status: "公式資料確認" }],
        labs: [],
        preChecks: [],
        karte: ["結節の数・IGA PN-S・かゆみNRS・かゆみスコアと評価日"],
        receipt: [{ text: "結節性痒疹の摘要欄記載事項は公式資料で未確認", status: "医事確認" }],
        commentCode: NO_CODE,
        switchRule: SWITCH_UNKNOWN,
      },
    ],
  },
  {
    id: "ebglyss",
    name: "イブグリース",
    generic: "レブリキズマブ",
    selfInjection: { text: "投与開始は医療機関で。自己投与は医師が妥当性を判断し教育・訓練のうえで。保険上の扱いは医事確認", src: "lebriPI", status: "医事確認" },
    indications: [
      {
        disease: "ad",
        label: "既存治療で効果不十分なアトピー性皮膚炎",
        minAge: 12,
        minWeight: 40,
        ageText: "成人および12歳以上かつ体重40kg以上の小児",
        ageStatus: "確認済",
        ageSrc: "lebriPI",
        specs: ["250mgシリンジ", "250mgオートインジェクター"],
        regimens: [
          { label: "2週間隔", minAge: 12, spec: "250mg", initialMg: 500, maintMg: 250, intervalWeeks: 2, text: "初回と2週後に500mg、4週以降250mgを2週間隔", src: "lebriPI", status: "確認済" },
          { label: "4週間隔（状態に応じて）", minAge: 12, spec: "250mg", initialMg: 500, maintMg: 250, intervalWeeks: 4, text: "4週以降250mgを4週間隔も可（患者の状態に応じて）", src: "lebriPI", status: "確認済" },
        ],
        requiredMetrics: ["iga", "easi", "headEasi", "bsa"],
        criteria: ADT_CRITERIA,
        criteriaFacts: [{ text: "IGA 3以上、EASI 16以上（または頭頸部EASI 2.4以上の目安）、BSA 10%以上をすべて満たす", src: "lebriRece", status: "確認済" }],
        exceptions: [{ text: "頭頸部EASIによる例外は医師が判断", src: "lebriRece", status: "確認済" }],
        priorTx: [{ text: "ストロング以上またはCI外用薬で直近6か月以上の適切な治療、または副作用等で継続困難", src: "lebriRece", status: "確認済" }],
        facility: [{ text: "施設要件（GLの記載に従う）", src: "lebriRece", status: "確認済" }],
        doctorReq: { options: ["治療の責任者の要件（区分は医事確認）"], fact: { text: "治療の責任者の要件のいずれに該当するかを摘要欄に記載", src: "lebriRece", status: "確認済" } },
        continuation: [{ text: "通常16週までに効果が得られる。16週までに反応がなければ中止を考慮", src: "lebriPI", status: "確認済" }],
        labs: AD_LABS_COMMON("lebriPI"),
        preChecks: [{ text: "生ワクチンの予定がないか", src: "lebriPI", status: "確認済" }],
        karte: ["IGA・EASI（全身・頭頸部）・BSAと評価日", "前治療と期間", "18歳未満は体重"],
        receipt: [
          { text: "治療の責任者の要件のいずれに該当するか", src: "lebriRece", status: "確認済" },
          { text: "疾患活動性の数値の記載は、この通知の範囲では求められていない（医事確認）", src: "lebriRece", status: "医事確認" },
        ],
        commentCode: NO_CODE,
        switchRule: SWITCH_UNKNOWN,
      },
    ],
  },
  {
    id: "adtralza",
    name: "アドトラーザ",
    generic: "トラロキヌマブ",
    selfInjection: { text: "在宅自己注射の対象かは最終告示で未確認", status: "医事確認" },
    indications: [
      {
        disease: "ad",
        label: "既存治療で効果不十分なアトピー性皮膚炎",
        minAge: 18,
        ageText: "成人",
        ageStatus: "確認済",
        ageSrc: "traloGL",
        specs: ["150mgシリンジ"],
        regimens: [{ label: "成人", minAge: 18, spec: "150mgシリンジ", initialMg: 600, maintMg: 300, intervalWeeks: 2, text: "初回600mg、以後300mgを2週間隔", src: "traloRece", status: "確認済" }],
        requiredMetrics: ["iga", "easi", "headEasi", "bsa"],
        criteria: ADT_CRITERIA,
        criteriaFacts: [{ text: "IGA 3以上、EASI 16以上（または頭頸部EASI 2.4以上の目安）、BSA 10%以上をすべて満たす", src: "traloGL", status: "確認済" }],
        exceptions: [{ text: "寛解後に再燃し再開する場合、前治療要件②を満たす必要はない（総合的に判断）", src: "traloGL", status: "確認済" }],
        priorTx: [
          { text: "前治療要件ア：ストロング以上またはCI外用薬で直近6か月以上", src: "traloRece", status: "確認済" },
          { text: "前治療要件イ：外用薬の過敏症・副作用で外用のみの継続が困難", src: "traloRece", status: "確認済" },
        ],
        facility: [{ text: "製造販売後調査・医薬品情報管理・重篤な過敏症への対応体制", src: "traloGL", status: "確認済" }],
        doctorReq: {
          options: ["医師要件ア（皮膚科5年以上）", "医師要件イ（アレルギー3年以上を含む6年以上）"],
          fact: { text: "医師要件ア・イのどちらかを摘要欄に記載", src: "traloRece", status: "確認済" },
        },
        continuation: [{ text: "投与開始から16週後までに治療反応がなければ中止。寛解が約6か月続けば一時中止を検討", src: "traloGL", status: "確認済" }],
        labs: AD_LABS_COMMON("traloGL"),
        preChecks: [{ text: "生ワクチンの予定がないか", src: "traloGL", status: "確認済" }],
        karte: ["IGA・EASI（全身・頭頸部）・BSAと評価日", "前治療と期間"],
        receipt: [
          { text: "医師要件（ア・イ）", src: "traloRece", status: "確認済" },
          { text: "前治療要件（ア・イ）", src: "traloRece", status: "確認済" },
          { text: "IGA、全身または頭頸部のEASI、体表面積の割合（%）", src: "traloRece", status: "確認済" },
          { text: "継続投与時は投与開始時の情報を記載", src: "traloRece", status: "確認済" },
        ],
        commentCode: NO_CODE,
        switchRule: SWITCH_UNKNOWN,
      },
    ],
  },
  {
    id: "skyrizi",
    name: "スキリージ",
    generic: "リサンキズマブ",
    selfInjection: { text: "ペンを含むすべての製剤で患者による自己投与は認められていない。必ず医療従事者が投与", src: "riskGuide", status: "確認済" },
    indications: [
      {
        disease: "pso",
        label: "既存治療で効果不十分な尋常性乾癬（ほか乾癬性関節炎・膿疱性乾癬・乾癬性紅皮症）",
        minAge: 6,
        ageText: "成人および6歳以上の小児",
        ageStatus: "確認済",
        ageSrc: "riskPI",
        specs: ["150mgシリンジ", "150mgペン", "75mgシリンジ", "55mgシリンジ"],
        regimens: [
          { label: "成人", minAge: 18, spec: "150mg", initialMg: 150, maintMg: 150, intervalWeeks: 12, text: "150mgを初回・4週後、以降12週間隔（状態により75mg）", src: "riskPI", status: "確認済" },
          { label: "小児40kg以上", minAge: 6, maxAgeEx: 18, minWeight: 40, spec: "150mg", initialMg: 150, maintMg: 150, intervalWeeks: 12, text: "150mgを初回・4週後、以降12週間隔", src: "riskPI", status: "確認済" },
          { label: "小児40kg未満", minAge: 6, maxAgeEx: 18, maxWeightEx: 40, spec: "55mgシリンジ", initialMg: 55, maintMg: 55, intervalWeeks: 12, text: "55mgを初回・4週後、以降12週間隔", src: "riskPI", status: "確認済" },
        ],
        requiredMetrics: ["pasi", "psoBsa", "pga"],
        criteria: [{ metric: "psoBsa", min: 10, label: "皮疹が体表面積の10%以上（または難治性の皮疹・関節症状・膿疱）" }],
        criteriaFacts: [
          { text: "光線療法を含む既存の全身療法（生物製剤を除く）で効果不十分で、皮疹がBSA 10%以上、または難治性の皮疹・関節症状・膿疱", src: "riskPI", status: "確認済" },
          { text: "（参考：臨床試験の組入れ基準）PASI 12以上、sPGA 3以上、BSA 10%以上", src: "riskPI", status: "確認済" },
          { text: "最適使用推進ガイドラインの有無・数値基準は未確認", status: "公式資料確認" },
        ],
        exceptions: [{ text: "BSA 10%未満でも、難治性の皮疹・関節症状・膿疱があれば対象になりうる（医師判断）", src: "riskPI", status: "確認済" }],
        priorTx: [{ text: "光線療法を含む既存の全身療法（生物製剤を除く）で効果不十分", src: "riskPI", status: "確認済" }],
        facility: [{ text: "結核等の感染症を含む緊急時に十分対応できる施設で、十分な知識・経験をもつ医師のもとで使用", src: "riskPI", status: "確認済" }],
        doctorReq: { options: [], fact: { text: "摘要欄への医師要件の記載の要否は医事確認", status: "医事確認" } },
        continuation: [{ text: "通常16週以内に反応。16週以内に反応がなければ継続を慎重に再考", src: "riskPI", status: "確認済" }],
        labs: [
          { name: "結核（問診・胸部X線・IGRAまたはツ反、必要に応じ胸部CT）", what: "潜在性結核を含む結核感染", why: "結核を活動化させるおそれがあるため（警告）", when: "投与前（必須）・投与中も定期的に", src: "riskPI", status: "確認済" },
          { name: "B型肝炎（HBs抗原・HBs抗体・HBc抗体）", what: "B型肝炎ウイルス感染の有無・既往", why: "再活性化の報告がある", when: "投与前", src: "riskGuide", status: "確認済" },
          { name: "感染症の問診（発熱・咳など）", what: "感染症の徴候", why: "重篤な感染症の患者は禁忌。疑われるときは延期を検討", when: "毎回の投与前", src: "riskGuide", status: "確認済" },
          { name: "血算・肝機能", what: "好中球・AST/ALT", why: "副作用の早期発見", when: "医師の指示時", status: "院内運用" },
        ],
        preChecks: [
          { text: "活動性結核・重篤な感染症がないか（禁忌）", src: "riskPI", status: "確認済" },
          { text: "生ワクチンの予定がないか。予防接種は投与開始前に完了", src: "riskGuide", status: "確認済" },
          { text: "他の生物製剤と併用していないか", src: "riskPI", status: "確認済" },
        ],
        karte: ["PASI・BSA・PGAと評価日", "既存全身療法の内容", "結核・B型肝炎の検査結果と日付"],
        receipt: [{ text: "乾癬のスキリージの摘要欄記載事項は公式資料で未確認", status: "医事確認" }],
        commentCode: NO_CODE,
        switchRule: SWITCH_UNKNOWN,
      },
    ],
  },
];

// 既存の「生物学的製剤」ページに登録されている薬剤（バイオスコア用の確認は未了）
const KNOWN = new Set(["dupixent", "mitiga", "ebglyss", "adtralza", "skyrizi"]);
const LEGACY_DISEASE = (names: string[]): DiseaseId | null =>
  names.some((n) => n.includes("尋常性乾癬")) ? "pso" : names.some((n) => n.includes("アトピー")) ? "ad" : null;

export const LEGACY_DRUGS: DrugDef[] = biologicDrugs
  .filter((d) => !KNOWN.has(d.id))
  .flatMap((d) => {
    const dz = LEGACY_DISEASE(d.diseases);
    if (!dz) return [];
    const fact = (t: string): Fact => ({ text: t, src: "legacy", status: "公式資料確認" });
    const ind: Indication = {
      disease: dz,
      label: d.diseases.join("・"),
      minAge: 18,
      ageText: "既存登録内容から（年齢は公式資料確認）",
      ageStatus: "公式資料確認",
      specs: d.dosage.map((x) => `${x.form} ${x.strength}`),
      regimens: [{ label: "既存登録", spec: d.dosage[0]?.strength ?? "", initialMg: 0, maintMg: 0, intervalWeeks: 0, text: `${d.schedule.induction}／${d.schedule.maintenance}`, src: "legacy", status: "公式資料確認" }],
      requiredMetrics: dz === "pso" ? ["pasi", "psoBsa", "pga"] : ["iga", "easi", "headEasi", "bsa"],
      criteria: [],
      criteriaFacts: [fact("投与基準はバイオスコア用に未確認")],
      exceptions: [],
      priorTx: [fact("未確認")],
      facility: [fact("未確認")],
      doctorReq: { options: [], fact: fact("未確認") },
      continuation: [fact("未確認")],
      labs: [],
      preChecks: [],
      karte: [],
      receipt: d.receiptNotes.flatMap((r) => r.required.map((t) => fact(`${r.disease}：${t}`))),
      commentCode: NO_CODE,
      switchRule: SWITCH_UNKNOWN,
    };
    return [{ id: d.id, name: d.name, generic: d.genericName, selfInjection: fact(d.schedule.selfInjection ? "既存登録では自己注射可" : "既存登録では院内投与のみ"), indications: [ind], legacy: true }];
  });

export const ALL_DRUGS: DrugDef[] = [...DRUGS, ...LEGACY_DRUGS];
export const DRUG_BY_ID: Record<string, DrugDef> = Object.fromEntries(ALL_DRUGS.map((d) => [d.id, d]));
export const SWITCH_MEMO = MEMO_SWITCH;

export function indicationOf(drugId: string | null, disease: DiseaseId | null): Indication | null {
  if (!drugId || !disease) return null;
  return DRUG_BY_ID[drugId]?.indications.find((i) => i.disease === disease) ?? null;
}

export function regimenFor(ind: Indication, age: number | null, weight: number | null): Regimen | null {
  return (
    ind.regimens.find(
      (r) =>
        (r.minAge === undefined || (age !== null && age >= r.minAge)) &&
        (r.maxAgeEx === undefined || (age !== null && age < r.maxAgeEx)) &&
        (r.minWeight === undefined || (weight !== null && weight >= r.minWeight)) &&
        (r.maxWeightEx === undefined || (weight !== null && weight < r.maxWeightEx)),
    ) ?? null
  );
}

export function eligibility(ind: Indication, age: number | null, weight: number | null): { ok: boolean; reason?: string; warn?: string } {
  if (age === null) return { ok: false, reason: "年齢を入力してください" };
  if (age < ind.minAge) return { ok: false, reason: `対象は${ind.ageText}` };
  if (ind.maxAgeEx !== undefined && age >= ind.maxAgeEx) return { ok: false, reason: `対象は${ind.ageText}` };
  if (ind.minWeight !== undefined && age < 18) {
    if (weight === null) return { ok: true, warn: `18歳未満は体重${ind.minWeight}kg以上が条件。体重を入力してください` };
    if (weight < ind.minWeight) return { ok: false, reason: `18歳未満は体重${ind.minWeight}kg以上が条件` };
  }
  if (ind.ageStatus !== "確認済") return { ok: true, warn: `年齢条件は${ind.ageStatus}` };
  return { ok: true };
}
