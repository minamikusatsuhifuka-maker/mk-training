// スタッフ育成カルテ 個人のカルテ（指示書179 A-4）— **管理者のみ**。非許可は404
// 第99便: 管理者（院長・河村）は、どの一覧から名前を押しても、スタッフ管理の「その人のページ」（6つのタブ）に集める。
//   任された人（担当スタッフだけ見られる人）と入職予定者は、これまでどおりこの画面。

import { notFound, redirect } from "next/navigation";
import { authorizeGrowth, canViewStaff } from "@/lib/staff-growth-server";
import { StaffGrowthDetail } from "@/components/StaffGrowthDetail";
import { isProspectId } from "@/lib/hiring-docs";

export const dynamic = "force-dynamic";

const TAB_TO_VIEW: Record<string, string> = { basic: "basic", goals: "goals", learning: "learning", one_on_one: "one_on_one", overview: "sum", admin: "basic" };

export default async function StaffGrowthDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ userId: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const auth = await authorizeGrowth();
  if (!auth.ok || (!auth.isAdmin && auth.assignedStaffIds.length === 0)) notFound();
  const { userId } = await params;
  const decoded = decodeURIComponent(userId ?? "");
  if (!decoded) notFound();
  // 183 A-2: 幹部は担当スタッフ以外（自分自身・実在しないIDを含む）はすべて同じ404
  if (!canViewStaff(auth, decoded)) notFound();
  if (auth.isAdmin && !isProspectId(decoded)) {
    const tab = (await searchParams).tab ?? "";
    const view = TAB_TO_VIEW[tab] ?? "goals";
    redirect(`/admin/staff-members/${encodeURIComponent(decoded)}${view === "sum" ? "" : `?view=${view}`}`);
  }
  return <StaffGrowthDetail userId={decoded} />;
}
