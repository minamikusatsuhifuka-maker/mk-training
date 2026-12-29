// 第130便: 💬 院長への相談・確認（院長・河村＝管理者だけ）— 型と純関数
// 河村さん（やほかの管理者）が「相談」「確認」「承認のお願い」を出し、院長が返事をする。返事をしたら「済み」にできる
export const DIRECTOR_INBOX_KEY = "director_inbox";
export type InboxKind = "consult" | "confirm" | "approve";
export const INBOX_KINDS: { value: InboxKind; label: string; icon: string }[] = [
  { value: "consult", label: "相談", icon: "💬" },
  { value: "confirm", label: "確認", icon: "👀" },
  { value: "approve", label: "承認のお願い", icon: "⏳" },
];
export type InboxStatus = "open" | "answered" | "done";
export const INBOX_STATUS_LABEL: Record<InboxStatus, string> = { open: "返事待ち", answered: "返事あり", done: "済み" };
export type InboxItem = {
  id: string;
  kind: InboxKind;
  title: string;
  detail: string;
  due: string;
  byId: string;
  byName: string;
  status: InboxStatus;
  reply: string;
  replyBy: string;
  createdAt: string;
  updatedAt: string;
};
const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
export function normalizeInbox(v: unknown): InboxItem[] {
  const items = (v as { items?: unknown } | null)?.items;
  return (Array.isArray(items) ? items : [])
    .map((x) => (x && typeof x === "object" ? (x as Record<string, unknown>) : {}))
    .map((o) => ({
      id: str(o.id, 40),
      kind: (INBOX_KINDS.some((k) => k.value === o.kind) ? o.kind : "consult") as InboxKind,
      title: str(o.title, 120),
      detail: str(o.detail, 2000),
      due: typeof o.due === "string" && /^\d{4}-\d{2}-\d{2}$/.test(o.due) ? o.due : "",
      byId: str(o.byId, 60),
      byName: str(o.byName, 60),
      status: (o.status === "answered" || o.status === "done" ? o.status : "open") as InboxStatus,
      reply: str(o.reply, 2000),
      replyBy: str(o.replyBy, 60),
      createdAt: str(o.createdAt, 40),
      updatedAt: str(o.updatedAt, 40),
    }))
    .filter((x) => x.id && x.title)
    .slice(-500);
}
