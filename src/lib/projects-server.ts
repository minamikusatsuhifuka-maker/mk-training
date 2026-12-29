// 第127便: 🤝 プロジェクトの読み書き（サーバー専用）
import { serverGetContentRow, serverPutContentRow } from "@/lib/content-store-server";
import { createSupabaseAdminClient } from "@/lib/supabase-admin";
import { formatPersonName } from "@/lib/staff-sheet";
import { isExternalUser } from "@/lib/partner-role";
import { PROJECTS_KEY, normalizeProjects, type Project } from "@/lib/projects";

export async function loadProjects(): Promise<Project[]> {
  const row = await serverGetContentRow(PROJECTS_KEY).catch(() => null);
  return normalizeProjects(row?.data);
}
export async function saveProjects(projects: Project[], by: string): Promise<boolean> {
  return serverPutContentRow(PROJECTS_KEY, "admin", { projects, updatedAt: new Date().toISOString() }, by);
}

export type PersonCard = { userId: string; name: string; kind: "staff" | "external"; org: string; disabled: boolean; testSeed: boolean };

/** 参加者の候補・表示に使う「名前と所属」だけの一覧（メール・連絡先などは入れない） */
export async function loadPeople(): Promise<PersonCard[]> {
  const admin = createSupabaseAdminClient();
  const out: PersonCard[] = [];
  const now = Date.now();
  for (let page = 1; page <= 5; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) break;
    for (const u of data.users) {
      const app = (u.app_metadata ?? {}) as Record<string, unknown>;
      const meta = (u.user_metadata ?? {}) as Record<string, unknown>;
      const name = formatPersonName(typeof meta.display_name === "string" ? meta.display_name : "");
      if (!name) continue;
      const until = (u as { banned_until?: string | null }).banned_until;
      const disabled = !!until && new Date(until).getTime() > now;
      out.push({ userId: u.id, name, kind: isExternalUser(u) ? "external" : "staff", org: typeof meta.org === "string" ? meta.org : "", disabled, testSeed: app.test_seed === true });
    }
    if (data.users.length < 1000) break;
  }
  return out;
}
