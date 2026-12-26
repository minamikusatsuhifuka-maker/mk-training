// 第68便: スタッフ連絡先 — 郵便番号から住所を引く（連絡先を直せる人だけ）
import { NextResponse } from "next/server";
import { authorizeStaffContacts } from "@/lib/staff-contacts-server";
import { lookupZipAddress } from "@/lib/doc-scan-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const NO_STORE = { "Cache-Control": "no-store" };

export async function GET(req: Request) {
  const auth = await authorizeStaffContacts();
  if (!auth.ok || !auth.canEdit) return NextResponse.json({ error: "Not Found" }, { status: 404, headers: NO_STORE });
  return NextResponse.json(await lookupZipAddress(new URL(req.url).searchParams.get("code") ?? ""), { headers: NO_STORE });
}
