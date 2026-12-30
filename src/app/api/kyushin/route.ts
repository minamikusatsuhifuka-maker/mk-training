// 第153便: 🗓️ 休診日の段取り
//   GET → { plan, contacts, canManage, me, staff? }（staff は担当だけ：決めるときの候補）
//   POST（だれでも）  { action: "wish" | "unwish", id, note? }
//   POST（担当だけ）  { action: "save", event } / { action: "delete", id } / { action: "assign", id, userIds }
// 担当＝管理者と、「🗓️ 休診日の段取り」または「📇 関係先の名簿」を任された人
import { NextResponse } from "next/server";
import type { User } from "@supabase/supabase-js";
import { requireLogin } from "@/lib/require-login";
import { serverGetContentRow, serverPutContentRow } from "@/lib/content-store-server";
import { isAdminUser } from "@/lib/admin-role";
import { isActiveAccountId, loadDelegatedItems } from "@/lib/admin-delegation-server";
import { loadGiftBook } from "@/lib/gifts-server";
import { createSupabaseAdminClient } from "@/lib/supabase-admin";
import { displayNameOf } from "@/lib/staff-profiles-server";
import { formatPersonName } from "@/lib/staff-sheet";
import { KYUSHIN_ITEM_KEY, KYUSHIN_KEY, dateLabel, newKyushinId, normalizeEvent, normalizePlan, type KyushinPlan, type PublicContact } from "@/lib/kyushin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const NO_STORE = { "Cache-Control": "no-store" };

async function canManage(user: User): Promise<boolean> {
  if (isAdminUser(user)) return true;
  if (!(await isActiveAccountId(user.id))) return false;
  const items = await loadDelegatedItems(user.id).catch(() => [] as string[]);
  return items.includes(KYUSHIN_ITEM_KEY) || items.includes("gifts");
}

const nameOf = (u: User) => formatPersonName(displayNameOf(u).replace(/@.*$/, ""));

async function loadPlan(): Promise<KyushinPlan> {
  const row = await serverGetContentRow(KYUSHIN_KEY).catch(() => null);
  return normalizePlan(row?.data ?? null);
}

async function publicContacts(): Promise<PublicContact[]> {
  const book = await loadGiftBook().catch(() => null);
  return (book?.contacts ?? [])
    .filter((c) => !c.archived)
    .map((c) => ({
      id: c.id,
      category: c.category,
      org: c.org,
      name: c.name,
      dept: c.dept,
      tel: c.tel,
      mobile: c.mobile,
      email: c.email,
      whatFor: c.whatFor,
      howToContact: c.howToContact,
      staffInCharge: c.staffInCharge ? formatPersonName(c.staffInCharge) : "",
    }))
    .sort((a, b) => (a.org || a.name).localeCompare(b.org || b.name, "ja"));
}

async function staffList(): Promise<{ userId: string; name: string }[]> {
  try {
    const admin = createSupabaseAdminClient();
    const { data } = await admin.auth.admin.listUsers({ perPage: 500 });
    return (data?.users ?? [])
      .filter((u) => !u.banned_until || new Date(u.banned_until).getTime() < Date.now())
      .map((u) => ({ userId: u.id, name: nameOf(u) }))
      .filter((s) => s.name)
      .sort((a, b) => a.name.localeCompare(b.name, "ja"));
  } catch {
    return [];
  }
}

async function notify(userIds: string[], body: string, actorId: string) {
  if (!userIds.length) return;
  try {
    const admin = createSupabaseAdminClient();
    await admin.from("portal_messages").insert(userIds.map((id) => ({ thread_key: `notify:${id}`, author_id: actorId, kind: "text", body })));
  } catch {
    /* 知らせが送れなくても、決めたことは保存されている */
  }
}

