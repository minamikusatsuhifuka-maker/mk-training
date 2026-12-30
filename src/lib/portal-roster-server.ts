// 第167便: ポータルの名簿（アカウントのある在籍者）を機能から読むための共通の部品
// 無効なアカウントは外す。第172便：ふつうの名簿・担当の候補には検証用アカウントを入れない（見る人が検証用のときだけ、自分たちを入れる）。
// 管理者が検証で使うときは loadPortalTesters() で別に受け取り、画面では「🧪 検証用」として分けて出す。休み中の人は away に理由（名簿の在籍区分・人事手続きから）
import type { User } from "@supabase/supabase-js";
import { serverGetContentRow } from "@/lib/content-store-server";
import { isAdminUser } from "@/lib/admin-role";
import { createSupabaseAdminClient } from "@/lib/supabase-admin";
import { formatPersonName } from "@/lib/staff-sheet";
import { STAFF_PROFILES_INDEX_KEY } from "@/lib/staff-profiles";
import { loadAwayMap } from "@/lib/away-server";
import { loadTestSeedIds } from "@/lib/test-seed-server";
import { isTestSeedUser, TEST_ACCOUNTS } from "@/lib/test-seed";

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
  const viewerIsTest = tests.has(viewer.id) || isTestSeedUser(viewer);
  const raw = (indexRow?.data as { items?: unknown } | null)?.items;
  const items = (Array.isArray(raw) ? raw : []) as Record<string, unknown>[];
  const list = items
    .map((it) => ({ id: typeof it.userId === "string" ? it.userId : "", name: formatPersonName(typeof it.name === "string" ? it.name : ""), role: typeof it.role === "string" ? it.role : "", away: away.get(String(it.userId))?.label ?? "" }))
    .filter((p) => p.id && p.name && !banned.has(p.id) && !tests.has(p.id));
  if (viewerIsTest) for (const t of testersFrom(users)) if (!list.some((p) => p.id === t.id)) list.push(t);
  return list.sort((a, b) => a.name.localeCompare(b.name, "ja"));
}

/** 検証用アカウント（Auth の印 test_seed）。名前は表示名、なければ決まりの名前 */
function testersFrom(users: User[]): PortalPerson[] {
  return users
    .filter((u) => isTestSeedUser(u) && !(u.banned_until && new Date(u.banned_until).getTime() > Date.now()))
    .map((u) => {
      const meta = (u.user_metadata ?? {}) as Record<string, unknown>;
      const def = TEST_ACCOUNTS.find((a) => a.email === (u.email ?? "").toLowerCase());
      const name = (typeof meta.display_name === "string" && meta.display_name.trim()) || def?.displayName || "検証用";
      return { id: u.id, name, role: def?.roleId ?? "", away: "" };
    });
}

/** 第172便: 管理者が検証のために使う検証用アカウントの一覧（管理者だけに渡す） */
export async function loadPortalTesters(viewer: User): Promise<PortalPerson[]> {
  if (!isAdminUser(viewer)) return [];
  const users = await createSupabaseAdminClient()
    .auth.admin.listUsers({ page: 1, perPage: 1000 })
    .then((r) => r.data?.users ?? [])
    .catch(() => [] as User[]);
  return testersFrom(users);
}
