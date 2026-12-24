// 第41便: タスクを直したときの知らせ（画面に出る知らせ・全体と個人）
//   POST { action, taskId, taskTitle, detail? } → 「全体」に1件、担当の人（直した人を除く）に1件ずつ
// 知らせは portal_messages に thread_key 'notify:all' / 'notify:<userId>' で入れる（連絡の一覧には出ない）。
// 担当の人は、サーバーがタスクの本体（content_store staff_tasks）から読む（画面から送られた名前は使わない）。
import { NextResponse } from "next/server";
import { NO_STORE, authorizeMessages, isMissingTable } from "@/lib/messages-api-server";
import { serverGetContentRow } from "@/lib/content-store-server";
import { STAFF_TASKS_KEY, assigneesOf, type StaffTask } from "@/lib/staff-tasks";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const VERB: Record<string, string> = {
  create: "つくりました",
  update: "直しました",
  status: "の状態を変えました",
  delete: "を消しました",
  archive: "を片づけました",
  restore: "を戻しました",
};

export async function POST(req: Request) {
  const c = await authorizeMessages();
  if (c.response) return c.response;
  const { user, db, members } = c.ctx;
  const body = (await req.json().catch(() => null)) as { action?: unknown; taskId?: unknown; taskTitle?: unknown; detail?: unknown } | null;
  const action = typeof body?.action === "string" && VERB[body.action] ? body.action : "";
  const taskId = typeof body?.taskId === "string" ? body.taskId : "";
  const title = typeof body?.taskTitle === "string" ? body.taskTitle.slice(0, 80) : "";
  const detail = typeof body?.detail === "string" ? body.detail.slice(0, 160) : "";
  if (!action || !title) return NextResponse.json({ error: "中身がありません" }, { status: 400, headers: NO_STORE });

  const me = members.find((m) => m.userId === user.id)?.name || "だれか";
  const verb = VERB[action];
  const line = action === "create" || action === "update" ? `タスク「${title}」を${verb}` : `タスク「${title}」${verb}`;
  const text = `📋 ${me}さんが${line}${detail ? `（${detail}）` : ""}`;

  // 担当の人（名前 → userId）。消したタスクは本体に無いので、全体だけ
  const row = await serverGetContentRow(STAFF_TASKS_KEY).catch(() => null);
  const tasks = (Array.isArray(row?.data) ? row!.data : []) as StaffTask[];
  const task = tasks.find((t) => t && t.id === taskId);
  const names = task ? assigneesOf(task) : [];
  const targets = Array.from(new Set(members.filter((m) => names.includes(m.name) && m.userId !== user.id).map((m) => m.userId)));

  const rows = [
    { thread_key: "notify:all", author_id: user.id, kind: "text", body: text },
    ...targets.map((uid) => ({ thread_key: `notify:${uid}`, author_id: user.id, kind: "text", body: `👤 あなたが担当の${text.slice(2)}` })),
  ];
  const { error } = await db.from("portal_messages").insert(rows);
  if (isMissingTable(error)) return NextResponse.json({ ok: false, tableMissing: true }, { headers: NO_STORE });
  if (error) return NextResponse.json({ error: "知らせを送れませんでした" }, { status: 500, headers: NO_STORE });
  return NextResponse.json({ ok: true, personal: targets.length }, { headers: NO_STORE });
}
