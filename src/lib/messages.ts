// 第40便: 📨 連絡（全体・職種・グループ・1対1・進捗の共有）— 画面とサーバーで使う型と決まり
export type ThreadKind = "all" | "role" | "group" | "dm";

export type Progress = { what: string; percent: number; next: string };

export type PortalMessage = {
  id: string;
  threadKey: string;
  authorId: string;
  authorName: string;
  kind: "text" | "progress";
  body: string;
  progress: Progress | null;
  createdAt: string;
  editedAt: string | null;
  deleted: boolean;
  /** 全体・職種・グループ：読んだ人の数と、読める人の数（自分の分は除く） */
  readCount?: number;
  memberCount?: number;
  /** 書いた人と院長にだけ：読んだ人の名前 */
  readers?: string[];
};

export type ThreadSummary = {
  key: string;
  kind: ThreadKind;
  title: string;
  unread: number;
  lastAt: string | null;
  lastText: string;
  /** 1対1：院長も読めることを出す */
  directorCanRead?: boolean;
};

export const ALL_KEY = "all";
export const roleKey = (role: string) => `role:${role}`;
export const groupKey = (id: string) => `group:${id}`;
export function dmKey(a: string, b: string): string {
  return a < b ? `dm:${a}:${b}` : `dm:${b}:${a}`;
}

export function kindOfKey(key: string): ThreadKind | null {
  if (key === ALL_KEY) return "all";
  if (/^role:.{1,60}$/.test(key)) return "role";
  if (/^group:[\w-]{1,40}$/.test(key)) return "group";
  if (/^dm:[0-9a-f-]{36}:[0-9a-f-]{36}$/.test(key)) return "dm";
  return null;
}

export function dmMembers(key: string): [string, string] | null {
  const m = key.match(/^dm:([0-9a-f-]{36}):([0-9a-f-]{36})$/);
  return m ? [m[1], m[2]] : null;
}

/** グループ（院長がつくる・content_store message_groups・サーバー専用） */
export type MessageGroup = { id: string; name: string; members: string[] };
export const MESSAGE_GROUPS_KEY = "message_groups";

export const MESSAGE_MAX = 4000;
