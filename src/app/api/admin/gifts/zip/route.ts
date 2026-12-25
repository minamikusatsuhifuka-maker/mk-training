// 第44便: 郵便番号から住所を引く（院長と「gifts」を任された人だけ）
//   GET ?code=5250000 → { address: "滋賀県草津市…" } / 見つからないとき address: ""
// 日本郵便のデータを使う公開API（zipcloud）を、サーバーから呼ぶ。郵便番号のほかは送らない。
import { NextResponse } from "next/server";
import { requireAdminItem } from "@/lib/admin-delegation-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const NO_STORE = { "Cache-Control": "no-store" };

export async function GET(req: Request) {
  const auth = await requireAdminItem("gifts");
  if (auth.response) return auth.response;
  const code = (new URL(req.url).searchParams.get("code") ?? "").replace(/[^\d]/g, "");
  if (code.length !== 7) return NextResponse.json({ address: "" }, { headers: NO_STORE });
  try {
    const r = await fetch(`https://zipcloud.ibsnet.co.jp/api/search?zipcode=${code}`, { cache: "no-store", signal: AbortSignal.timeout(6000) });
    const j = (await r.json()) as { results?: { address1: string; address2: string; address3: string }[] | null };
    const a = j.results?.[0];
    return NextResponse.json({ address: a ? `${a.address1}${a.address2}${a.address3}` : "", many: (j.results?.length ?? 0) > 1 }, { headers: NO_STORE });
  } catch {
    return NextResponse.json({ address: "", error: "住所を引けませんでした" }, { headers: NO_STORE });
  }
}
