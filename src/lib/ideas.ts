// 第133便: 💡 改善提案 — スタッフ一人ひとりが、どの画面からでも気づき・アイデアを提案できる（型と純関数）
//
// - 見られる人：出した本人／院長・河村（管理者・11月の決定どおり同等）／「みんなに共有」になった提案はログインしたスタッフ全員
// - 第140便: 原則、提案者の名前と内容をスタッフ全員が見られる。個人的な相談・機密は「院長・河村だけ」を選べる
// - 第136便: 出す人が「みんなに見せてよい」か「院長・河村だけ」を選ぶ。「院長・河村だけ」の提案は、だれも共有できない（本人がいつでも切り替えられる）
// - 院長・河村が：対応状況（受付・検討中・実施予定・実施済み・見送り）・担当・優先度・期限・返事・共有 を決める
// - 本人には、対応状況や返事が変わるとホームの通知で知らせる。実施したら感謝も伝わる
// - 医療安全の緊急の報告は 🚨 ヒヤリハットへ（ここでは受けない）
// 保存先: content_store "improvement_ideas"（サーバーだけが読み書き）
export const IDEAS_KEY = "improvement_ideas";

export type IdeaStatus = "new" | "reviewing" | "planned" | "done" | "declined";
export const IDEA_STATUSES: { value: IdeaStatus; label: string; cls: string }[] = [
  { value: "new", label: "受付", cls: "bg-[#EEF2F5] text-[#3A4C5B]" },
  { value: "reviewing", label: "検討中", cls: "bg-[#F6EEDB] text-[#7A5B1E]" },
  { value: "planned", label: "実施予定", cls: "bg-[#EAE6F2] text-[#4B445C]" },
  { value: "done", label: "実施済み", cls: "bg-[#E4ECE2] text-[#3F5442]" },
  { value: "declined", label: "見送り", cls: "bg-[#F1EEE8] text-[#5F6B64]" },
];
export type IdeaPriority = "" | "high" | "mid" | "low";
export const IDEA_PRIORITIES: { value: IdeaPriority; label: string }[] = [
  { value: "", label: "未設定" },
  { value: "high", label: "高" },
  { value: "mid", label: "中" },
  { value: "low", label: "低" },
];

// 第140便: ジャンル（提案の言葉から自動で付ける。院長・河村があとから変えられる）
export const IDEA_CATEGORIES = [
  { value: "work", label: "🗂 業務の流れ", words: ["手順", "流れ", "業務", "効率", "時間", "待ち", "予約", "受付", "会計", "電話", "カルテ", "書類", "二度手間", "マニュアル"] },
  { value: "patient", label: "😊 患者さんへのサービス", words: ["患者", "接遇", "案内", "説明", "待合", "声かけ", "満足", "口コミ", "クレーム", "サービス"] },
  { value: "safety", label: "🛡 安全・衛生", words: ["安全", "危険", "事故", "ミス", "間違", "感染", "消毒", "衛生", "転倒", "ヒヤリ", "確認漏れ"] },
  { value: "equipment", label: "🧰 設備・備品", words: ["設備", "備品", "機器", "器具", "在庫", "物品", "壊れ", "修理", "エアコン", "照明", "椅子", "棚"] },
  { value: "workplace", label: "🌱 働き方・職場の雰囲気", words: ["休憩", "シフト", "休み", "残業", "働き", "雰囲気", "人間関係", "コミュニケーション", "感謝", "チーム"] },
  { value: "learning", label: "📚 学び・研修", words: ["研修", "勉強", "学び", "教育", "新人", "OJT", "資格", "セミナー", "知識"] },
  { value: "system", label: "💻 ポータル・システム", words: ["ポータル", "画面", "アプリ", "システム", "パソコン", "スマホ", "ボタン", "表示", "ログイン", "通知"] },
  { value: "pr", label: "📣 広報・発信", words: ["ホームページ", "SNS", "インスタ", "広告", "チラシ", "発信", "集患", "LINE"] },
  { value: "other", label: "🍀 そのほか", words: [] as string[] },
] as const;
export type IdeaCategory = (typeof IDEA_CATEGORIES)[number]["value"];
export const categoryLabel = (c: string) => IDEA_CATEGORIES.find((x) => x.value === c)?.label ?? "🍀 そのほか";

/** 言葉から一番近いジャンル（AIは使わない・外部に送らない） */
export function suggestCategory(text: string): IdeaCategory {
  let best: IdeaCategory = "other";
  let score = 0;
  for (const c of IDEA_CATEGORIES) {
    const n = c.words.filter((w) => text.includes(w)).length;
    if (n > score) {
      score = n;
      best = c.value;
    }
  }
  return best;
}
/** 優先度の目安（安全・苦情・急ぎは高、「できれば・いつか」は低、それ以外は中） */
export function suggestPriority(text: string): Exclude<IdeaPriority, ""> {
  if (/危険|安全|事故|ミス|間違|感染|クレーム|苦情|急ぎ|至急|すぐに|困って/.test(text)) return "high";
  if (/できれば|いつか|余裕|あったら|たら嬉しい|ゆくゆく/.test(text)) return "low";
  return "mid";
}

