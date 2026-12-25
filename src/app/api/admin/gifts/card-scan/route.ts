// 第44便: 名刺の写真から、名簿の1件を読み取る（院長と「gifts」を任された人だけ）
//   POST multipart { file } → { fields: { org, dept, name, kana, zip, address, tel, mobile, email } }
// 写真は保存しない（読み取りにだけ使う）。読めない字は空のまま返す（推測で埋めない）。
import { NextResponse } from "next/server";
import { requireAdminItem } from "@/lib/admin-delegation-server";
import { callGeminiRaw } from "@/lib/ai-provider";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;
const NO_STORE = { "Cache-Control": "no-store" };
const MAX = 8 * 1024 * 1024;
const OK_TYPES = ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"];

const PROMPT = `この画像は日本の名刺です。書かれている内容だけを読み取り、次のJSONで返してください。
{"org":"会社・団体名（店名・支店名もここ）","dept":"部署・役職","name":"氏名（姓と名のあいだは空けない）","kana":"ふりがな（ひらがな。名刺にローマ字や振り仮名があるときだけ。なければ空）","zip":"郵便番号（123-4567 の形）","address":"住所（都道府県から。ビル名・階まで）","tel":"代表・会社の電話","mobile":"携帯電話","email":"メールアドレス"}
決まり：読めない・書かれていない項目は "" にする。推測や補足で埋めない。複数ある電話は、会社の電話を tel、携帯（070/080/090）を mobile に入れる。`;

const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

export async function POST(req: Request) {
  const auth = await requireAdminItem("gifts");
  if (auth.response) return auth.response;
  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "名刺の写真を選んでください" }, { status: 400, headers: NO_STORE });
  const type = (file.type || "").toLowerCase();
  if (!OK_TYPES.includes(type)) return NextResponse.json({ error: "写真（JPEG・PNG・HEIC）を選んでください" }, { status: 400, headers: NO_STORE });
  if (file.size > MAX) return NextResponse.json({ error: "写真が大きすぎます（8MBまで）" }, { status: 400, headers: NO_STORE });
  const data = Buffer.from(await file.arrayBuffer()).toString("base64");
  const res = await callGeminiRaw({
    contents: [{ role: "user", parts: [{ text: PROMPT }, { inline_data: { mime_type: type, data } }] }],
    maxTokens: 800,
    json: true,
  });
  if (!res.ok) return NextResponse.json({ error: "読み取れませんでした。もう一度お試しください" }, { status: 502, headers: NO_STORE });
  let o: Record<string, unknown> = {};
  try {
    const t = res.text.trim().replace(/^```(?:json)?/i, "").replace(/```$/, "");
    o = JSON.parse(t.slice(t.indexOf("{"), t.lastIndexOf("}") + 1));
  } catch {
    return NextResponse.json({ error: "読み取れませんでした。明るい場所で、名刺全体を写してください" }, { status: 422, headers: NO_STORE });
  }
  const zipRaw = str(o.zip, 10).replace(/[^\d]/g, "");
  const fields = {
    org: str(o.org, 120),
    dept: str(o.dept, 120),
    name: str(o.name, 60),
    kana: str(o.kana, 60),
    zip: zipRaw.length === 7 ? `${zipRaw.slice(0, 3)}-${zipRaw.slice(3)}` : "",
    address: str(o.address, 300),
    tel: str(o.tel, 30),
    mobile: str(o.mobile, 30),
    email: str(o.email, 120),
  };
  return NextResponse.json({ fields }, { headers: NO_STORE });
}
