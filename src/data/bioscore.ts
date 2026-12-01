// バイオスコア採点（看護師用）のデータ
// - 採点法（EASI・IGA・PASI・IGA PN-S・NRS など）の定義と、項目ごとの「何を見るか／点数の目安／採点例」
// - 対象薬（デュピクセント・ミチーガ30mg/60mg・イブグリース・スキリージ）の疾患・年齢の対応
// - 採血で「何を調べるか／なぜ調べるか」
// 根拠は各項目の source に書く。公的資料・学会資料で確かめられていないものは confirmed: false とし、
// 画面に「院長確認」と出す。患者名・IDは扱わない（入力欄を作らない）。

export type DiseaseId = "ad" | "pn" | "pso";

export const DISEASES: { id: DiseaseId; label: string; short: string; hint: string }[] = [
  { id: "ad", label: "アトピー性皮膚炎", short: "AD", hint: "湿疹・かゆみ。EASI・IGA・体表面積を採点" },
  { id: "pn", label: "結節性痒疹", short: "PN", hint: "硬いぶつぶつ（結節）。かゆみと結節の数を採点" },
  { id: "pso", label: "尋常性乾癬", short: "乾癬", hint: "銀白色のかさぶた状の紅斑。PASI・体表面積を採点" },
];

/** 根拠の表示用 */
export type Basis = { text: string; source?: string; url?: string; confirmed: boolean };

// ------------------------------------------------------------------
// 薬剤
// ------------------------------------------------------------------
export type DrugId = "dupixent" | "mitchga60" | "mitchga30" | "ebglyss" | "skyrizi";

export type DrugIndication = {
  disease: DiseaseId;
  /** 対象年齢の下限（歳。生後6か月なら 0.5） */
  minAge: number;
  /** 対象年齢の上限（この年齢「未満」。上限なしは undefined） */
  maxAgeExclusive?: number;
  /** 体重の下限（kg） */
  minWeight?: number;
  /** 画面に出す対象の説明 */
  note: string;
  basis: Basis;
};

export type LabItem = {
  name: string;
  what: string;
  why: string;
  timing: string;
  basis: Basis;
};

export type BioDrug = {
  id: DrugId;
  name: string;
  generic: string;
  indications: DrugIndication[];
  /** 院外処方（自己注射）で使えるか */
  selfInjection: Basis & { ok: boolean };
  labs: LabItem[];
};

const PI = (drug: string) => `添付文書（PMDA）：${drug}`;
const GL = (drug: string) => `厚生労働省 最適使用推進ガイドライン：${drug}`;
const URL = {
  dupiGL: "https://www.mhlw.go.jp/content/12404000/001167635.pdf",
  nemoGL: "https://www.mhlw.go.jp/content/12404000/001254159.pdf",
  nemoRece: "https://www.mhlw.go.jp/content/12404000/001365034.pdf",
  nemo30PI: "https://www.pmda.go.jp/PmdaSearch/iyakuDetail/730155_4490408D1021_1_04",
  lebriRece: "https://www.mhlw.go.jp/content/12404000/001242882.pdf",
  lebriPI: "https://www.pmda.go.jp/PmdaSearch/iyakuDetail/530471_4490410G1025_1_03",
};

const parasite = (src: string, url: string): LabItem => ({
  name: "寄生虫感染の確認（問診）",
  what: "海外渡航・生肉の摂取・寄生虫の治療歴など",
  why: "寄生虫感染があると先に治療が必要と定められているため",
  timing: "開始前",
  basis: { text: "投与前に寄生虫感染を治療すること", source: src, url, confirmed: true },
});

