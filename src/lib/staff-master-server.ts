// 第164便: スタッフ名簿の正本（院長の決定 2026-12-30）— ポータルのほかの機能と、これからつなぐ院内アプリが使う最小限の名簿
// 渡すのは「連携用スタッフID・名前・職種・勤務形態・業務の対象者かどうか」だけ。
// 住所・電話・出産予定日・休みの理由などは入れない（管理画面の中だけ）。
import { serverGetContentRow } from "./content-store-server";
import { STAFF_PROFILES_INDEX_KEY } from "./staff-profiles";
import { formatPersonName } from "./staff-sheet";
import { loadStaffRegistry } from "./staff-registry-server";
import { registryKeyForName, registryKeyForUser, staffLinkId, workStyleLabel } from "./staff-registry";
import { loadAwayInfo, awayByName } from "./away-server";
import { loadTestSeedIds } from "./test-seed-server";
import { createSupabaseAdminClient } from "./supabase-admin";

export type StaffMasterEntry = {
  /** 連携用スタッフID（変わらない番号。アカウントIDは出さない） */
  staffId: string;
  name: string;
  jobType: string;
  workStyle: string;
  /** 業務の対象者か（休み中・退職・人ごとに外した人は false。理由は渡さない） */
  target: boolean;
  /** ポータルの中だけで使う（外には渡さない） */
  userId?: string;
};

export async function loadStaffMaster(): Promise<StaffMasterEntry[]> {
  const admin = createSupabaseAdminClient();
  const [row, registry, away, tests, users] = await Promise.all([
    serverGetContentRow(STAFF_PROFILES_INDEX_KEY).catch(() => null),
    loadStaffRegistry().catch(() => ({ sites: [], items: [] })),
    loadAwayInfo(admin).catch(() => ({ byId: new Map(), byName: new Map() })),
    loadTestSeedIds().catch(() => new Set<string>()),
    admin.auth.admin
      .listUsers({ page: 1, perPage: 1000 })
      .then((r) => r.data?.users ?? [])
      .catch(() => []),
  ]);
  const banned = new Set(
    users
      .filter((u) => {
        const b = (u as { banned_until?: string | null }).banned_until;
        return !!b && b !== "none" && (Number.isNaN(Date.parse(b)) || Date.parse(b) > Date.now());
      })
      .map((u) => u.id)
  );
  const items = ((row?.data as { items?: unknown[] } | null)?.items ?? []) as Record<string, unknown>[];
  const out: StaffMasterEntry[] = [];
  const seen = new Set<string>();
  for (const it of items) {
    const userId = typeof it.userId === "string" ? it.userId : "";
    const name = formatPersonName(typeof it.name === "string" ? it.name : "");
    if (!userId || !name || tests.has(userId) || banned.has(userId)) continue;
    const key = registryKeyForUser(userId);
    const reg = registry.items.find((x) => x.key === key);
    out.push({
      staffId: staffLinkId(key),
      name,
      jobType: typeof it.role === "string" ? it.role : reg?.jobType ?? "",
      workStyle: workStyleLabel(reg?.workStyle ?? "full"),
      target: !away.byId.has(userId) && !awayByName(away, name),
      userId,
    });
    seen.add(name);
  }
  // アカウントのない人（名簿だけの人）
  for (const reg of registry.items) {
    if (!reg.key.startsWith("n:") || seen.has(reg.name)) continue;
    out.push({
      staffId: staffLinkId(registryKeyForName(reg.name)),
      name: reg.name,
      jobType: reg.jobType,
      workStyle: workStyleLabel(reg.workStyle),
      target: reg.status === "active" && reg.workTarget !== false && !awayByName(away, reg.name),
    });
  }
  return out.sort((a, b) => a.name.localeCompare(b.name, "ja"));
}

/** 外に渡す形（userId を落とす） */
export const toPublicEntry = ({ staffId, name, jobType, workStyle, target }: StaffMasterEntry) => ({ staffId, name, jobType, workStyle, target });
