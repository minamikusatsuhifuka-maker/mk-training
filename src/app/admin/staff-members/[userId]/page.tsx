// 第93便: スタッフ一人のまとめ（管理画面）。院長・事務長の画面。
// 新しい入力欄は作らない。名簿・担当・役割・委任・タスク・人事手続きの既存データを読み、直す場所へつなぐ（二重入力をしない）。
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/admin-auth";
import { StaffOverview } from "@/components/admin/StaffOverview";

export const dynamic = "force-dynamic";

export default async function StaffOverviewPage({ params }: { params: Promise<{ userId: string }> }) {
  const g = await requireAdmin();
  if (g.response) notFound();
  const { userId } = await params;
  const id = decodeURIComponent(userId ?? "");
  if (!id) notFound();
  return <StaffOverview userId={id} />;
}
