// 第17便: いま本番で動いている版（コミット）を返す。画面側が自分の版と比べ、
// 新しい版が出ていたら「🔄 新しい版があります」を出すために使う。ログインした人だけ（中身は版の印だけ）。
import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/staff-profiles-server";

export const dynamic = "force-dynamic";

export async function GET() {
  const { user } = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  return NextResponse.json(
    { version: process.env.VERCEL_GIT_COMMIT_SHA ?? "" },
    { headers: { "Cache-Control": "no-store" } }
  );
}