// 第148便: 声の種類（改善したい／やってみたい／ほしい／相談）。相談は院長・河村だけ
export const IDEA_KINDS = [
  { value: "improve", label: "🔧 改善したい" },
  { value: "try", label: "🌱 やってみたい" },
  { value: "want", label: "🎁 こんなものがほしい" },
  { value: "consult", label: "💬 相談したい" },
] as const;
export type IdeaKind = (typeof IDEA_KINDS)[number]["value"];
export const kindLabel = (k: string) => IDEA_KINDS.find((x) => x.value === k)?.label ?? "🔧 改善したい";

/** 第148便: 月1回の全体ミーティング。議題のしめきりは毎月20日（21日以降に出た声は翌月の議題） */
export const MEETING_DEADLINE_DAY = 20;
export function meetingMonthOf(iso: string): string {
  const d = new Date(new Date(iso).toLocaleString("en-US", { timeZone: "Asia/Tokyo" }));
  const y = d.getFullYear();
  const m = d.getMonth() + (d.getDate() > MEETING_DEADLINE_DAY ? 1 : 0);
  const dt = new Date(y, m, 1);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}`;
}
/** 議題のおすすめ度（AIは使わない）：優先度・いいね・種類・新しさ。院長・河村が最後に決める */
export function agendaScore(i: { priority: string; likes: number; kind: string; status: string; aiAgenda?: boolean }): number {
  if (i.status === "done" || i.status === "declined") return -1;
  return (i.priority === "high" ? 30 : i.priority === "mid" ? 15 : 5) + i.likes * 6 + (i.kind === "try" || i.kind === "want" ? 6 : 0) + (i.status === "new" ? 4 : 0) + (i.aiAgenda ? 20 : 0);
}

export type Idea = {
  id: string;
  title: string;
  body: string;
  /** 提案した画面（パス）と、その画面の名前 */
  screen: string;
  screenLabel: string;
  authorId: string;
  authorName: string;
  status: IdeaStatus;
  assignee: string;
  priority: IdeaPriority;
  /** 第140便: ジャンル・自動で付けたままか（院長・河村が変えたら false） */
  category: IdeaCategory;
  autoTagged: boolean;
  /** 第148便: 声の種類・全体ミーティングの議題（YYYY-MM。空＝議題にしていない）・話し合いの結果 */
  kind: IdeaKind;
  meeting: string;
  meetingResult: string;
  /** 第151便: AIの目安（議題にするとよいか・理由）。院長・河村が最後に決める */
  aiAgenda: boolean;
  aiReason: string;
  due: string;
  reply: string;
  replyBy: string;
  shared: boolean;
  /** 第136便: 出した人が選ぶ公開範囲。all＝みんなに見せてよい／admins＝院長・河村だけ */
  visibility: "all" | "admins";
  likes: string[];
  createdAt: string;
  updatedAt: string;
};

const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const ymd = (v: unknown) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : "");

export function normalizeIdeas(v: unknown): Idea[] {
  const items = (v as { items?: unknown } | null)?.items;
  return (Array.isArray(items) ? items : [])
    .map((x) => (x && typeof x === "object" ? (x as Record<string, unknown>) : {}))
    .map((o) => ({
      id: str(o.id, 40),
      title: str(o.title, 100),
      body: str(o.body, 2000),
      screen: str(o.screen, 200).replace(/[^\x21-\x7e]/g, ""),
      screenLabel: str(o.screenLabel, 80),
      authorId: str(o.authorId, 60),
      authorName: str(o.authorName, 60),
      status: (IDEA_STATUSES.some((s) => s.value === o.status) ? o.status : "new") as IdeaStatus,
      assignee: str(o.assignee, 60),
      priority: (IDEA_PRIORITIES.some((p) => p.value === o.priority) ? o.priority : "") as IdeaPriority,
      category: (IDEA_CATEGORIES.some((c) => c.value === o.category) ? o.category : suggestCategory(`${str(o.title, 100)} ${str(o.body, 2000)}`)) as IdeaCategory,
      autoTagged: o.autoTagged !== false,
      kind: (IDEA_KINDS.some((k) => k.value === o.kind) ? o.kind : "improve") as IdeaKind,
      meeting: typeof o.meeting === "string" && /^\d{4}-\d{2}$/.test(o.meeting) ? o.meeting : "",
      meetingResult: str(o.meetingResult, 2000),
      aiAgenda: o.aiAgenda === true,
      aiReason: str(o.aiReason, 80),
      due: ymd(o.due),
      reply: str(o.reply, 2000),
      replyBy: str(o.replyBy, 60),
      visibility: (o.visibility === "admins" ? "admins" : "all") as "all" | "admins",
      // 第140便: 原則みんなに公開（名前と内容）。「院長・河村だけ」を選んだものだけ非公開
      shared: o.visibility !== "admins",
      likes: Array.isArray(o.likes) ? Array.from(new Set(o.likes.filter((x): x is string => typeof x === "string"))).slice(0, 500) : [],
      createdAt: str(o.createdAt, 40),
      updatedAt: str(o.updatedAt, 40),
    }))
    .filter((x) => x.id && (x.title || x.body))
    .slice(-2000);
}
export const statusLabel = (s: IdeaStatus) => IDEA_STATUSES.find((x) => x.value === s)?.label ?? "受付";
