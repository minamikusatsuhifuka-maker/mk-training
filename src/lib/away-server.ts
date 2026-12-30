// 第161便: 「いま休んでいる人」を1か所で決める（院長の決定 2026-12-30）
// 名簿の在籍状況（📇 連絡先の「在籍区分」＝産休・育休／休職／退職。出産予定日などから自動でも変わる）と、
// 人事手続き（産休・育休・休職の期間）のどちらかで「休み中」なら休み中。復職したら区分を「在籍」に戻すだけで全部に反映。
// 休み中の人は：休診日の出勤希望・日報・当番・タスク・提出物・出欠などの「対象」と「未回答・未提出」の数から外す。
// 名簿・過去の記録・ポートフォリオはそのまま（消さない・隠さない）。
import { createSupabaseAdminClient } from "./supabase-admin";
import { fetchAllStaffContacts } from "./staff-contacts-server";
import { loadHrLeaveUserIds, loadLeaveStatusMap } from "./staff-file-server";
import { normalizePersonName } from "./staff-sheet";
import { loadStaffRegistry } from "./staff-registry-server";

export type AwayKind = "maternity" | "leave" | "left" | "excluded";
export type Away = { kind: AwayKind; label: string };
export type AwayInfo = { byId: Map<string, Away>; byName: Map<string, Away> };

const LABEL: Record<AwayKind, string> = { maternity: "産休・育休中", leave: "休職中", left: "退職", excluded: "業務の対象外" };

let cache: { at: number; info: AwayInfo } | null = null;
const TTL = 60_000;

export async function loadAwayInfo(admin = createSupabaseAdminClient()): Promise<AwayInfo> {
  if (cache && Date.now() - cache.at < TTL) return cache.info;
  const byId = new Map<string, Away>();
  const byName = new Map<string, Away>();
  const [contacts, hr, tracked, registry] = await Promise.all([
    fetchAllStaffContacts(admin)
      .then((r) => r.contacts)
      .catch(() => []),
    loadLeaveStatusMap(admin).catch(() => new Map<string, { employment: "maternity" | "leave"; label: string }>()),
    loadHrLeaveUserIds(admin),
    loadStaffRegistry().catch(() => ({ sites: [], items: [] })),
  ]);
  const nameOfId = new Map<string, string>();
  for (const c of contacts) {
    if (c.userId) nameOfId.set(c.userId, c.name);
    if (c.employment === "active") continue;
    // 第162便: 人事手続きに産休・育休・休職の期間がある人は、期間が正本（復職日を過ぎたら区分が残っていても対象に戻る）。退職は区分のまま
    if (c.employment !== "left" && c.userId && tracked.has(c.userId)) continue;
    const a: Away = { kind: c.employment, label: LABEL[c.employment] };
    if (c.userId) byId.set(c.userId, a);
    byName.set(normalizePersonName(c.name), a);
  }
  // 人事手続きの期間（いま休み中）は、区分が「在籍」のままでも休み中（退職はそのまま退職）
  for (const [uid, st] of hr) {
    if (byId.get(uid)?.kind === "left") continue;
    const a: Away = { kind: st.employment, label: st.label };
    byId.set(uid, a);
    const nm = nameOfId.get(uid);
    if (nm) byName.set(normalizePersonName(nm), a);
  }
  // 第164便: 管理画面で人ごとに「業務の対象外」にした人（休み中の判定のほうを先に出す）
  for (const it of registry.items) {
    if (it.workTarget !== false) continue;
    const a: Away = { kind: "excluded", label: LABEL.excluded };
    if (it.key.startsWith("u:")) {
      const uid = it.key.slice(2);
      if (!byId.has(uid)) byId.set(uid, a);
    }
    const nk = normalizePersonName(it.name);
    if (!byName.has(nk)) byName.set(nk, a);
  }
  const info = { byId, byName };
  cache = { at: Date.now(), info };
  return info;
}

/** userId で休み中か */
export async function loadAwayMap(admin = createSupabaseAdminClient()): Promise<Map<string, Away>> {
  return (await loadAwayInfo(admin)).byId;
}

/** 名前（タスクの担当・当番の順番など、名前で持っている機能）で休み中か */
export function awayByName(info: AwayInfo, name: string): Away | undefined {
  return info.byName.get(normalizePersonName(name));
}