export async function GET() {
  const g = await requireLogin();
  if (g.response) return g.response;
  const manage = await canManage(g.user);
  const [plan, contacts, staff] = await Promise.all([loadPlan(), publicContacts(), manage ? staffList() : Promise.resolve(undefined)]);
  const canEditBook = manage && (isAdminUser(g.user) || (await loadDelegatedItems(g.user.id).catch(() => [] as string[])).includes("gifts"));
  return NextResponse.json({ plan, contacts, canManage: manage, canEditBook, me: { userId: g.user.id, name: nameOf(g.user) }, staff }, { headers: NO_STORE });
}

export async function POST(req: Request) {
  const g = await requireLogin();
  if (g.response) return g.response;
  const user = g.user;
  const b = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const action = typeof b?.action === "string" ? b.action : "";
  const plan = await loadPlan();
  const now = new Date().toISOString();
  const find = (id: unknown) => plan.events.find((e) => e.id === id);
  const save = async () => {
    plan.updatedAt = now;
    const ok = await serverPutContentRow(KYUSHIN_KEY, "admin", plan, user.email || user.id);
    if (!ok) return NextResponse.json({ error: "保存できませんでした" }, { status: 500, headers: NO_STORE });
    return NextResponse.json({ plan, contacts: await publicContacts(), canManage: await canManage(user) }, { headers: NO_STORE });
  };

  if (action === "wish" || action === "unwish") {
    const ev = find(b?.id);
    if (!ev) return NextResponse.json({ error: "その予定が見つかりません。読み込み直してください" }, { status: 409, headers: NO_STORE });
    ev.wishes = ev.wishes.filter((w) => w.userId !== user.id);
    if (action === "wish") ev.wishes.push({ userId: user.id, name: nameOf(user), at: now, note: typeof b?.note === "string" ? b.note.slice(0, 120) : "" });
    return save();
  }

  if (!(await canManage(user))) return NextResponse.json({ error: "担当だけができます" }, { status: 403, headers: NO_STORE });

  if (action === "save") {
    const raw = (b?.event ?? {}) as Record<string, unknown>;
    const old = typeof raw.id === "string" ? find(raw.id) : undefined;
    const ev = normalizeEvent({ ...raw, id: old?.id ?? newKyushinId(), wishes: old?.wishes ?? [], assigned: old?.assigned ?? [], createdBy: old?.createdBy ?? nameOf(user), updatedAt: now });
    if (!ev) return NextResponse.json({ error: "日付を入れてください" }, { status: 400, headers: NO_STORE });
    plan.events = old ? plan.events.map((e) => (e.id === ev.id ? ev : e)) : [...plan.events, ev];
    plan.events.sort((x, y) => (x.date + x.start).localeCompare(y.date + y.start));
    return save();
  }
  if (action === "delete") {
    const before = plan.events.length;
    plan.events = plan.events.filter((e) => e.id !== b?.id);
    if (plan.events.length === before) return NextResponse.json({ error: "その予定が見つかりません" }, { status: 409, headers: NO_STORE });
    return save();
  }
  if (action === "assign") {
    const ev = find(b?.id);
    if (!ev) return NextResponse.json({ error: "その予定が見つかりません。読み込み直してください" }, { status: 409, headers: NO_STORE });
    const ids = Array.isArray(b?.userIds) ? (b.userIds as unknown[]).filter((x): x is string => typeof x === "string").slice(0, 20) : [];
    const staff = await staffList();
    const before = new Set(ev.assigned.map((a) => a.userId));
    ev.assigned = ids.map((id) => ({ userId: id, name: staff.find((s) => s.userId === id)?.name ?? ev.wishes.find((w) => w.userId === id)?.name ?? "" }));
    ev.updatedAt = now;
    const added = ids.filter((id) => !before.has(id));
    const res = await save();
    if (res.status === 200) {
      const when = `${dateLabel(ev.date)}${ev.start ? ` ${ev.start}${ev.end ? `〜${ev.end}` : ""}` : ""}`;
      await notify(added, `🗓️ 休診日の段取り：${when}「${ev.title}」の立ち会い・出勤をお願いします。くわしくは「🧩 院内アプリ › 休診日の段取り」で見られます`, user.id);
    }
    return res;
  }
  return NextResponse.json({ error: "中身が正しくありません" }, { status: 400, headers: NO_STORE });
}
