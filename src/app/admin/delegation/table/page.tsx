// 第129便: 📋 権限の一覧表（院長・河村＝管理者だけ）。読むだけ（設定は「🔑 任せること」）。
// proxy・admin/layout でも "delegation"（委任できない項目）として管理者以外は実在しないパスと同じ応答。ここでもう一度確かめる
import { notFound } from "next/navigation";
import { getSessionUser } from "@/lib/staff-profiles-server";
import { isAdminUser } from "@/lib/admin-role";
import { PermissionMatrix } from "@/components/admin/PermissionMatrix";

export const dynamic = "force-dynamic";

export default async function PermissionTablePage() {
  const { user } = await getSessionUser();
  if (!user || !isAdminUser(user)) notFound();
  return <PermissionMatrix />;
}