export const DRUGS: BioDrug[] = [
  {
    id: "dupixent",
    name: "デュピクセント",
    generic: "デュピルマブ",
    indications: [
      {
        disease: "ad",
        minAge: 0.5,
        minWeight: 5,
        note: "生後6か月以上（小児は体重5kg以上）。小児は体重で用量が変わる",
        basis: { text: "アトピー性皮膚炎：生後6か月以上（体重5kg以上）", source: GL("デュピルマブ（アトピー性皮膚炎）令和5年9月改訂"), url: URL.dupiGL, confirmed: true },
      },
      {
        disease: "pn",
        minAge: 18,
        note: "成人（院長確認）",
        basis: { text: "結節性痒疹の適応・年齢は公的資料で未確認", source: PI("デュピクセント"), confirmed: false },
      },
    ],
    selfInjection: { ok: true, text: "自己投与は医師が妥当性を判断し、教育・訓練のうえで行う（保険上の扱いは院長確認）", source: GL("デュピルマブ（アトピー性皮膚炎）"), url: URL.dupiGL, confirmed: false },
    labs: [
      parasite(GL("デュピルマブ（アトピー性皮膚炎）"), URL.dupiGL),
      {
        name: "血算（白血球分画・好酸球）",
        what: "好酸球の数",
        why: "投与中は好酸球数の推移に注意するよう定められている。開始前の値を控えておく",
        timing: "開始前・医師の指示時（間隔は院長確認）",
        basis: { text: "好酸球数の推移に注意（必須の定期採血の規定はなし）", source: GL("デュピルマブ（アトピー性皮膚炎）"), url: URL.dupiGL, confirmed: true },
      },
      {
        name: "TARC（アトピー性皮膚炎）",
        what: "アトピー性皮膚炎の病勢マーカー",
        why: "重症度と治療効果を数値で追うため",
        timing: "開始前・効果判定時（測るかは院長確認）",
        basis: { text: "当院で測るか・算定間隔は院長確認", confirmed: false },
      },
    ],
  },
  {
    id: "mitchga60",
    name: "ミチーガ 60mg",
    generic: "ネモリズマブ（60mgシリンジ）",
    indications: [
      {
        disease: "ad",
        minAge: 13,
        note: "13歳以上（アトピー性皮膚炎に伴うそう痒）。4週間隔",
        basis: { text: "アトピー性皮膚炎に伴うそう痒：成人および13歳以上に60mgを4週間隔（60mgシリンジ）", source: GL("ネモリズマブ 令和6年5月改訂"), url: URL.nemoGL, confirmed: true },
      },
    ],
    selfInjection: { ok: true, text: "自己投与は医師が妥当性を判断し、教育・訓練のうえで行う（保険上の扱いは院長確認）", source: GL("ネモリズマブ"), url: URL.nemoGL, confirmed: false },
    labs: [
      {
        name: "TARC は効果判定に使わない",
        what: "（参考）血清TARC",
        why: "ミチーガは投与後にTARCが一時的に上がるため、開始後しばらくは病勢の目安にならない",
        timing: "—",
        basis: { text: "血清TARCの一過性上昇あり", source: PI("ミチーガ"), url: URL.nemo30PI, confirmed: true },
      },
      {
        name: "定期採血",
        what: "必須の検査の定めはない",
        why: "医師の指示があれば実施",
        timing: "院長確認",
        basis: { text: "必須検査の記載なし", source: GL("ネモリズマブ"), url: URL.nemoGL, confirmed: false },
      },
    ],
  },
  {
    id: "mitchga30",
    name: "ミチーガ 30mg",
    generic: "ネモリズマブ（30mgバイアル）",
    indications: [
      {
        disease: "ad",
        minAge: 6,
        maxAgeExclusive: 13,
        note: "6歳以上13歳未満（アトピー性皮膚炎に伴うそう痒）。30mgを4週間隔",
        basis: { text: "6歳以上13歳未満に30mgを4週間隔", source: PI("ミチーガ皮下注用30mgバイアル 2025年6月改訂") + "／" + GL("ネモリズマブ"), url: URL.nemo30PI, confirmed: true },
      },
      {
        disease: "pn",
        minAge: 13,
        note: "13歳以上（初回60mg＝2バイアル、以後30mgを4週間隔）",
        basis: { text: "結節性痒疹：成人および13歳以上。初回60mg、以後30mgを4週間隔", source: PI("ミチーガ皮下注用30mgバイアル 2025年6月改訂"), url: URL.nemo30PI, confirmed: true },
      },
    ],
    selfInjection: { ok: false, text: "30mgバイアルの自己投与の記載はない → 院内注射として扱う（院長確認）", source: PI("ミチーガ皮下注用30mgバイアル"), url: URL.nemo30PI, confirmed: false },
    labs: [
      {
        name: "TARC は効果判定に使わない",
        what: "（参考）血清TARC",
        why: "ミチーガは投与後にTARCが一時的に上がるため、開始後しばらくは病勢の目安にならない",
        timing: "—",
        basis: { text: "血清TARCの一過性上昇あり", source: PI("ミチーガ"), url: URL.nemo30PI, confirmed: true },
      },
      {
        name: "定期採血",
        what: "必須の検査の定めはない",
        why: "医師の指示があれば実施",
        timing: "院長確認",
        basis: { text: "必須検査の記載なし", source: PI("ミチーガ"), url: URL.nemo30PI, confirmed: false },
      },
    ],
  },
  {
    id: "ebglyss",
    name: "イブグリース",
    generic: "レブリキズマブ",
    indications: [
      {
        disease: "ad",
        minAge: 12,
        minWeight: 40,
        note: "12歳以上（18歳未満は体重40kg以上）",
        basis: { text: "成人および12歳以上かつ体重40kg以上の小児", source: PI("イブグリース 2025年5月改訂"), url: URL.lebriPI, confirmed: true },
      },
    ],
    selfInjection: { ok: true, text: "開始は医療機関で。自己投与は医師が妥当性を判断し、教育・訓練のうえで行う（保険上の扱いは院長確認）", source: PI("イブグリース"), url: URL.lebriPI, confirmed: false },
    labs: [
      parasite(PI("イブグリース"), URL.lebriPI),
      {
        name: "TARC",
        what: "アトピー性皮膚炎の病勢マーカー",
        why: "重症度と治療効果を数値で追うため",
        timing: "開始前・効果判定時（測るかは院長確認）",
        basis: { text: "当院で測るか・算定間隔は院長確認", confirmed: false },
      },
    ],
  },
  {
    id: "skyrizi",
    name: "スキリージ",
    generic: "リサンキズマブ",
    indications: [
      {
        disease: "pso",
        minAge: 18,
        note: "成人（院長確認）",
        basis: { text: "乾癬の適応・年齢は公的資料で確認中", source: PI("スキリージ"), confirmed: false },
      },
    ],
    selfInjection: { ok: false, text: "当院では院内注射として扱う（院長確認）", source: PI("スキリージ"), confirmed: false },
    labs: [
      {
        name: "結核の検査（IGRA：T-SPOT／QFT、胸部X線）",
        what: "結核に感染していないか（潜在性結核を含む）",
        why: "免疫を抑える薬のため、結核が再燃・悪化するおそれがある",
        timing: "開始前",
        basis: { text: "確認中", source: PI("スキリージ"), confirmed: false },
      },
      {
        name: "B型肝炎の検査（HBs抗原・HBs抗体・HBc抗体）",
        what: "B型肝炎ウイルスに感染している（いた）か",
        why: "投与中にB型肝炎が再活性化するおそれがあるため。陽性ならHBV-DNAを追加",
        timing: "開始前",
        basis: { text: "確認中", source: "日本皮膚科学会 乾癬における生物学的製剤の使用ガイダンス", confirmed: false },
      },
      {
        name: "血算・肝機能（AST・ALT）・腎機能",
        what: "貧血・白血球・肝臓・腎臓の状態",
        why: "感染症や副作用を早く見つけるための基準値にするため",
        timing: "開始前・定期（間隔は院長確認）",
        basis: { text: "確認中", source: PI("スキリージ"), confirmed: false },
      },
    ],
  },
];

