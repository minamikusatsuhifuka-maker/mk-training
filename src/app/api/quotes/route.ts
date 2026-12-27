// 格言の配信API（quotes_port・ログイン必須）
//
// 【著作権配慮】格言本文はここでしか配らない。クライアントJSにバンドルすると
// 未ログインでもJSチャンクを直接取得すれば読めてしまうため、
// lib/quotes-data.ts はサーバー専用にしてこのAPI経由でのみ返す。
// 外部共有・SNS書き出しの口は作らない（社内閲覧のみ）。

import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/staff-profiles-server";
import { QUOTES } from "@/lib/quotes-data";
import { todayQuote } from "@/lib/quote-of-day-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const { user } = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "ログインが必要です" }, { status: 401 });
  }
  return NextResponse.json({
    quotes: QUOTES,
    // 第84便: 日本時間の0時に切り替え・管理画面の指定を優先（ホームの「今日の格言」と同じ1件）
    todayId: (await todayQuote()).quote.id,
  });
}
