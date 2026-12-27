// 第105便: 紙飛行機 — スタッフどうしで短い「ありがとう」を送り合う。
// 見られるのは、送った人と受け取った人だけ（管理者も中身は見ない）。比べない・数を競わない（ランキングは作らない）。
// 保存先：受け取った人ごとの受信箱 content_store `paper_planes_inbox_<userId>`（サーバーだけが読み書き）。
export const PLANE_TEXT_MAX = 140;
export const PLANE_DAILY_LIMIT = 10;
export const PLANE_KEEP = 100;
export const inboxKey = (userId: string) => `paper_planes_inbox_${userId}`;
export const sentKey = (userId: string) => `paper_planes_sent_${userId}`;
export type Plane = { id: string; fromId: string; fromName: string; text: string; at: string; read: boolean };
export const PLANE_TEMPLATES = ["ありがとう！助かりました", "いつもフォローありがとう", "今日もおつかれさま！", "笑顔に元気をもらいました", "教えてくれてありがとう"];
/** 第106便: みんなの感謝の数（中身は持たない・数だけ）。たまると「感謝の花」が咲く */
export const PLANES_TOTAL_KEY = "paper_planes_total";
export const PLANES_PER_FLOWER = 3;
