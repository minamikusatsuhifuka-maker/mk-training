// 第169便: 🔐 ロッカー・下駄箱（旧院内アプリの統合・第1段）
//   GET → { plan, roster, me, canManage }（置き場の地図と、だれが使っているか。名簿の名前だけ）
//   POST（担当）placeSave / placeMove / cellSave / importPreview / importApply
// 担当＝管理者と「ロッカー・下駄箱」を任された人。スイッチ locker がOFFの間は、担当と検証用アカウントだけ（ほかは404）
import { NextResponse } from "next/server";
import type { User } from "@supabase/supabase-js";
import { requireLogin } from "@/lib/require-login";
import { serverGetContentRow, serverPutContentRow } from "@/lib/content-store-server";
import { isAdminUser } from "@/lib/admin-role";
import { isActiveAccountId, loadDelegatedItems } from "@/lib/admin-delegation-server";
import { serverFeatureEnabled } from "@/lib/staff-growth-server";
import { isTestSeedUser } from "@/lib/test-seed";
import { loadPortalRoster } from "@/lib/portal-roster-server";
import { legacyPersonMap, readLegacyAll } from "@/lib/legacy-import";
import { LOCKER_FEATURE, LOCKER_ITEM_KEY, LOCKER_KEY, lockerFromOld, newLId, normalizeLockerPlan, normalizePlace, type LockerPlan } from "@/lib/locker";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const NO_STORE = { "Cache-Control": "no-store" };
const bad = (error: string, status = 400) => NextResponse.json({ error }, { status, headers: NO_STORE });

async function canManage(user: User) {
  if (isAdminUser(user)) return true;
  if (!(await isActiveAccountId(user.id))) return false;
  return (await loadDelegatedItems(user.id).catch(() => [] as string[])).includes(LOCKER_ITEM_KEY);
}
async function canView(user: User, manage: boolean) {
  return manage || isTestSeedUser(user) || serverFeatureEnabled(LOCKER_FEATURE);
}
async function loadPlan(): Promise<LockerPlan> {
  return normalizeLockerPlan((await serverGetContentRow(LOCKER_KEY).catch(() => null))?.data ?? null);
}

export async function GET() {
  const g = await requireLogin();
  if (g.response) return g.response;
  const manage = await canManage(g.user);
  if (!(await canView(g.user, manage))) return bad("Not Found", 404);
  const [plan, roster] = await Promise.all([loadPlan(), loadPortalRoster(g.user)]);
  return NextResponse.json({ plan: manage ? plan : { ...plan, importLog: [] }, roster: roster.map((p) => ({ id: p.id, name: p.name, away: p.away ? "お休み中" : "" })), me: g.user.id, canManage: manage }, { headers: NO_STORE });
}

