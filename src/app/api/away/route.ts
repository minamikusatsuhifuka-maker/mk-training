// 第161便: いまお休み中（産休・育休・休職・退職）の人 — 当番の順番・タスクの担当の候補・集計から外すために使う
//   GET → { ids, names }（ログインした人なら誰でも。理由（産休か休職か）は院長・管理者にだけ labels で返す）
// 正本は名簿の在籍状況（📇 連絡先の在籍区分）と人事手続きの期間。ここは読むだけ。
import { NextResponse } from "next/server";
import { requireLogin } from "@/lib/require-login";
import { isAdminUser } from "@/lib/admin-role";
import { loadAwayInfo } from "@/lib/away-server";
import { loadProfilesIndexServer } from "@/lib/staff-growth-roster-server";
import { formatPersonName } from "@/lib/staff-sheet";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const g = await requireLogin();
  if (g.response) return g.response;
  const [info, index] = await Promise.all([loadAwayInfo().catch(() => null), loadProfilesIndexServer().catch(() => [])]);
  if (!info) return NextResponse.json({ ids: [], names: [] }, { headers: { "Cache-Control": "no-store" } });
  const ids = [...info.byId.keys()];
  const names = new Set<string>();
  for (const id of ids) {
    const n = index.find((x) => x.userId === id)?.name;
    if (n) names.add(formatPersonName(n));
  }
  for (const k of info.byName.keys()) names.add(formatPersonName(k));
  const admin = isAdminUser(g.user);
  return NextResponse.json(
    { ids, names: [...names], ...(admin ? { labels: Object.fromEntries([...info.byId].map(([k, v]) => [k, v.label])) } : {}) },
    { headers: { "Cache-Control": "no-store" } }
  );
}
