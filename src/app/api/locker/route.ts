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
import { applyLocker, drawLocker, LOCKER_FEATURE, LOCKER_ITEM_KEY, LOCKER_KEY, lockerFromOld, newLId, normalizeLockerPlan, normalizePlace, type LockerPlan } from "@/lib/locker";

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
  // スタッフには、募集ごとに自分の希望と、マスごとの希望の数だけ（ほかの人の希望の中身は見せない）
  const forStaff = (pl: LockerPlan): LockerPlan => ({
    ...pl,
    importLog: [],
    campaigns: pl.campaigns.map((c) => ({ ...c, wishList: c.wishList.filter((w) => w.uid === g.user.id), wishes: c.wishList.length || c.wishes })),
  });
  return NextResponse.json({ plan: manage ? plan : forStaff(plan), roster: roster.map((p) => ({ id: p.id, name: p.name, away: p.away ? "お休み中" : "" })), me: g.user.id, canManage: manage }, { headers: NO_STORE });
}

export async function POST(req: Request) {
  const g = await requireLogin();
  if (g.response) return g.response;
  const manage = await canManage(g.user);
  if (!manage && !isTestSeedUser(g.user) && !serverFeatureEnabled(LOCKER_FEATURE)) return bad("Not Found", 404);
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

  // ── 第175便: 場所の移動の募集（希望はだれでも・担当は代わりに出せる）
  const camp = plan.campaigns.find((c) => c.id === b.campaignId);
  if (action === "wish" || action === "unwish") {
    if (!camp || camp.status !== "open") return bad("受付中の募集ではありません");
    if (camp.deadline && camp.deadline < now && !manage) return bad("しめきりを過ぎました");
    const uid = manage && typeof b.uid === "string" && b.uid ? b.uid : g.user.id;
    if (uid !== g.user.id && !roster.some((p) => p.id === uid)) return bad("名簿にいない人です");
    const placeId = String(b.placeId ?? "");
    const place = plan.places.find((p) => p.id === placeId);
    if (!place) return bad("置き場が見つかりません");
    camp.wishList = camp.wishList.filter((w) => !(w.uid === uid && w.placeId === placeId));
    if (action === "wish") {
      const ids = (Array.isArray(b.cellIds) ? b.cellIds : []).map(String).filter((id, i, a) => a.indexOf(id) === i && camp.targetCellIds.includes(id) && place.cells.some((c) => c.id === id && c.enabled && c.holder !== uid)).slice(0, 3);
      if (!ids.length) return bad("希望のマスを1つ以上えらんでください");
      camp.wishList.push({ uid, placeId, cellIds: ids, at: now, proxyBy: uid === g.user.id ? "" : g.user.id });
    }
    return save();
  }
  if (!manage) return bad("この操作は担当だけができます", 403);
  if (action === "campaignSave") {
    const raw = (b.campaign ?? {}) as Record<string, unknown>;
    const title = String(raw.title ?? "").trim().slice(0, 120);
    if (!title) return bad("募集の名前を入れてください");
    const allCells = new Set(plan.places.flatMap((p) => p.cells.map((c) => c.id)));
    const targets = (Array.isArray(raw.targetCellIds) ? raw.targetCellIds : []).map(String).filter((id) => allCells.has(id));
    if (!targets.length) return bad("希望を出せるマスを1つ以上えらんでください");
    const cur = plan.campaigns.find((c) => c.id === raw.id);
    if (cur && cur.status !== "open") return bad("受付中の募集だけ直せます");
    const next = { ...(cur ?? { id: newLId("k"), status: "open", wishList: [], result: null, appliedAt: "", wishes: 0, moved: [], legacyId: "" }), title, note: String(raw.note ?? "").slice(0, 1000), deadline: String(raw.deadline ?? "").slice(0, 40), chain: raw.chain !== false, targetCellIds: targets };
    plan.campaigns = cur ? plan.campaigns.map((c) => (c.id === cur.id ? next : c)) : [next, ...plan.campaigns];
    return save({ campaignId: next.id });
  }
  if (!camp && ["draw", "apply", "redo", "cancel", "restore"].includes(action)) return bad("募集が見つかりません");
  if (camp && action === "draw") {
    if (camp.status !== "open") return bad("受付中の募集だけ抽選できます");
    const seed = `${camp.id}-${now}`;
    camp.result = { seed, at: now, assign: drawLocker(plan, camp, seed) };
    camp.status = "drawn"; // 反映は、結果を確かめてから
    return save();
  }
  if (camp && action === "redo") {
    if (camp.status !== "drawn") return bad("抽選ずみの募集だけやり直せます");
    camp.result = null;
    camp.status = "open"; // 希望はそのまま
    return save();
  }
  if (camp && action === "apply") {
    if (camp.status !== "drawn" || !camp.result) return bad("抽選ずみの募集だけ反映できます");
    const n = applyLocker(plan, camp.result.assign);
    camp.status = "applied";
    camp.appliedAt = now;
    plan.importLog = [{ at: now, by: myName, summary: `「${camp.title}」の抽選結果を反映（${n}人が移動）` }, ...plan.importLog].slice(0, 50);
    return save();
  }
  if (camp && action === "cancel") {
    if (camp.status === "applied") return bad("反映ずみの募集はとりやめにできません");
    camp.status = "cancelled"; // 希望は消さない
    return save();
  }
  if (camp && action === "restore") {
    if (camp.status !== "cancelled") return bad("とりやめた募集だけ戻せます");
    camp.status = camp.result ? "drawn" : "open";
    return save();
  }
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
