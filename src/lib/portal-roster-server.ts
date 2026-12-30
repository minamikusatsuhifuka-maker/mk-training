// 第167便: ポータルの名簿（アカウントのある在籍者）を機能から読むための共通の部品
// 無効なアカウントは外す。検証用アカウントは、見る人が検証用か管理者のときだけ入れる。休み中の人は away に理由（名簿の在籍区分・人事手続きから）
import type { User } from "@supabase/supabase-js";
import { serverGetContentRow } from "@/lib/content-store-server";
import { isAdminUser } from "@/lib/admin-role";
import { createSupabaseAdminClient } from "@/lib/supabase-admin";
import { formatPersonName } from "@/lib/staff-sheet";
import { STAFF_PROFILES_INDEX_KEY } from "@/lib/staff-profiles";
import { loadAwayMap } from "@/lib/away-server";
import { loadTestSeedIds } from "@/lib/test-seed-server";

export type PortalPerson = { id: string; name: string; role: string; away: string };

export async function loadPortalRoster(viewer: User): Promise<PortalPerson[]> {
  const admin = createSupabaseAdminClient();
  const [indexRow, users, away, tests] = await Promise.all([
    serverGetContentRow(STAFF_PROFILES_INDEX_KEY).catch(() => null),
    admin.auth.admin
      .listUsers({ page: 1, perPage: 1000 })
      .then((r) => r.data?.users ?? [])
      .catch(() => [] as User[]),
    loadAwayMap(admin).catch(() => new Map<string, { label: string }>()),
    loadTestSeedIds().catch(() => new Set<string>()),
  ]);
  const banned = new Set(users.filter((u) => u.banned_until && new Date(u.banned_until).getTime() > Date.now()).map((u) => u.id));
  const showTests = tests.has(viewer.id) || isAdminUser(viewer);
  const raw = (indexRow?.data as { items?: unknown } | null)?.items;
  const items = (Array.isArray(raw) ? raw : []) as Record<string, unknown>[];
  return items
    .map((it) => ({ id: typeof it.userId === "string" ? it.userId : "", name: formatPersonName(typeof it.name === "string" ? it.name : ""), role: typeof it.role === "string" ? it.role : "", away: away.get(String(it.userId))?.label ?? "" }))
    .filter((p) => p.id && p.name && !banned.has(p.id) && (showTests || !tests.has(p.id)))
    .sort((a, b) => a.name.localeCompare(b.name, "ja"));
}