// ------------------------------------------------------------------
// 投与開始の目安（最適使用推進ガイドライン）
// ------------------------------------------------------------------
export type Criterion = {
  disease: DiseaseId;
  drugs: DrugId[] | "all";
  text: string;
  basis: Basis;
};

export const START_CRITERIA: Criterion[] = [
  {
    disease: "ad",
    drugs: ["dupixent", "ebglyss"],
    text: "IGA 3以上、EASI 16以上（または顔面に広い強い炎症＝頭頸部EASI 2.4以上、7歳以下は4.8以上）、体表面積 10%以上をすべて満たす。抗炎症外用薬を直近6か月以上使っても効果不十分であること。16週までに効果がなければ中止",
    basis: { text: "投与対象患者・投与の継続", source: GL("デュピルマブ／レブリキズマブ"), url: URL.dupiGL, confirmed: true },
  },
  {
    disease: "ad",
    drugs: ["mitchga60"],
    text: "ステロイド外用（ストロング以上）等を4週以上＋抗ヒスタミン薬等の内服を2週以上でも、投与2日前〜開始日の3日間すべてで「そう痒VAS 50以上 または NRS 5以上」かつ「かゆみスコア 3以上」、さらに EASI 10以上。16週までに効果がなければ中止",
    basis: { text: "13歳以上の投与対象患者", source: GL("ネモリズマブ 令和6年5月改訂"), url: URL.nemoGL, confirmed: true },
  },
  {
    disease: "ad",
    drugs: ["mitchga30"],
    text: "ステロイド外用等を4週以上＋内服を2週以上でも、投与2日前〜開始日の3日間すべてで「かゆみスコア 3以上」、さらに EASI 10以上",
    basis: { text: "6歳以上13歳未満の投与対象患者", source: GL("ネモリズマブ 令和6年5月改訂"), url: URL.nemoGL, confirmed: true },
  },
  {
    disease: "pn",
    drugs: "all",
    text: "（参考：臨床試験の組入れ基準）かゆみ NRS 7以上、かゆみスコア 3以上、全身の結節 20個以上。保険上の基準は院長確認",
    basis: { text: "最適使用推進ガイドラインの対象外。試験基準であり投与基準ではない", source: PI("ミチーガ皮下注用30mgバイアル"), url: URL.nemo30PI, confirmed: false },
  },
  {
    disease: "pso",
    drugs: "all",
    text: "既存治療で効果不十分であること。PASI・体表面積の基準は院長確認",
    basis: { text: "確認中", source: GL("リサンキズマブ（乾癬）"), confirmed: false },
  },
];

