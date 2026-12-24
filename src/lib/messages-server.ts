// 第40便: 📨 連絡 — だれがどの会話を読める・書けるか（サーバー専用）
// 表 portal_messages / portal_message_reads は RLS でだれにも開けていない。ここ（特権キー）だけが読み書きする。
import type { User } from "@supabase/supabase-js";
import { isAdminUser } from "./admin-role";
import { serverGetContentRow } from "./content-store-server";
import { STAFF_PROFILES_INDEX_KEY } from "./staff-profiles";
import { hideContextFor } from "./test-seed-hide-server";
import { ALL_KEY, MESSAGE_GROUPS_KEY, dmMembers, kindOfKey, type MessageGroup } from "./messages";

export type Member = { userId: string; name: string; role: string };

/** 名簿（プロフィールの一覧）。検証用アカウントは、院長と検証用アカウント以外には出さない */
export async function loadMembers(viewer: User): Promise<Member[]> {
  const row = await serverGetContentRow(STAFF_PROFILES_INDEX_KEY).catch(() => null);
  const items = (row?.data as { items?: unknown } | null)?.items;
  const hide = await hideContextFor(viewer);
  const out: Member[] = [];
  for (const it of Array.isArray(items) ? items : []) {
    const o = (it && typeof it === "object" ? it : {}) as Record<string, unknown>;
    const userId = typeof o.userId === "string" ? o.userId : "";
    if (!userId || hide.ids.has(userId)) continue;
    out.push({
      userId,
      name: typeof o.name === "string" && o.name.trim() ? o.name.trim() : "（名前なし）",
      role: typeof o.role === "string" ? o.role : "",
    });
  }
  return out;
}

export async function loadGroups(): Promise<MessageGroup[]> {
  const row = await serverGetContentRow(MESSAGE_GROUPS_KEY).catch(() => null);
  const list = (row?.data as { groups?: unknown } | null)?.groups;
  return (Array.isArray(list) ? list : [])
    .map((g) => {
      const o = (g && typeof g === "object" ? g : {}) as Record<string, unknown>;
      return {
        id: typeof o.id === "string" ? o.id : "",
        name: typeof o.name === "string" ? o.name.slice(0, 40) : "",
        members: Array.isArray(o.members) ? o.members.filter((x): x is string => typeof x === "string") : [],
      };
    })
    .filter((g) => g.id && g.name);
}

export type Access = { canRead: boolean; canWrite: boolean; members: string[] };

/** その会話を読める・書けるか。members は「読める人」（既読の母数）。院長は全部読めるが、1対1には書けない */
export function accessOf(
  key: string,
  viewer: User,
  members: Member[],
  groups: MessageGroup[]
): Access {
  const admin = isAdminUser(viewer);
  const me = viewer.id;
  const kind = kindOfKey(key);
  const none: Access = { canRead: false, canWrite: false, members: [] };
  if (!kind) return none;
  if (key === ALL_KEY) {
    return { canRead: true, canWrite: true, members: members.map((m) => m.userId) };
  }
  if (kind === "role") {
    const role = key.slice(5);
    const ids = members.filter((m) => m.role === role).map((m) => m.userId);
    const mine = ids.includes(me);
    return { canRead: mine || admin, canWrite: mine || admin, members: ids };
  }
  if (kind === "group") {
    const g = groups.find((x) => x.id === key.slice(6));
    if (!g) return none;
    const mine = g.members.includes(me);
    return { canRead: mine || admin, canWrite: mine || admin, members: g.members };
  }
  const pair = dmMembers(key);
  if (!pair) return none;
  const mine = pair.includes(me);
  // 2026-12-24 院長の決定：1対1は「その2人と院長」が読める。院長は自分の入っていない1対1には書かない
  return { canRead: mine || admin, canWrite: mine, members: [...pair] };
}
