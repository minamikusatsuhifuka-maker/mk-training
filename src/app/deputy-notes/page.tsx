// 第11便: 事務長代行の画面 — 入職時面談メモ・面談資料だけを書く・見る（院長が指名した人＋管理者）
// ポートフォリオのほかの中身（目標・1on1・採用資料など）は出さない。非許可は404。
import { notFound } from "next/navigation";
import { authorizeStaffFile } from "@/lib/staff-file-server";
import { DeputyNotesBoard } from "@/components/staff-file/DeputyNotesBoard";

export const dynamic = "force-dynamic";

export default async function DeputyNotesPage() {
  const auth = await authorizeStaffFile();
  if (!auth.ok) notFound();
  return <DeputyNotesBoard />;
}