/** レセプト摘要欄（公的資料で確かめた範囲） */
export const RECEIPT_NOTES: { drugs: DrugId[]; disease: DiseaseId; items: string[]; basis: Basis }[] = [
  {
    drugs: ["mitchga60", "mitchga30"],
    disease: "ad",
    items: [
      "医師要件のどれに該当するか",
      "ステロイド外用（ストロング以上）またはタクロリムス外用の治療期間",
      "抗ヒスタミン薬・抗アレルギー薬の内服期間",
      "13歳以上：そう痒VASまたはNRS、かゆみスコア（3日間すべて）、EASI",
      "6歳以上13歳未満：かゆみスコア（3日間すべて）、EASI",
    ],
    basis: { text: "保医発0521第2号（令和6年5月21日）", source: "厚生労働省 保険適用上の留意事項", url: URL.nemoRece, confirmed: true },
  },
  {
    drugs: ["ebglyss"],
    disease: "ad",
    items: ["治療の責任者（医師）の要件のどれに該当するか"],
    basis: { text: "令和6年4月16日 留意事項通知", source: "厚生労働省 保険適用上の留意事項", url: URL.lebriRece, confirmed: true },
  },
];

// ------------------------------------------------------------------
// 採点項目
// ------------------------------------------------------------------
export type Guide = {
  /** 何を見るか */
  look: string;
  /** 点数の目安 */
  scale: string[];
  /** 採点例 */
  example: string;
  /** 写真だけでは判断できないとき（触診・問診で確かめる） */
  touch?: string;
};

/** 参考写真（模式図）の種類 */
export type PhotoTopic =
  | "erythema"
  | "papule"
  | "excoriation"
  | "lichen"
  | "induration"
  | "scale"
  | "area"
  | "nodule"
  | "iga"
  | "nrs"
  | "bsa";

