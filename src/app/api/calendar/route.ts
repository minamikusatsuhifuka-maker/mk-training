// 院内カレンダーAPI（指示書114・機能ID calendar）
// - GET のみ。閲覧はログイン済みスタッフのみ（getSessionUser・未ログイン401）。
// - env 3点のいずれか未設定 → 503。Google API 失敗 → 502。
//   詳細（detail）はサーバー側 isAdminUser 判定で管理者にのみ含める。
//   変数名は秘密ではないが、鍵の値・トークンは絶対に応答・ログへ出さない。
// - 243: 院長の予定（directorEvents・時刻と題名だけ）も一緒に返す。スイッチ「院長の予定を院内カレンダーに出す」が
//   OFFの間は院長と検証用アカウントにだけ。院長のカレンダーが読めなくても、院内の予定はふつうに返す（院長の予定だけ無し）。
// - 認証付き応答のため Cache-Control: no-store（キャッシュは lib 側の module スコープのみ）。

import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/staff-profiles-server";
import { isAdminUser } from "@/lib/admin-role";
import { isTestSeedUser } from "@/lib/test-seed";
import { serverFeatureEnabled } from "@/lib/staff-growth-server";
import { jstTodayYmd } from "@/lib/library";
import { clinicCalendarRange, parseFetchRange } from "@/lib/calendar-views";
import { serverGetContentRow } from "@/lib/content-store-server";
import { DEFAULT_HOME_CALENDAR_WORDS, HOME_CALENDAR_WORDS_KEY, matchesWords, normalizeWords } from "@/lib/home-calendar-words";
import {
  loadCalendarConfig,
  loadDirectorCalendarId,
  fetchCalendarEvents,
  fetchDirectorEvents,
  GoogleApiError,
  DIRECTOR_CALENDAR_ENV_VAR,
  type CalendarConfig,
  type DirectorEvent,
} from "@/lib/google-calendar";

/** 243: 院長の予定。見せない人・未設定・読めないときは events を返さない（院内の予定には影響させない） */
async function directorPart(
  config: CalendarConfig,
  user: Parameters<typeof isAdminUser>[0],
  admin: boolean,
  range: { from: string; to: string }
): Promise<{ events?: DirectorEvent[]; detail?: string }> {
  if (!admin && !isTestSeedUser(user) && !(await serverFeatureEnabled("director_calendar"))) return {};
  const calendarId = loadDirectorCalendarId();
  if (!calendarId) return admin ? { detail: `未設定の環境変数: ${DIRECTOR_CALENDAR_ENV_VAR}` } : {};
  try {
    return { events: await fetchDirectorEvents(config, calendarId, range) };
  } catch (e) {
    return admin ? { detail: e instanceof Error ? e.message : "不明なエラー" } : {};
  }
}

export const runtime = "nodejs";
export const maxDuration = 60;

const NO_STORE = { "Cache-Control": "no-store" };

// 260: ?from=YYYY-MM-DD&to=YYYY-MM-DD で、表示している月（週）の分だけ読む（今月の前後12か月・4か月以内）。
//      無い・範囲の外は今までどおり 先月1日〜翌々月末。
export async function GET(req: Request) {
  const { user } = await getSessionUser();
  if (!user) {
    return NextResponse.json(
      { error: "ログインが必要です" },
      { status: 401, headers: NO_STORE }
    );
  }
  const admin = isAdminUser(user);

  const { config, missing } = loadCalendarConfig();
  if (!config) {
    return NextResponse.json(
      {
        error: "not_configured",
        ...(admin
          ? { detail: `未設定の環境変数: ${missing.join(", ")}` }
          : {}),
      },
      { status: 503, headers: NO_STORE }
    );
  }

  const today = jstTodayYmd();
  const url = new URL(req.url);
  const range = parseFetchRange(url.searchParams.get("from"), url.searchParams.get("to"), today) ?? clinicCalendarRange(today);

  try {
    let events = await fetchCalendarEvents(config, range);
    // 第35便: ?home=1 はみんなのホームの「今日の予定」用。院長が決めた言葉が入る予定だけ（院内・アチーブメント・経営）。
    //   院長の予定（directorEvents）はホームでは使わないので返さない
    if (url.searchParams.get("home") === "1") {
      const row = await serverGetContentRow(HOME_CALENDAR_WORDS_KEY).catch(() => null);
      const saved = normalizeWords((row?.data as { words?: unknown } | null)?.words);
      const words = saved.length ? saved : DEFAULT_HOME_CALENDAR_WORDS;
      events = events.filter((e) => matchesWords(`${e.title} ${e.location}`, words));
      return NextResponse.json({ events, range }, { headers: NO_STORE });
    }
    const director = await directorPart(config, user, admin, range);
    return NextResponse.json(
      {
        events,
        range,
        ...(director.events ? { directorEvents: director.events } : {}),
        ...(director.detail ? { directorDetail: director.detail } : {}),
      },
      { headers: NO_STORE }
    );
  } catch (e) {
    const detail =
      e instanceof GoogleApiError
        ? e.message
        : e instanceof Error
          ? e.message
          : "不明なエラー";
    return NextResponse.json(
      { error: "unavailable", ...(admin ? { detail } : {}) },
      { status: 502, headers: NO_STORE }
    );
  }
}
