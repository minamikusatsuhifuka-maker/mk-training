// 第104便: 「任せていること一覧」— 管理者だけ。読むだけ（ここでは何も変えない）。
// 院内の「任せる・指名する」設定は、歴史的に保存場所が分かれている：
//   menu_access（任せる機能・育成の担当・連絡先の閲覧/編集・管理者代行）／面談メモの表の設定行（開ける人）／
//   書類進捗ボードの設定行（開ける人）／みんなの担当・役割（担当業務）
// それらを1つに読み集めて、「人ごと」に並べて返す。変更は各設定画面で行う（権限の仕組みは変えない）。
import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { loadMenuAccess } from "@/lib/menu-access-server";
import { MENU_STAFF_CONTACTS, MENU_STAFF_CONTACTS_EDIT, MENU_STAFF_DEPUTY } from "@/lib/menu-access";
import { loadDelegationSnapshot } from "@/lib/admin-delegation-server";
import { ADMIN_ITEMS } from "@/lib/admin-items";
import { createSupabaseAdminClient } from "@/lib/supabase-admin";
import { loadViewerUserIds } from "@/lib/member-notes-server";
import { loadDocTasksConfig } from "@/lib/doc-tasks-server";
import { serverGetContentRow } from "@/lib/content-store-server";
import { ROLE_BOARD_KEY, normalizeBoard } from "@/lib/role-board";
import { loadProfilesIndexServer } from "@/lib/staff-growth-roster-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Grant = { kind: "duty" | "item" | "karte" | "access"; icon: string; label: string; detail?: string; href: string };

export async function GET() {
  const g = await requireAdmin();
  if (g.response) return g.response;
  const [menu, snap, names, boardRow] = await Promise.all([
    loadMenuAccess().catch(() => ({ menus: {} as Record<string, { allowed_user_ids: string[] }> })),
    loadDelegationSnapshot().catch(() => ({ items: {} as Record<string, string[]>, karte: {} as Record<string, string[]> })),
    loadProfilesIndexServer().catch(() => []),
    serverGetContentRow(ROLE_BOARD_KEY).catch(() => null),
  ]);
  let notesViewers: string[] = [];
  let docViewers: string[] = [];
  try {
    const admin = createSupabaseAdminClient();
    notesViewers = (await loadViewerUserIds(admin)).ids;
    docViewers = (await loadDocTasksConfig(admin)).config.viewerUserIds;
  } catch {
    /* 読めないときは出さない */
  }
  const nameOf = new Map(names.map((n) => [n.userId, n.name]));
  const people = new Map<string, Grant[]>();
  const add = (uid: string, gr: Grant) => {
    if (!uid) return;
    if (!people.has(uid)) people.set(uid, []);
    people.get(uid)!.push(gr);
  };

  for (const d of normalizeBoard(boardRow?.data).duties) {
    for (const m of d.members) {
      if (!nameOf.has(m.userId) && m.name) nameOf.set(m.userId, m.name);
      add(m.userId, { kind: "duty", icon: m.kind === "main" ? "🧑‍💼" : "🤝", label: d.name, detail: m.kind === "main" ? "主担当" : "副担当", href: "/admin/role-board" });
    }
  }
  for (const it of ADMIN_ITEMS) {
    for (const uid of snap.items[it.key] ?? []) {
      add(uid, { kind: "item", icon: it.label.split(" ")[0] || "🔑", label: it.label.replace(/^\S+\s/, ""), detail: "管理画面のこの画面を開いて直せる", href: "/admin/delegation" });
    }
  }
  for (const [mid, ids] of Object.entries(snap.karte)) {
    if (ids.length === 0) continue;
    add(mid, { kind: "karte", icon: "🌱", label: "育成の担当", detail: `${ids.map((i) => nameOf.get(i) ?? "スタッフ").join("・")}さんのポートフォリオを見られる`, href: "/admin/delegation" });
  }
  const access = (ids: string[] | undefined, icon: string, label: string, detail: string, href: string) => {
    for (const uid of ids ?? []) add(uid, { kind: "access", icon, label, detail, href });
  };
  access(menu.menus[MENU_STAFF_CONTACTS]?.allowed_user_ids, "📇", "スタッフ連絡先を見る", "緊急時の連絡先を見られる", "/staff-contacts/settings");
  access(menu.menus[MENU_STAFF_CONTACTS_EDIT]?.allowed_user_ids, "✏️", "スタッフ連絡先を直す", "連絡先を登録・修正できる", "/staff-contacts/settings");
  access(menu.menus[MENU_STAFF_DEPUTY]?.allowed_user_ids, "🗂", "管理者代行", "入職時面談のメモ・面談資料を書ける", "/admin/staff-members?mode=edit");
  access(notesViewers, "🔒", "面談メモを見る", "管理者だけのメモ（強み・メモ）を見て書ける", "/member-notes");
  access(docViewers, "📋", "書類進捗ボード", "書類の進み具合を見られる", "/doc-tasks/settings");

  const list = Array.from(people.entries())
    .map(([userId, grants]) => ({ userId, name: nameOf.get(userId) ?? "（名前未登録）", grants }))
    .sort((a, b) => a.name.localeCompare(b.name, "ja"));
  return NextResponse.json({ people: list }, { headers: { "Cache-Control": "no-store" } });
}