export const AREA_SCALE = [
  "0：病変なし",
  "1：1〜9%",
  "2：10〜29%",
  "3：30〜49%",
  "4：50〜69%",
  "5：70〜89%",
  "6：90〜100%",
];

export const GUIDES: Record<string, Guide & { photo?: PhotoTopic }> = {
  // --- EASI（アトピー性皮膚炎）---
  "easi.area": {
    look: "この部位全体のうち、湿疹がある面積の割合。患者さんの手のひら（指を含む）1枚＝全身の約1%",
    scale: AREA_SCALE,
    example: "両腕の前側と肘の内側に湿疹。腕全体の約1/4 → 20%なので「2」",
    photo: "area",
  },
  "easi.erythema": {
    look: "赤み（紅斑）。その部位でいちばん目立つ平均的なところ",
    scale: ["0：なし", "1：うすいピンク（軽度）", "2：はっきり赤い（中等度）", "3：濃い赤・暗い赤（高度）"],
    example: "肘の内側がはっきり赤いが、濃い暗赤色ではない →「2」",
    photo: "erythema",
  },
  "easi.papule": {
    look: "むくみ・盛り上がり（浮腫／丘疹）。ぶつぶつや腫れ",
    scale: ["0：なし", "1：わずかに触れる（軽度）", "2：はっきり盛り上がる（中等度）", "3：強く腫れる・ぶつぶつが密集（高度）"],
    example: "細かいぶつぶつが散在し、触るとはっきり分かる →「2」",
    touch: "盛り上がりは写真だと分かりにくい。指でなでて確かめる",
    photo: "papule",
  },
  "easi.excoriation": {
    look: "掻き傷（掻破痕）。線状の傷・かさぶた",
    scale: ["0：なし", "1：数本（軽度）", "2：多数（中等度）", "3：広範囲・出血やかさぶたが多い（高度）"],
    example: "線状の傷が数本、かさぶたは少し →「1」",
    touch: "かゆみの強さは写真では分からない。夜に掻くかを問診で聞く",
    photo: "excoriation",
  },
  "easi.lichen": {
    look: "皮膚が厚く硬くなり、しわ（皮溝）が深くなっている状態（苔癬化）",
    scale: ["0：なし", "1：わずかに厚い（軽度）", "2：はっきり厚く、しわが目立つ（中等度）", "3：ごわごわに厚い（高度）"],
    example: "首の後ろの皮膚が厚く、しわが格子状にはっきり →「2」",
    touch: "厚み・硬さは触診で確かめる（つまんで反対側と比べる）",
    photo: "lichen",
  },
  // --- IGA（アトピー性皮膚炎）---
  "ad.iga": {
    look: "全身を見たときの全体の印象（いちばん重い部位ではなく全体）",
    scale: [
      "0：消失（皮疹なし）",
      "1：ほぼ消失（かすかな赤み・わずかな盛り上がり）",
      "2：軽症（うすい赤み・軽い盛り上がり）",
      "3：中等症（はっきりした赤み・盛り上がり）",
      "4：重症（強い赤み・盛り上がり、じくじく・かさぶたを伴うことも）",
    ],
    example: "全身にはっきりした赤みと盛り上がりがあるが、じくじくはない →「3」",
    photo: "iga",
  },
  "ad.bsa": {
    look: "全身の皮膚のうち、湿疹がある面積（%）。手のひら1枚（指を含む）＝約1%",
    scale: ["数字で入力（0〜100%）", "手のひら10枚分 ＝ 約10%", "片腕全体 ＝ 約9%、片脚全体 ＝ 約18%（9の法則）"],
    example: "両腕の内側に手のひら6枚分、首に2枚分、背中に4枚分 → 12%",
    photo: "bsa",
  },
  "nrs.itch": {
    look: "かゆみの強さを患者さん本人に聞く（看護師が決めない）",
    scale: ["0：かゆみなし", "1〜3：軽い", "4〜6：中くらい", "7〜10：強い（10＝考えられる最悪のかゆみ）"],
    example: "「この24時間でいちばん強かったかゆみは0〜10でいくつ？」→「8」と答えた →「8」",
    touch: "写真では判断できない。必ず問診で本人に数字を言ってもらう（評価期間は院長確認）",
    photo: "nrs",
  },
  "itch.score": {
    look: "かゆみの程度を、生活への影響で5段階にする（本人・家族に聞く）",
    scale: [
      "0：かゆみなし",
      "1：ときどきむずむずするが、掻くほどではない",
      "2：ときどき手がいき、軽く掻く程度",
      "3：かなりかゆく、人前でも掻く。かゆみでイライラする",
      "4：いてもたってもいられず、掻いてもおさまらない",
    ],
    example: "「仕事中もずっと掻いてしまう、イライラする」→「3」",
    touch: "写真では判断できない。問診で聞く。ミチーガは投与2日前〜開始日の3日間すべての値が必要（文言の細部は院長確認）",
    photo: "nrs",
  },
  "nrs.vas": {
    look: "かゆみを0〜100mmの線上に本人が印をつける（VAS）",
    scale: ["0：かゆみなし", "100：考えられる最悪のかゆみ", "ミチーガ（13歳以上）は 50以上 が目安の一つ"],
    example: "線の 62mm の位置に印 →「62」",
    touch: "写真では判断できない。本人に記入してもらう。NRSで評価した場合は空欄のままでよい",
    photo: "nrs",
  },
  // --- 結節性痒疹 ---
  "pn.count": {
    look: "硬く盛り上がったぶつぶつ（結節）の数。全身を数える",
    scale: ["数字で入力", "IGA PN-S：0＝0個、1＝1〜5個、2＝6〜19個、3＝20〜100個、4＝100個超"],
    example: "両すねに12個、腕に9個 → 21個 → IGA PN-S「3」",
    touch: "平らな色素沈着（治った跡）は数えない。触って硬く盛り上がっているものだけ数える",
    photo: "nodule",
  },
  // --- PASI（乾癬）---
  "pasi.area": {
    look: "この部位全体のうち、乾癬の皮疹がある面積の割合",
    scale: AREA_SCALE,
    example: "背中と腰に大きな皮疹、体幹全体の約1/3 → 33%なので「3」",
    photo: "area",
  },
  "pasi.erythema": {
    look: "赤み（紅斑）の濃さ",
    scale: ["0：なし", "1：軽度（うすいピンク）", "2：中等度（赤い）", "3：高度（濃い赤）", "4：極めて高度（暗い赤・紫がかる）"],
    example: "肘の皮疹がはっきり赤いが暗赤色ではない →「2」",
    photo: "erythema",
  },
  "pasi.induration": {
    look: "皮疹の厚み・盛り上がり（浸潤）",
    scale: ["0：なし", "1：わずかに盛り上がる", "2：はっきり盛り上がる", "3：厚く盛り上がる", "4：非常に厚い"],
    example: "指でなでると段差がはっきり分かり、厚みがある →「3」",
    touch: "厚みは写真では判断しにくい。指でなでて、周りの皮膚との段差を確かめる",
    photo: "induration",
  },
  "pasi.scale": {
    look: "銀白色のかさぶた状の皮（鱗屑）",
    scale: ["0：なし", "1：うすく少し", "2：はっきりある", "3：厚い鱗屑が全体に", "4：非常に厚く積み重なる"],
    example: "白い粉のような鱗屑が皮疹全体を覆うが厚くはない →「2」",
    touch: "外用薬や入浴で鱗屑が取れていることがある。直前の処置を問診で確認",
    photo: "scale",
  },
  "pso.bsa": {
    look: "全身の皮膚のうち、乾癬の皮疹がある面積（%）。手のひら1枚（指を含む）＝約1%",
    scale: ["数字で入力（0〜100%）", "手のひら10枚分 ＝ 約10%"],
    example: "背中に手のひら8枚分、両肘と両膝に各1枚分 → 12%",
    photo: "bsa",
  },
  "pso.pga": {
    look: "全身の皮疹を見たときの全体の重さ（赤み・厚み・鱗屑の平均）",
    scale: ["0：消失", "1：ほぼ消失", "2：軽症", "3：中等症", "4：重症"],
    example: "赤みも厚みもはっきり、鱗屑も多い皮疹が広くある →「3」",
    photo: "iga",
  },
  "pso.joint": {
    look: "関節の痛み・腫れ・朝のこわばりがあるか（関節症性乾癬の手がかり）",
    scale: ["あり／なし を問診で確認"],
    example: "「朝、指がこわばって30分以上動かしにくい」→「あり」として医師に伝える",
    touch: "写真では判断できない。問診と、指・膝などの腫れを見て確認",
  },
};

