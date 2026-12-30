// 第171便: 📞 関係先・設備の連絡先（スタッフ全員）
//   GET → { contacts, equipment }
//   関係先の名簿のうち「スタッフにも見せる」にした方だけ。会社名・お名前・電話・メール・用件・連絡のしかた・院内の担当だけを返す
//   （住所・メモ・贈り物の記録・名刺の日付は返さない）
import { NextResponse } from "next/server";
import { requireLogin } from "@/lib/require-login";
import { loadGiftBook } from "@/lib/gifts-server";
import { staffDirectory } from "@/lib/gifts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const g = await requireLogin();
  if (g.response) return g.response;
  return NextResponse.json(staffDirectory(await loadGiftBook()), { headers: { "Cache-Control": "no-store" } });
}
