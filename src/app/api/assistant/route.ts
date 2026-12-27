// 第87便: ✨ AIアシスタント（日常業務の支援）。ログイン必須・管理画面で「使う」になっているときだけ動く
// - 個人情報らしいもの（電話・メール・長い番号・生年月日・患者さんの診療情報）が入っていたら送らない
// - 医療の判断はしない（医療・研修AI／医師へ案内）。外部への送信はしない（文章を作るだけ）
// - 利用回数・エラー・概算金額は ai-meter（機能ごと・月ごと）に記録（だれが何を聞いたかは保存しない）
import { NextResponse } from "next/server";
import { requireLogin } from "@/lib/require-login";
import { callAI } from "@/lib/ai-provider";
import { serverGetContentRow } from "@/lib/content-store-server";
import { aiFeatureBlocked } from "@/lib/ai-meter-server";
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

/** スタッフの画面に出す設定（使えるか・ひな形） */
export async function GET() {
  const g = await requireLogin();
  if (g.response) return g.response;
  const s = normalizeSettings((await serverGetContentRow(AI_ASSISTANT_KEY))?.data);
  // 第88便: 使えるかは費用管理の設定（開始／停止・利用対象者・上限・予算）で決める
  const blocked = await aiFeatureBlocked("assistant", g.user);
  return NextResponse.json({ enabled: !blocked, reason: blocked, templates: s.templates }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(req: Request) {
  const g = await requireLogin();
  if (g.response) return g.response;
  // 第88便: 開始／停止・利用対象者・機能の上限・AI全体の予算をサーバー側で確かめる
  const blocked = await aiFeatureBlocked("assistant", g.user);
  if (blocked) return NextResponse.json({ error: blocked }, { status: 403 });
  const body = (await req.json().catch(() => null)) as { messages?: { role: string; content: string }[] } | null;
  const messages = (body?.messages ?? []).filter((m) => m && typeof m.content === "string").slice(-12).map((m) => ({ role: m.role === "assistant" ? ("assistant" as const) : ("user" as const), content: m.content.slice(0, 6000) }));
  if (messages.length === 0) return NextResponse.json({ error: "質問を入れてください" }, { status: 400 });
  const last = messages.filter((m) => m.role === "user").pop()?.content ?? "";
  const pii = findPersonalInfo(last);
  if (pii.length > 0) return NextResponse.json({ error: `個人情報らしいもの（${pii.join("・")}）が入っています。消すか「Aさん」「000-0000」などに置き換えてから送ってください。`, pii }, { status: 422 });
  const background = await getAiBackgroundBlock().catch(() => "");
  // 費用を抑えるため、理念・背景情報は先頭の一部だけ（AIが参照するのは理念・背景情報だけ。院内の個人の記録は渡さない）
  const r = await callAI({ system: `${SYSTEM}\n\n${background.slice(0, 3000)}`, maxTokens: 1500, messages, feature: "assistant" });
  if (!r.ok) return NextResponse.json({ error: "AIが答えられませんでした。少し時間をおいてもう一度お試しください" }, { status: 502 });
  return NextResponse.json({ text: r.text });
}
