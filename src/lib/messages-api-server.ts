// 第40便: 📨 連絡のAPIで共通に使う下ごしらえ（サーバー専用）
import { NextResponse } from "next/server";
import type { User } from "@supabase/supabase-js";
import { requireLogin } from "./require-login";
import { isActiveAccountId } from "./admin-delegation-server";
import { createSupabaseAdminClient } from "./supabase-admin";
import { loadGroups, loadMembers, type Member } from "./messages-server";
import type { MessageGroup } from "./messages";

export const NO_STORE = { "Cache-Control": "no-store" };

export type Ctx = {
  user: User;
  db: ReturnType<typeof createSupabaseAdminClient>;
  members: Member[];
  groups: MessageGroup[];
};

export async function authorizeMessages(): Promise<{ ctx: Ctx; response: null } | { ctx: null; response: NextResponse }> {
  const g = await requireLogin();
  if (g.response) return { ctx: null, response: g.response };
  if (!(await isActiveAccountId(g.user.id))) {
    return { ctx: null, response: NextResponse.json({ error: "Not Found" }, { status: 404, headers: NO_STORE }) };
  }
  let db: ReturnType<typeof createSupabaseAdminClient>;
  try {
    db = createSupabaseAdminClient();
  } catch {
    return { ctx: null, response: NextResponse.json({ error: "いまは使えません" }, { status: 503, headers: NO_STORE }) };
  }
  const [members, groups] = await Promise.all([loadMembers(g.user), loadGroups()]);
  return { ctx: { user: g.user, db, members, groups }, response: null };
}

/** 表がまだ無い（院長がSQLを実行する前） */
export function isMissingTable(err: { code?: string; message?: string } | null): boolean {
  return !!err && (err.code === "42P01" || err.code === "PGRST205" || /does not exist|Could not find the table/i.test(err.message ?? ""));
}
