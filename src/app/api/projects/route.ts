// 第127便: 🤝 プロジェクト（スタッフと外部のサポートメンバーが使う唯一のAPI）
//
// 守り（すべてサーバーで判定）:
// - ログイン必須。外部メンバーも通す（getSessionUserIncludingExternal）。proxy でも外部メンバーはこのAPIだけ
// - 見られるのは「参加しているプロジェクト」だけ（院長・河村＝管理者はすべて）
// - 返すのはプロジェクトの中身と、参加者の「名前・所属」だけ（メール・連絡先・人事の情報は返さない）
// - コメントは「コメント・編集」の人、やることの追加・完了・削除は「編集」の人
// - プロジェクトを作る・名前や参加者を決める・消すのは管理者だけ（外部メンバーは管理者にはならない）
import { NextResponse } from "next/server";
import { getSessionUserIncludingExternal, displayNameOf } from "@/lib/staff-profiles-server";
import { isAdminUser } from "@/lib/admin-role";
import { isExternalUser } from "@/lib/partner-role";
import { formatPersonName } from "@/lib/staff-sheet";
import { loadPeople, loadProjects, saveProjects, type PersonCard } from "@/lib/projects-server";
import { canComment, canEdit, newId, normalizeProject, permOf, type Project } from "@/lib/projects";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const NO_STORE = { "Cache-Control": "no-store" };

async function who() {
  const { user } = await getSessionUserIncludingExternal();
  if (!user) return null;
  return { user, isAdmin: isAdminUser(user), external: isExternalUser(user), name: formatPersonName(displayNameOf(user)) };
}

/** 参加者の名前だけを付けて返す（見られる人の分だけ） */
function view(p: Project, me: NonNullable<Awaited<ReturnType<typeof who>>>, people: PersonCard[]) {
  const perm = permOf(p, me.user.id, me.isAdmin);
  const card = (id: string) => people.find((x) => x.userId === id);
  return {
    ...p,
    myPerm: perm,
    members: p.members.map((m) => ({ ...m, name: card(m.userId)?.name ?? "（アカウントなし）", org: card(m.userId)?.org ?? "" })),
  };
}

export async function GET() {
  const me = await who();
  if (!me) return NextResponse.json({ error: "ログインが必要です" }, { status: 401, headers: NO_STORE });
  try {
    const [projects, people] = await Promise.all([loadProjects(), loadPeople()]);
    const visible = projects.filter((p) => permOf(p, me.user.id, me.isAdmin));
    return NextResponse.json(
      {
        me: { userId: me.user.id, name: me.name, isAdmin: me.isAdmin, external: me.external },
        projects: visible.map((p) => view(p, me, people)),
        // 参加者を選ぶための一覧は管理者だけ（名前・所属・種類だけ。検証用アカウントは院長の確かめ用に印つき）
        people: me.isAdmin ? people.filter((x) => !x.disabled) : undefined,
      },
      { headers: NO_STORE }
    );
  } catch {
    return NextResponse.json({ error: "読み込めませんでした" }, { status: 500, headers: NO_STORE });
  }
}

type Body = {
  action?: string;
  projectId?: string;
  project?: unknown;
  text?: string;
  task?: { id?: string; title?: string; owner?: string; due?: string; done?: boolean };
};

export async function POST(req: Request) {
  const me = await who();
  if (!me) return NextResponse.json({ error: "ログインが必要です" }, { status: 401, headers: NO_STORE });
  const body = (await req.json().catch(() => null)) as Body | null;
  if (!body?.action) return NextResponse.json({ error: "操作が分かりません" }, { status: 400 });
  const by = me.user.email || me.user.id;
  const now = new Date().toISOString();
  const projects = await loadProjects();
  const people = await loadPeople().catch(() => [] as PersonCard[]);

  // ── 管理者だけ：作る・直す（名前・目的・状態・期限・参加者）・消す ──
  if (body.action === "save" || body.action === "delete") {
    if (!me.isAdmin) return NextResponse.json({ error: "プロジェクトを決めるのは管理者だけです" }, { status: 403 });
    if (body.action === "delete") {
      const next = projects.filter((p) => p.id !== body.projectId);
      if (!(await saveProjects(next, by))) return NextResponse.json({ error: "消せませんでした" }, { status: 500 });
      return NextResponse.json({ ok: true });
    }
    const raw = (body.project ?? {}) as Record<string, unknown>;
    const old = projects.find((p) => p.id === raw.id);
    const merged = normalizeProject({
      ...(old ?? { tasks: [], posts: [], createdAt: now }),
      id: old?.id ?? newId("pj"),
      title: raw.title,
      purpose: raw.purpose,
      status: raw.status,
      due: raw.due,
      members: raw.members,
      updatedAt: now,
    });
    if (!merged) return NextResponse.json({ error: "名前を入れてください" }, { status: 400 });
    // 参加者は実在するアカウントだけ。種類（スタッフ／外部）はアカウントの印から決める（画面の値は信じない）
    merged.members = merged.members
      .filter((m) => people.some((x) => x.userId === m.userId))
      .map((m) => ({ ...m, kind: people.find((x) => x.userId === m.userId)?.kind ?? "staff" }));
    const next = old ? projects.map((p) => (p.id === merged.id ? merged : p)) : [...projects, merged];
    if (!(await saveProjects(next, by))) return NextResponse.json({ error: "保存できませんでした" }, { status: 500 });
    return NextResponse.json({ project: view(merged, me, people) });
  }

  // ── 参加者：コメント・やること ──
  const p = projects.find((x) => x.id === body.projectId);
  const perm = p ? permOf(p, me.user.id, me.isAdmin) : null;
  if (!p || !perm) return NextResponse.json({ error: "見つかりません" }, { status: 404 });

  if (body.action === "post") {
    if (!canComment(perm)) return NextResponse.json({ error: "コメントの権限がありません" }, { status: 403 });
    const text = (body.text ?? "").trim().slice(0, 2000);
    if (!text) return NextResponse.json({ error: "コメントを入れてください" }, { status: 400 });
    p.posts.push({ id: newId("ps"), userId: me.user.id, name: me.name, text, at: now });
  } else if (body.action === "task-add" || body.action === "task-update" || body.action === "task-delete") {
    if (!canEdit(perm)) return NextResponse.json({ error: "編集の権限がありません" }, { status: 403 });
    const t = body.task ?? {};
    if (body.action === "task-add") {
      const title = (t.title ?? "").trim().slice(0, 120);
      if (!title) return NextResponse.json({ error: "やることを入れてください" }, { status: 400 });
      p.tasks.push({ id: newId("tk"), title, owner: formatPersonName((t.owner ?? "").slice(0, 60)), due: /^\d{4}-\d{2}-\d{2}$/.test(t.due ?? "") ? t.due! : "", done: false, updatedAt: now });
    } else if (body.action === "task-update") {
      const cur = p.tasks.find((x) => x.id === t.id);
      if (!cur) return NextResponse.json({ error: "見つかりません" }, { status: 404 });
      if (typeof t.done === "boolean") cur.done = t.done;
      cur.updatedAt = now;
    } else {
      p.tasks = p.tasks.filter((x) => x.id !== t.id);
    }
  } else {
    return NextResponse.json({ error: "操作が分かりません" }, { status: 400 });
  }
  p.updatedAt = now;
  if (!(await saveProjects(projects, by))) return NextResponse.json({ error: "保存できませんでした" }, { status: 500 });
  return NextResponse.json({ project: view(p, me, people) });
}
