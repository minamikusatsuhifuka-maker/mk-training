// 第105便: 紙飛行機（スタッフどうしの短いありがとう）。ログインしたスタッフ。
//   GET            → { planes: 自分に届いたもの（新しい順）, unread, sentToday, limit, total: みんなの感謝の数 }
//   POST {to,text} → 送る（自分には送れない・140字まで・1日10通まで）
//   PATCH {id?}    → 読んだ印（id なしで全部）
// 見られるのは送った人と受け取った人だけ。管理者が中身を読む口は作らない。
import { NextResponse } from "next/server";
import { requireLogin } from "@/lib/require-login";
import { serverGetContentRow, serverPutContentRow } from "@/lib/content-store-server";
import { loadProfilesIndexServer } from "@/lib/staff-growth-roster-server";
import { jstTodayYmd } from "@/lib/library";
import { PLANES_TOTAL_KEY, PLANE_DAILY_LIMIT, PLANE_KEEP, PLANE_TEXT_MAX, inboxKey, sentKey, type Plane } from "@/lib/paper-planes";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const NO_STORE = { "Cache-Control": "no-store" };

async function inbox(uid: string): Promise<Plane[]> {
  const d = (await serverGetContentRow(inboxKey(uid)))?.data as { planes?: Plane[] } | null;
  return Array.isArray(d?.planes) ? d!.planes : [];
}
// 第109便: 感謝の花は月ごと。月が替わると今月の分は「押し花」（history）に移り、また0から咲く
type Totals = { ym: string; total: number; history: Record<string, number> };
const thisYm = () => jstTodayYmd().slice(0, 7);
async function loadTotals(): Promise<Totals> {
  const d = (await serverGetContentRow(PLANES_TOTAL_KEY))?.data as Partial<Totals> | null;
  const history = d?.history && typeof d.history === "object" ? { ...d.history } : {};
  const ym = typeof d?.ym === "string" ? d.ym : thisYm();
  let total = typeof d?.total === "number" ? d.total : 0;
  if (ym !== thisYm()) {
    if (total > 0) history[ym] = total;
    total = 0;
  }
  return { ym: thisYm(), total, history };
}

async function sentToday(uid: string): Promise<number> {
  const d = (await serverGetContentRow(sentKey(uid)))?.data as { day?: string; n?: number } | null;
  return d?.day === jstTodayYmd() ? (d.n ?? 0) : 0;
}

export async function GET() {
  const g = await requireLogin();
  if (g.response) return g.response;
  const planes = await inbox(g.user.id);
  const t = await loadTotals();
  const mine = planes.filter((p) => p.at.slice(0, 7) === thisYm() || new Date(p.at).toLocaleDateString("sv-SE", { timeZone: "Asia/Tokyo" }).slice(0, 7) === thisYm()).length;
  return NextResponse.json({ planes, unread: planes.filter((p) => !p.read).length, sentToday: await sentToday(g.user.id), limit: PLANE_DAILY_LIMIT, total: t.total, history: t.history, mine }, { headers: NO_STORE });
}

export async function POST(req: Request) {
  const g = await requireLogin();
  if (g.response) return g.response;
  const b = (await req.json().catch(() => null)) as { to?: string; text?: string } | null;
  const to = typeof b?.to === "string" ? b.to : "";
  const text = (b?.text ?? "").trim().slice(0, PLANE_TEXT_MAX);
  if (!to || to === g.user.id) return NextResponse.json({ error: "送る相手を選んでください" }, { status: 400 });
  if (!text) return NextResponse.json({ error: "ひとことを書いてください" }, { status: 400 });
  const names = await loadProfilesIndexServer();
  if (!names.some((n) => n.userId === to)) return NextResponse.json({ error: "相手が見つかりません" }, { status: 404 });
  const n = await sentToday(g.user.id);
  if (n >= PLANE_DAILY_LIMIT) return NextResponse.json({ error: `今日はもう${PLANE_DAILY_LIMIT}通送りました。また明日ね` }, { status: 429 });
  const me = names.find((x) => x.userId === g.user.id)?.name || "スタッフ";
  const plane: Plane = { id: `p-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, fromId: g.user.id, fromName: me, text, at: new Date().toISOString(), read: false };
  const list = [plane, ...(await inbox(to))].slice(0, PLANE_KEEP);
  if (!(await serverPutContentRow(inboxKey(to), "portal", { planes: list }, "paper-planes"))) return NextResponse.json({ error: "送れませんでした" }, { status: 500 });
  await serverPutContentRow(sentKey(g.user.id), "portal", { day: jstTodayYmd(), n: n + 1 }, "paper-planes");
  // みんなの感謝の数（だれが・だれに・中身は残さない）
  const t = await loadTotals();
  await serverPutContentRow(PLANES_TOTAL_KEY, "portal", { ym: t.ym, total: t.total + 1, history: t.history }, "paper-planes");
  return NextResponse.json({ ok: true }, { headers: NO_STORE });
}

export async function PATCH(req: Request) {
  const g = await requireLogin();
  if (g.response) return g.response;
  const b = (await req.json().catch(() => null)) as { id?: string } | null;
  const list = (await inbox(g.user.id)).map((p) => (!b?.id || p.id === b.id ? { ...p, read: true } : p));
  await serverPutContentRow(inboxKey(g.user.id), "portal", { planes: list }, "paper-planes");
  return NextResponse.json({ ok: true }, { headers: NO_STORE });
}
