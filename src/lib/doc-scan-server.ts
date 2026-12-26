// 第68便: 写真（名刺・はがき・履歴書など）から連絡先を読み取る・郵便番号から住所を引く（サーバー側の共通部品）
// 写真は保存しない（読み取りにだけ使う）。読めない字は空のまま返す（推測で埋めない）。
import { callGeminiRaw } from "@/lib/ai-provider";

export const SCAN_MAX = 8 * 1024 * 1024;
const OK_TYPES = ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"];

/** スタッフ本人の書類（履歴書・住民票・免許証など）から、本人の連絡先だけを読む */
const STAFF_PROMPT = `この画像は、日本の履歴書・住民票・運転免許証・はがき・書類などです。写っている「本人」（当院のスタッフ）の情報だけを読み取り、次のJSONで返してください。
{"kind":"resume か residence か license か postcard か document","name":"氏名（姓と名のあいだは空けない）","kana":"ふりがな（書かれているときだけ）","birthday":"生年月日（YYYY-MM-DD。書かれているときだけ）","zip":"郵便番号（123-4567 の形）","address":"住所（都道府県から。建物名・部屋番号まで）","phoneMobile":"携帯電話（070/080/090）","phoneHome":"自宅の電話","privateEmail":"メールアドレス"}
決まり：
- 免許証・保険証などの番号、本籍、顔写真のことは読まない・書かない。
- 「南草津皮フ科」「医療法人A.I.R.」はこちら（当院）なので、その名前・住所・電話は読まない。
- はがき・封筒は、本人あてなら宛先、本人が出したものなら差出人を読む。
- 読めない・書かれていない項目は "" にする。推測や補足で埋めない。`;

export type ScanResult = { ok: true; kind: string; fields: Record<string, string> } | { ok: false; status: number; error: string };

const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

export async function scanStaffDocument(file: unknown): Promise<ScanResult> {
  if (!(file instanceof File)) return { ok: false, status: 400, error: "写真を選んでください" };
  const type = (file.type || "").toLowerCase();
  if (!OK_TYPES.includes(type)) return { ok: false, status: 400, error: "写真（JPEG・PNG・HEIC）を選んでください" };
  if (file.size > SCAN_MAX) return { ok: false, status: 400, error: "写真が大きすぎます（8MBまで）" };
  const data = Buffer.from(await file.arrayBuffer()).toString("base64");
  const res = await callGeminiRaw({
    contents: [{ role: "user", parts: [{ text: STAFF_PROMPT }, { inline_data: { mime_type: type, data } }] }],
    maxTokens: 800,
    json: true,
  });
  if (!res.ok) return { ok: false, status: 502, error: "読み取れませんでした。もう一度お試しください" };
  let o: Record<string, unknown> = {};
  try {
    const t = res.text.trim().replace(/^```(?:json)?/i, "").replace(/```$/, "");
    o = JSON.parse(t.slice(t.indexOf("{"), t.lastIndexOf("}") + 1));
  } catch {
    return { ok: false, status: 422, error: "読み取れませんでした。明るい場所で、書類の全体を写してください" };
  }
  const zipRaw = str(o.zip, 10).replace(/[^\d]/g, "");
  const bd = str(o.birthday, 10);
  return {
    ok: true,
    kind: str(o.kind, 20) || "document",
    fields: {
      name: str(o.name, 60),
      kana: str(o.kana, 60),
      birthday: /^\d{4}-\d{2}-\d{2}$/.test(bd) ? bd : "",
      zip: zipRaw.length === 7 ? `${zipRaw.slice(0, 3)}-${zipRaw.slice(3)}` : "",
      address: str(o.address, 300),
      phoneMobile: str(o.phoneMobile, 30),
      phoneHome: str(o.phoneHome, 30),
      privateEmail: str(o.privateEmail, 120),
    },
  };
}

/** 郵便番号 → 住所（日本郵便のデータを使う公開API zipcloud。郵便番号のほかは送らない） */
export async function lookupZipAddress(raw: string): Promise<{ address: string; many?: boolean; error?: string }> {
  const code = (raw ?? "").replace(/[^\d]/g, "");
  if (code.length !== 7) return { address: "" };
  try {
    const r = await fetch(`https://zipcloud.ibsnet.co.jp/api/search?zipcode=${code}`, { cache: "no-store", signal: AbortSignal.timeout(6000) });
    const j = (await r.json()) as { results?: { address1: string; address2: string; address3: string }[] | null };
    const a = j.results?.[0];
    return { address: a ? `${a.address1}${a.address2}${a.address3}` : "", many: (j.results?.length ?? 0) > 1 };
  } catch {
    return { address: "", error: "住所を引けませんでした" };
  }
}
