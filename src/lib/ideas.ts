// 第133便: 💡 改善提案 — スタッフ一人ひとりが、どの画面からでも気づき・アイデアを提案できる（型と純関数）
//
// - 見られる人：出した本人／院長・河村（管理者・11月の決定どおり同等）／「みんなに共有」になった提案はログインしたスタッフ全員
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
      due: ymd(o.due),
      reply: str(o.reply, 2000),
      replyBy: str(o.replyBy, 60),
      visibility: (o.visibility === "admins" ? "admins" : "all") as "all" | "admins",
      shared: o.shared === true && o.visibility !== "admins",
      likes: Array.isArray(o.likes) ? Array.from(new Set(o.likes.filter((x): x is string => typeof x === "string"))).slice(0, 500) : [],
      createdAt: str(o.createdAt, 40),
      updatedAt: str(o.updatedAt, 40),
    }))
    .filter((x) => x.id && (x.title || x.body))
    .slice(-2000);
}
export const statusLabel = (s: IdeaStatus) => IDEA_STATUSES.find((x) => x.value === s)?.label ?? "受付";