// 部位（EASI・PASI 共通）
export type RegionId = "head" | "upper" | "trunk" | "lower";
export const REGIONS: { id: RegionId; label: string; detail: string }[] = [
  { id: "head", label: "頭頸部", detail: "頭・顔・首" },
  { id: "upper", label: "上肢", detail: "肩から指先まで（両腕）" },
  { id: "trunk", label: "体幹", detail: "胸・お腹・背中・腰（わきの下・陰部を含む）" },
  { id: "lower", label: "下肢", detail: "おしりから足先まで（両脚）" },
];

/** EASI の部位係数（8歳以上／7歳以下） */
export function easiMultiplier(region: RegionId, age: number | null): number {
  const child = age !== null && age < 8;
  switch (region) {
    case "head":
      return child ? 0.2 : 0.1;
    case "upper":
      return 0.2;
    case "trunk":
      return 0.3;
    case "lower":
      return child ? 0.3 : 0.4;
  }
}

/** PASI の部位係数 */
export const PASI_MULTIPLIER: Record<RegionId, number> = { head: 0.1, upper: 0.2, trunk: 0.3, lower: 0.4 };

export const EASI_SIGNS = [
  { key: "erythema", label: "紅斑（赤み）" },
  { key: "papule", label: "浮腫／丘疹（盛り上がり）" },
  { key: "excoriation", label: "掻破痕（掻き傷）" },
  { key: "lichen", label: "苔癬化（皮膚の厚み）" },
] as const;

