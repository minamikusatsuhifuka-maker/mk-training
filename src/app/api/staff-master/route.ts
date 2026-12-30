// 第164便: スタッフ名簿の正本（ポータルの中の機能用）
//   GET → { staff: [{ staffId, name, jobType, workStyle, target }] }（ログインした人なら誰でも。休みの理由・住所などは返さない）
// 外の院内アプリ向けの読み口（鍵つき）は、つなぐアプリが決まってから、院長に中身を説明して確認をもらってから作る
import { NextResponse } from "next/server";
import { requireLogin } from "@/lib/require-login";
import { loadStaffMaster, toPublicEntry } from "@/lib/staff-master-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const g = await requireLogin();
  if (g.response) return g.response;
  const staff = (await loadStaffMaster().catch(() => [])).map(toPublicEntry);
  return NextResponse.json({ staff }, { headers: { "Cache-Control": "no-store" } });
}
