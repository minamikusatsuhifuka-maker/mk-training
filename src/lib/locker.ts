// 第169便: 🔐 ロッカー・下駄箱 — 旧院内アプリ「ロッカー・下駄箱」をポータルへ統合（第1段：置き場と区画の地図・だれが使っているか・管理画面で編集・旧アプリから取り込み）
// 第2段：場所の移動の希望の募集と抽選（旧アプリの玉突き抽選）
// 保存先：content_store の locker_plan（サーバー専用。読み書きは /api/locker だけ）
export const LOCKER_KEY = "locker_plan";
export const LOCKER_ITEM_KEY = "locker";
export const LOCKER_FEATURE = "locker";

export type LockerCell = { id: string; row: number; col: number; label: string; enabled: boolean; holder: string; note: string };
export type LockerPlace = { id: string; name: string; cols: number; rows: number; order: number; cells: LockerCell[]; legacyId: string };
export type LockerCampaign = { id: string; title: string; deadline: string; status: string; wishes: number; moved: { uid: string; from: string; to: string }[]; legacyId: string };
export type LockerPlan = { places: LockerPlace[]; campaigns: LockerCampaign[]; importLog: { at: string; by: string; summary: string }[]; updatedAt: string };

const s = (v: unknown, max = 300) => (typeof v === "string" ? v.slice(0, max) : "");
const n = (v: unknown, lo: number, hi: number, d: number) => {
  const x = Math.floor(Number(v));
  return Number.isFinite(x) ? Math.min(hi, Math.max(lo, x)) : d;
};
export const newLId = (p = "l") => `${p}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

export function normalizePlace(v: unknown): LockerPlace | null {
  const o = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  const name = s(o.name, 60).trim();
  if (!name) return null;
  const cols = n(o.cols, 1, 20, 6);
  const rows = n(o.rows, 1, 20, 3);
  const cells = (Array.isArray(o.cells) ? o.cells : [])
    .map((c) => {
      const x = (c ?? {}) as Record<string, unknown>;
      return { id: s(x.id, 80) || newLId("c"), row: n(x.row, 0, 19, 0), col: n(x.col, 0, 19, 0), label: s(x.label, 20), enabled: x.enabled !== false, holder: s(x.holder, 120), note: s(x.note, 200) };
    })
    .filter((c) => c.row < rows && c.col < cols);
  // 足りないマスを足す（地図はいつも列×段がそろう）
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) if (!cells.some((x) => x.row === r && x.col === c)) cells.push({ id: newLId("c"), row: r, col: c, label: "", enabled: true, holder: "", note: "" });
  cells.sort((a, b) => a.row - b.row || a.col - b.col);
  return { id: s(o.id, 80) || newLId("p"), name, cols, rows, order: n(o.order, 0, 999, 0), cells, legacyId: s(o.legacyId, 80) };
}

export function normalizeLockerPlan(v: unknown): LockerPlan {
  const o = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  return {
    places: (Array.isArray(o.places) ? o.places : []).map(normalizePlace).filter((p): p is LockerPlace => !!p).sort((a, b) => a.order - b.order),
    campaigns: (Array.isArray(o.campaigns) ? o.campaigns : []).map((c) => {
      const x = (c ?? {}) as Record<string, unknown>;
      return {
        id: s(x.id, 80) || newLId("k"),
        title: s(x.title, 120),
        deadline: s(x.deadline, 40),
        status: s(x.status, 20),
        wishes: Number(x.wishes) || 0,
        moved: (Array.isArray(x.moved) ? x.moved : []).map((m) => {
          const y = (m ?? {}) as Record<string, unknown>;
          return { uid: s(y.uid, 120), from: s(y.from, 80), to: s(y.to, 80) };
        }),
        legacyId: s(x.legacyId, 80),
      };
    }),
    importLog: (Array.isArray(o.importLog) ? o.importLog : []).map((l) => {
      const x = (l ?? {}) as Record<string, unknown>;
      return { at: s(x.at, 40), by: s(x.by, 120), summary: s(x.summary, 500) };
    }).slice(0, 50),
    updatedAt: s(o.updatedAt, 40),
  };
}

export const cellName = (p: LockerPlace, c: LockerCell) => `${p.name} ${c.label || `${c.row + 1}段${c.col + 1}列`}`;

/** 旧アプリの全データ（表ごとの配列）から、置き場・区画・募集の記録を作る。人は旧名簿の id → 名前 → ポータルの名簿 */
export function lockerFromOld(all: Record<string, unknown>, personOf: (oldStaffId: string) => string): LockerPlan {
  const places = ((all.locker_places as Record<string, unknown>[]) ?? []).map((p) => ({ ...p }));
  const cells = (all.locker_cells as Record<string, unknown>[]) ?? [];
  const out: LockerPlace[] = [];
  for (const p of places) {
    const place = normalizePlace({
      id: newLId("p"),
      name: p.name,
      cols: p.col_count,
      rows: p.row_count,
      order: p.sort_order,
      legacyId: p.id,
      cells: cells
        .filter((c) => c.place_id === p.id)
        .map((c) => ({ id: String(c.id), row: c.row_no, col: c.col_no, label: c.label ?? "", enabled: c.enabled !== false, holder: c.holder_staff_id ? personOf(String(c.holder_staff_id)) : "", note: c.note ?? "" })),
    });
    if (place) out.push(place);
  }
  const wishes = (all.locker_wishes as Record<string, unknown>[]) ?? [];
  const draws = (all.locker_draws as Record<string, unknown>[]) ?? [];
  const assigns = (all.locker_assignments as Record<string, unknown>[]) ?? [];
  const campaigns: LockerCampaign[] = ((all.locker_campaigns as Record<string, unknown>[]) ?? []).map((c) => {
    const d = draws.find((x) => x.campaign_id === c.id);
    return {
      id: newLId("k"),
      title: String(c.title ?? ""),
      deadline: String(c.deadline ?? ""),
      status: String(c.status ?? ""),
      wishes: wishes.filter((w) => w.campaign_id === c.id).length,
      moved: d ? assigns.filter((a) => a.draw_id === d.id).map((a) => ({ uid: personOf(String(a.staff_id)), from: ((a.from_cell_ids as string[]) ?? []).join(","), to: String(a.cell_id) })) : [],
      legacyId: String(c.id),
    };
  });
  return { places: out, campaigns, importLog: [], updatedAt: "" };
}
