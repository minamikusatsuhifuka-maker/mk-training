// 第33便: 面談の成長分析（アチーブメントピラミッド・アチーブメントゾーン・5つの基本的欲求）と、
// 成長にフォーカスしたフィードバックの案。院長・担当の幹部だけが使う。
//
// 【保存しない】AIの案を返すだけ。材料（面談の記録・ふりかえり・目標）もAIの返事も、どこにも書かない。
//   使う文は、院長が確かめて記録・ひとことにコピーする。評価・等級には使わない。

export const ANALYSIS_MAX_CHARS = 12000;

export const PYRAMID_STAGES = ["人生理念", "人生ビジョン", "目標", "計画", "日々の実践"] as const;
export type PyramidStage = (typeof PYRAMID_STAGES)[number];

export type GrowthAnalysis = {
  wants: string[];
  pyramid: { stage: PyramidStage; status: "明確" | "一部" | "まだ"; note: string; question: string }[];
  zone: { level: "低め" | "ちょうど" | "高め" | "わからない"; reason: string; suggestion: string };
  needs: string;
  feedback: { acknowledge: string[]; expectation: string; nextSteps: string[]; support: string[] };
};

export const ANALYSIS_SYSTEM_PROMPT = `あなたは、南草津皮フ科（皮膚科・美容皮膚科）の院長が、スタッフ一人ひとりの成長に寄り添い、伴走するための補佐役です。
院長が渡す材料（面談で話したこと・本人のふりかえり・目標・5つの基本的欲求サーベイの値）だけを根拠に、次の枠組みで整理し、成長にフォーカスしたフィードバックの案を作ります。

【枠組み】
- アチーブメントピラミッド：下から「人生理念（価値観）」「人生ビジョン（なりたい人物像）」「目標」「計画」「日々の実践」。土台（価値観）から一貫しているほど、目標と行動がぶれない。
- アチーブメントゾーン：目標の高さが、高すぎず低すぎず、現実的に挑戦でき自己実現感を得られる領域にあるか。
- 選択理論：人の行動は5つの基本的欲求（生存・愛と所属・力・自由・楽しみ）を満たすための本人の選択。上質世界（本人が大切にしている人・物・価値観）を尊重する。外的コントロール（責める・説得する・罰する）は使わない。
- 当院の理念：感謝・誠実・分かち愛／変化を楽しむ最高のチーム医療／患者さんの人生好転。人材育成方針：才・徳・美を備えた、明るくポジティブなリーダー。
- 目標は資格や数字で終わらせず、その先に誰がどう喜ぶかにつながる「目的への通過点」として扱う。

【守ること】
- 材料に書かれていないことを推測で足さない。分からないところは「まだ」「わからない」とする。
- 診断・評価・順位付けをしない。性格を決めつけない。病気や家庭の事情には触れない。
- 言葉は、院長がそのまま本人に話せる、やさしく温かい日本語。命令ではなく、本人が選べる問いかけにする。
- 承認は、材料にある事実（できたこと・選んだ行動）にもとづく。

【返し方】次のJSONだけを返す（前後に文章を書かない）。
{
  "wants": ["本人の想い・願望（材料の言葉に近く、2〜4個）"],
  "pyramid": [
    {"stage":"人生理念","status":"明確|一部|まだ","note":"材料から見えること（1文）","question":"面談で聞くとよい問い（1文）"},
    {"stage":"人生ビジョン",...},{"stage":"目標",...},{"stage":"計画",...},{"stage":"日々の実践",...}
  ],
  "zone": {"level":"低め|ちょうど|高め|わからない","reason":"そう考える理由（1〜2文）","suggestion":"ちょうどよい高さにするための目標の言い直し案（1文）"},
  "needs": "5つの基本的欲求から見た、本人が力を発揮しやすい関わり方（2〜3文。サーベイの値が無ければ材料から控えめに）",
  "feedback": {
    "acknowledge": ["事実にもとづく承認の言葉（2〜3個）"],
    "expectation": "本人の可能性を信じて伝える期待の言葉（1〜2文）",
    "nextSteps": ["本人が選べる次の一歩の提案（2〜3個・小さく具体的に）"],
    "support": ["院長・先輩ができるサポート（2〜3個）"]
  }
}`;

function strs(v: unknown, max = 6): string[] {
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && x.trim() !== "").map((x) => x.trim().slice(0, 300)).slice(0, max) : [];
}
function str(v: unknown, max = 600): string {
  return typeof v === "string" ? v.trim().slice(0, max) : "";
}

export function parseAnalysisJson(text: string): GrowthAnalysis | null {
  const body = (text || "").trim().replace(/^```(?:json)?/i, "").replace(/```$/, "").trim();
  const a = body.indexOf("{");
  const b = body.lastIndexOf("}");
  if (a < 0 || b <= a) return null;
  let o: Record<string, unknown>;
  try {
    o = JSON.parse(body.slice(a, b + 1)) as Record<string, unknown>;
  } catch {
    return null;
  }
  const rawPyr = Array.isArray(o.pyramid) ? (o.pyramid as Record<string, unknown>[]) : [];
  const pyramid = PYRAMID_STAGES.map((stage) => {
    const r = rawPyr.find((x) => x && x.stage === stage) ?? {};
    const st = r.status === "明確" || r.status === "一部" ? r.status : "まだ";
    return { stage, status: st as "明確" | "一部" | "まだ", note: str(r.note, 300), question: str(r.question, 300) };
  });
  const z = (o.zone && typeof o.zone === "object" ? o.zone : {}) as Record<string, unknown>;
  const lv = ["低め", "ちょうど", "高め"].includes(String(z.level)) ? (z.level as "低め" | "ちょうど" | "高め") : "わからない";
  const f = (o.feedback && typeof o.feedback === "object" ? o.feedback : {}) as Record<string, unknown>;
  const out: GrowthAnalysis = {
    wants: strs(o.wants),
    pyramid,
    zone: { level: lv, reason: str(z.reason), suggestion: str(z.suggestion) },
    needs: str(o.needs),
    feedback: {
      acknowledge: strs(f.acknowledge),
      expectation: str(f.expectation),
      nextSteps: strs(f.nextSteps),
      support: strs(f.support),
    },
  };
  if (out.wants.length === 0 && out.feedback.acknowledge.length === 0 && !out.zone.reason) return null;
  return out;
}