export const PASI_SIGNS = [
  { key: "erythema", label: "紅斑（赤み）" },
  { key: "induration", label: "浸潤（厚み）" },
  { key: "scale", label: "鱗屑（白いかさぶた）" },
] as const;

export function igaPnS(count: number): number {
  if (count <= 0) return 0;
  if (count <= 5) return 1;
  if (count <= 19) return 2;
  if (count <= 100) return 3;
  return 4;
}

export const SCORING_SOURCES: Basis[] = [
  { text: "EASI：Hanifin JM, et al. Exp Dermatol 2001（部位係数・面積スコア0〜6・症状0〜3）", source: "原著論文／HOME initiative", confirmed: true },
  { text: "IGA（vIGA-AD）0〜4", source: "Validated IGA for Atopic Dermatitis（Eli Lilly/Sanofi/Regeneron 共同作成）", confirmed: true },
  { text: "PASI：Fredriksson T, Pettersson U. Dermatologica 1978（症状0〜4・面積0〜6）", source: "原著論文", confirmed: true },
  { text: "IGA PN-S：Zeidler C, et al. Acta Derm Venereol 2021（結節数で0〜4）", source: "原著論文", confirmed: true },
  { text: "そう痒NRS：0〜10の11段階。評価期間（24時間・1週間など）は院長確認", source: "日本皮膚科学会 アトピー性皮膚炎診療ガイドライン", confirmed: false },
];

// ------------------------------------------------------------------
// 薬剤切替
// ------------------------------------------------------------------
export const PREV_DRUG_OPTIONS = [
  "デュピクセント",
  "ミチーガ 60mg",
  "ミチーガ 30mg",
  "イブグリース",
  "スキリージ",
  "アドトラーザ",
  "JAK阻害薬（内服）",
  "ほかの生物学的製剤",
  "その他",
];

export const SWITCH_REASONS = [
  "効果不十分",
  "効果が弱まった",
  "副作用",
  "通院・注射間隔の希望",
  "自己注射の希望／院内注射の希望",
  "費用",
  "その他",
];
