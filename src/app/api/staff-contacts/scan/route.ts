// 第68便: スタッフ連絡先 — 履歴書・住民票・免許証・はがきなどの写真から、本人の連絡先を読み取る
// 使えるのは、連絡先を直せる人（院長と「編集も任せる人」）だけ。写真は保存しない。番号類（免許証番号など）は読まない
import { NextResponse } from "next/server";
import { authorizeStaffContacts } from "@/lib/staff-contacts-server";
import { scanStaffDocument } from "@/lib/doc-scan-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;
const NO_STORE = { "Cache-Control": "no-store" };

export async function POST(req: Request) {
  const auth = await authorizeStaffContacts();
  if (!auth.ok || !auth.canEdit) return NextResponse.json({ error: "Not Found" }, { status: 404, headers: NO_STORE });
  const form = await req.formData().catch(() => null);
  const r = await scanStaffDocument(form?.get("file"));
  if (!r.ok) return NextResponse.json({ error: r.error }, { status: r.status, headers: NO_STORE });
  return NextResponse.json({ fields: r.fields, kind: r.kind }, { headers: NO_STORE });
}
