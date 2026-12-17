// 第33便: 面談の成長分析（アチーブメントピラミッド・ゾーン・5つの基本的欲求）とフィードバックの案
//
//   POST { userId, material } → { analysis, used, limit }
//
// 使える人：院長、または担当スタッフの幹部（書き起こしの取り込みと同じ決まり・canImportTranscript）。
// 材料は、使う人がもともと見られる記録（面談の記録・ふりかえり・目標・サーベイ）を画面から渡す。
// 【保存しない】材料もAIの返事も、データベース・ログに書かない。ログは文字数・時間・結果だけ。
// 1人1日の回数は、書き起こしの取り込みと同じ数え方（takeTranscriptQuota）を共有する。

import { NextResponse } from "next/server";
import { requireLogin } from "@/lib/require-login";
import { createSupabaseAdminClient } from "@/lib/supabase-admin";
import { callGeminiRaw } from "@/lib/ai-provider";
import { jstTodayYmd } from "@/lib/library";
import { canImportTranscript, takeTranscriptQuota } from "@/lib/one-on-one-transcript-server";
import { ANALYSIS_MAX_CHARS, ANALYSIS_SYSTEM_PROMPT, parseAnalysisJson } from "@/lib/growth-analysis";

export const runtime = "nodejs";
export const maxDuration = 120;
export const dynamic = "force-dynamic";

const hidden = () => NextResponse.json({ error: "Not Found" }, { status: 404 });
const bad = (message: string) => NextResponse.json({ error: message }, { status: 400 });

export async function POST(req: Request) {
  const gate = await requireLogin();
  if (gate.response) return gate.response;
  const user = gate.user;

  let body: { userId?: unknown; material?: unknown };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return bad("内容を読み取れませんでした");
  }
  const userId = typeof body.userId === "string" ? body.userId : "";
  const material = typeof body.material === "string" ? body.material.slice(0, ANALYSIS_MAX_CHARS) : "";
  if (!userId) return bad("スタッフを選んでください");
  if (material.trim().length < 20) return bad("分析する材料が少なすぎます。面談で話したことを書き足してください");

  const permission = await canImportTranscript(user, userId);
  if (!permission.ok) return hidden();

  const admin = createSupabaseAdminClient();
  const quota = await takeTranscriptQuota(admin, user.id, jstTodayYmd());
  if (!quota.ok) {
    return NextResponse.json({ error: `今日のAIの利用は上限（${quota.limit}回）に達しました。明日またお試しください。` }, { status: 429 });
  }

  const started = Date.now();
  const res = await callGeminiRaw({
    contents: [{ role: "user", parts: [{ text: `【材料】\n${material}` }] }],
    system: ANALYSIS_SYSTEM_PROMPT,
    maxTokens: 3000,
    json: true,
  });
  const ms = Date.now() - started;
  if (!res.ok) {
    console.log(`[growth-analyze] ng chars=${material.length} ms=${ms} model=${res.model}`);
    return NextResponse.json({ error: "AIの分析に失敗しました。少し時間をおいて、もう一度お試しください。" }, { status: 502 });
  }
  const analysis = parseAnalysisJson(res.text);
  if (!analysis) {
    console.log(`[growth-analyze] parse_ng chars=${material.length} ms=${ms} model=${res.model}`);
    return NextResponse.json({ error: "AIの返事を読み取れませんでした。もう一度お試しください。" }, { status: 502 });
  }
  console.log(`[growth-analyze] ok chars=${material.length} ms=${ms} model=${res.model}`);
  return NextResponse.json({ analysis, used: quota.used, limit: quota.limit });
}
