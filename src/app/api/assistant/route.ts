// 第87便: ✨ AIアシスタント（日常業務の支援）。ログイン必須・管理画面で「使う」になっているときだけ動く
// - 個人情報らしいもの（電話・メール・長い番号・生年月日・患者さんの診療情報）が入っていたら送らない
// - 医療の判断はしない（医療・研修AI／医師へ案内）。外部への送信はしない（文章を作るだけ）
// - 利用回数・エラー回数だけを月ごとに数える（だれが何を聞いたかは保存しない）
import { NextResponse } from "next/server";
import { requireLogin } from "@/lib/require-login";
import { callAI } from "@/lib/ai-provider";
import { serverGetContentRow, serverPutContentRow } from "@/lib/content-store-server";
import { AI_ASSISTANT_KEY, findPersonalInfo, normalizeSettings } from "@/lib/ai-assistant";
import { getAiBackgroundBlock } from "@/lib/ai-background";

export const runtime = "nodejs";
export const maxDuration = 60;

const SYSTEM = `あなたは南草津皮フ科クリニック（皮膚科・美容皮膚科）の STAFF PORTAL の「AIアシスタント」です。
スタッフの日常業務（文章づくり・整理・業務改善・アイデア・1on1や目標の振り返り）を、やさしく具体的に手伝います。
当院の理念は「感謝、誠実、分かち愛」、キャッチコピーは「変化を楽しむ最高のチーム医療」です。
【守ること】
- 日本語で、短く分かりやすく。すぐ使える形（見出し・箇条書き・文例）で答える
- 医療（診断・治療・薬の用量など）の判断はしない。必要なときは「医療・研修AIで情報源を確かめ、最終的には医師に確認を」と案内する
- 患者さん・スタッフの個人情報は扱わない。入っていたら使わずに、置き換えるよう伝える
- 事実が分からないことは分からないと言い、確かめ方を示す
- メールや連絡文は「下書き」として出す。送るのは本人が確かめてから`;

async function count(kind: "calls" | "errors") {
  const ym = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Tokyo" }).slice(0, 7);
  const key = `ai_assistant_usage_${ym}`;
  const row = await serverGetContentRow(key).catch(() => null);
  const d = ((row?.data ?? {}) as { calls?: number; errors?: number }) || {};
  const next = { calls: d.calls ?? 0, errors: d.errors ?? 0 };
  next[kind] += 1;
  await serverPutContentRow(key, "admin", next).catch(() => false);
}

/** スタッフの画面に出す設定（使えるか・ひな形） */
export async function GET() {
  const g = await requireLogin();
  if (g.response) return g.response;
  const s = normalizeSettings((await serverGetContentRow(AI_ASSISTANT_KEY))?.data);
  return NextResponse.json({ enabled: s.enabled, templates: s.templates }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(req: Request) {
  const g = await requireLogin();
  if (g.response) return g.response;
  const settings = normalizeSettings((await serverGetContentRow(AI_ASSISTANT_KEY))?.data);
  if (!settings.enabled) return NextResponse.json({ error: "AIアシスタントは準備中です（院長・事務長が管理画面で使えるようにすると使えます）" }, { status: 403 });
  const body = (await req.json().catch(() => null)) as { messages?: { role: string; content: string }[] } | null;
  const messages = (body?.messages ?? []).filter((m) => m && typeof m.content === "string").slice(-12).map((m) => ({ role: m.role === "assistant" ? ("assistant" as const) : ("user" as const), content: m.content.slice(0, 6000) }));
  if (messages.length === 0) return NextResponse.json({ error: "質問を入れてください" }, { status: 400 });
  const last = messages.filter((m) => m.role === "user").pop()?.content ?? "";
  const pii = findPersonalInfo(last);
  if (pii.length > 0) return NextResponse.json({ error: `個人情報らしいもの（${pii.join("・")}）が入っています。消すか「Aさん」「000-0000」などに置き換えてから送ってください。`, pii }, { status: 422 });
  const background = await getAiBackgroundBlock().catch(() => "");
  const r = await callAI({ system: `${SYSTEM}\n\n${background}`.slice(0, 12000), maxTokens: 1500, messages });
  if (!r.ok) {
    await count("errors");
    return NextResponse.json({ error: "AIが答えられませんでした。少し時間をおいてもう一度お試しください" }, { status: 502 });
  }
  await count("calls");
  return NextResponse.json({ text: r.text });
}
