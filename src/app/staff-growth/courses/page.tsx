// 講座マスタ・設定（指示書179 B-2／B-3）— **管理者のみ**。非許可は404

import { AdminHubTabs } from "@/components/admin/StaffAdminTabs";
import { notFound } from "next/navigation";
import { authorizeGrowth } from "@/lib/staff-growth-server";
import { CourseMasterPanel } from "@/components/CourseMasterPanel";
import { GateMasterPanel } from "@/components/GateMasterPanel";

export const dynamic = "force-dynamic";

export default async function CourseMasterPage() {
  const auth = await authorizeGrowth();
  if (!auth.ok || !auth.isAdmin) notFound();
  return (
    <>
      <div className="max-w-4xl mx-auto px-3 pt-3 sm:px-4">
        <AdminHubTabs hub="growth" />
      </div>
      <CourseMasterPanel />
      {/* 190 B-1: 必須の学び（ゲート）の登録と講座の紐づけ（院長のみ） */}
      <div className="max-w-3xl mx-auto p-3 sm:p-4">
        <GateMasterPanel />
      </div>
    </>
  );
}