export async function POST(req: Request) {
  const g = await requireLogin();
  if (g.response) return g.response;
  const manage = await canManage(g.user);
  if (!manage) return bad("この操作は担当だけができます", 403);
  const b = ((await req.json().catch(() => null)) ?? {}) as Record<string, unknown>;
  const action = typeof b.action === "string" ? b.action : "";
  const now = new Date().toISOString();
  const [plan, roster] = await Promise.all([loadPlan(), loadPortalRoster(g.user)]);
  const myName = roster.find((p) => p.id === g.user.id)?.name ?? (g.user.email || "担当");
  const save = async (extra: Record<string, unknown> = {}) => {
    plan.updatedAt = now;
    if (!(await serverPutContentRow(LOCKER_KEY, "admin", plan, g.user.email || g.user.id))) return bad("保存できませんでした", 500);
    return NextResponse.json({ ok: true, plan, ...extra }, { headers: NO_STORE });
  };

  if (action === "placeSave") {
    const raw = (b.place ?? {}) as Record<string, unknown>;
    const old = plan.places.find((p) => p.id === raw.id);
    const next = normalizePlace({ ...(old ?? {}), name: raw.name, cols: raw.cols, rows: raw.rows, id: old?.id ?? newLId("p"), order: old?.order ?? plan.places.length, cells: old?.cells ?? [] });
    if (!next) return bad("置き場の名前を入れてください");
    // 小さくすると消えるマスに、使っている人がいたら止める（記録を消さない）
    const lost = (old?.cells ?? []).filter((c) => (c.row >= next.rows || c.col >= next.cols) && c.holder);
    if (lost.length) return bad(`小さくすると、使っている人のいるマス（${lost.map((c) => c.label || `${c.row + 1}段${c.col + 1}列`).join("・")}）が消えます。先にそのマスを空けてください`);
    plan.places = old ? plan.places.map((p) => (p.id === old.id ? next : p)) : [...plan.places, next];
    return save();
  }
  if (action === "cellSave") {
    const p = plan.places.find((x) => x.id === b.placeId);
    const c = p?.cells.find((x) => x.id === b.cellId);
    if (!p || !c) return bad("マスが見つかりません");
    const holder = typeof b.holder === "string" ? b.holder : c.holder;
    if (holder && !holder.startsWith("n:") && !roster.some((x) => x.id === holder)) return bad("名簿にいない人です");
    c.holder = holder;
    if (typeof b.label === "string") c.label = b.label.slice(0, 20);
    if (typeof b.enabled === "boolean") c.enabled = b.enabled;
    if (typeof b.note === "string") c.note = b.note.slice(0, 200);
    return save();
  }
  if (action === "importPreview" || action === "importApply") {
    let all;
    try {
      all = readLegacyAll(b.data, ["locker_places", "locker_cells"]);
    } catch (e) {
      return bad(e instanceof Error ? e.message : "読めませんでした");
    }
    const mapping = (b.mapping ?? {}) as Record<string, string>;
    const pm = legacyPersonMap(all, roster);
    const conv = lockerFromOld(all, (id) => pm.personOf(id, mapping));
    const preview = {
      places: conv.places.map((p) => ({ legacyId: p.legacyId, name: p.name, cols: p.cols, rows: p.rows, used: p.cells.filter((c) => c.holder).length, off: p.cells.filter((c) => !c.enabled).length, exists: plan.places.some((x) => x.legacyId === p.legacyId) })),
      campaigns: conv.campaigns.length,
      unknown: [...pm.unknown].map(([oldId, name]) => ({ oldId, name })),
      // 第174便: 取り込み済みの置き場との差分（使う人・番号・使う／使わないが変わったマス）
      diff: conv.places.flatMap((p) => {
        const cur = plan.places.find((x) => x.legacyId === p.legacyId);
        if (!cur) return [];
        return p.cells.filter((c) => {
          const m = cur.cells.find((x) => x.id === c.id);
          return !m || m.holder !== c.holder || m.label !== c.label || m.enabled !== c.enabled;
        }).map((c) => `${p.name} ${c.label || `${c.row + 1}段${c.col + 1}列`}`);
      }),
    };
    if (action === "importPreview") return NextResponse.json({ ok: true, preview }, { headers: NO_STORE });
    let added = 0;
    let changed = 0;
    for (const p of conv.places) {
      const cur = plan.places.find((x) => x.legacyId === p.legacyId);
      if (cur) {
        // 取り込み済み：旧アプリのマス（同じ id）に合わせる。ポータルで足したマスは残す
        for (const c of p.cells) {
          const i = cur.cells.findIndex((x) => x.id === c.id);
          if (i < 0) {
            if (c.row < cur.rows && c.col < cur.cols && !cur.cells.some((x) => x.row === c.row && x.col === c.col && (x.holder || x.label))) {
              cur.cells = cur.cells.filter((x) => !(x.row === c.row && x.col === c.col));
              cur.cells.push(c);
              changed++;
            }
          } else if (cur.cells[i].holder !== c.holder || cur.cells[i].label !== c.label || cur.cells[i].enabled !== c.enabled) {
            cur.cells[i] = { ...cur.cells[i], holder: c.holder, label: c.label, enabled: c.enabled, note: c.note || cur.cells[i].note };
            changed++;
          }
        }
        continue;
      }
      plan.places.push({ ...p, order: plan.places.length });
      added++;
    }
    for (const c of conv.campaigns) if (!plan.campaigns.some((x) => x.legacyId === c.legacyId)) plan.campaigns.push(c);
    plan.importLog = [{ at: now, by: myName, summary: `旧アプリから置き場 ${added}か所・変わったマス ${changed}・募集の記録 ${conv.campaigns.length}件` }, ...plan.importLog].slice(0, 50);
    preview.places = preview.places.map((x) => ({ ...x, exists: plan.places.some((p) => p.legacyId === x.legacyId) }));
    preview.diff = [];
    return save({ preview });
  }
  return bad("中身が正しくありません");
}
