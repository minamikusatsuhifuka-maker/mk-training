// 第11便: 資格・事務長代行のメモ/面談資料のサーバー共通部（サーバー専用）
//
// 見られる人:
//   資格           … 院長（管理者）。書くのも管理者
//   事務長代行の記録 … 管理者＋院長が指名した「事務長代行」。代行は**この記録だけ**を読み書きでき、
//                     ポートフォリオのほかの中身（目標・1on1・採用資料など）は見えない
// 非許可・未ログインには 404（存在秘匿）。保存先は clinic_hiring_docs ＋ 非公開バケット hiring-docs。

import { createSupabaseAdminClient } from "./supabase-admin";
import { getSessionUser } from "./staff-profiles-server";
import { isAdminUser } from "./admin-role";
import { isActiveAccountId } from "./admin-delegation-server";
import { loadMenuAllowedUserIds } from "./menu-access-server";
import { MENU_STAFF_DEPUTY } from "./menu-access";
import { signBucketPaths } from "./storage-signed";
import { HIRING_BUCKET, HIRING_TABLE, newHiringId } from "./hiring-docs-server";
import { HIRING_SIGNED_URL_TTL } from "./hiring-docs";
import { LEAVE_TYPE, normalizeLeave, sortLeaves, type LeaveRequest } from "./leave-requests";
import {
  HR_EVENT_TYPE,
  fillMaternityDates,
  effectivePeriods,
  hrPeriodNow,
  normalizeHrEvent,
  sortHrEvents,
  type HrEvent,
  DEPUTY_TYPE,
  QUAL_TYPE,
  normalizeDeputyRecord,
  normalizeQualification,
  sortDeputyRecords,
  sortQualifications,
  type DeputyRecord,
  type Qualification,
} from "./staff-file";

export type StaffFileClient = ReturnType<typeof createSupabaseAdminClient>;

export type StaffFileAuth =
  | { ok: false }
  | { ok: true; admin: StaffFileClient; userId: string; userName: string; isAdmin: boolean; isDeputy: boolean };

/** 管理者、または院長が指名した事務長代行（有効なアカウントだけ） */
export async function authorizeStaffFile(): Promise<StaffFileAuth> {
  const { user } = await getSessionUser();
  if (!user) return { ok: false };
  let admin: StaffFileClient;
  try {
    admin = createSupabaseAdminClient();
  } catch {
    return { ok: false };
  }
  const isAdmin = isAdminUser(user);
  let isDeputy = false;
  try {
    isDeputy = ((await loadMenuAllowedUserIds(MENU_STAFF_DEPUTY)) ?? []).includes(user.id);
  } catch {
    isDeputy = false;
  }
  if (!isAdmin && !isDeputy) return { ok: false };
  if (!(await isActiveAccountId(user.id))) return { ok: false };
  const meta = user.user_metadata as Record<string, unknown> | null;
  const userName = typeof meta?.display_name === "string" ? meta.display_name.trim() : (user.email ?? "");
  return { ok: true, admin, userId: user.id, userName, isAdmin, isDeputy };
}

function missingTable(message: string | undefined): boolean {
  const m = (message ?? "").toLowerCase();
  return m.includes("does not exist") || m.includes("could not find the table") || m.includes("schema cache");
}

// ─── 資格 ───

export async function fetchQualifications(admin: StaffFileClient, userId: string): Promise<Qualification[]> {
  const { data, error } = await admin
    .from(HIRING_TABLE)
    .select("id, data")
    .eq("record_type", QUAL_TYPE)
    .eq("data->>userId", userId);
  if (error) {
    if (missingTable(error.message)) return [];
    throw new Error(error.message);
  }
  return sortQualifications(
    (data ?? []).map((r) => normalizeQualification(String(r.id), r.data)).filter((q): q is Qualification => !!q)
  );
}

export async function saveQualification(admin: StaffFileClient, q: Qualification, by: string): Promise<void> {
  const { id, ...data } = stripQualUrls(q);
  const { error } = await admin
    .from(HIRING_TABLE)
    .upsert({ id, record_type: QUAL_TYPE, data, updated_by: by, updated_at: new Date().toISOString() });
  if (error) throw new Error(error.message);
}

export async function deleteQualification(admin: StaffFileClient, id: string): Promise<void> {
  const { error } = await admin.from(HIRING_TABLE).delete().eq("id", id).eq("record_type", QUAL_TYPE);
  if (error) throw new Error(error.message);
}

export const newQualId = () => newHiringId("qual");

// ─── 第120便: 資格・免許・賞状（本人も入れられる・管理者の承認で確定） ───

/** 本人または管理者（有効なアカウントだけ）。事務長代行は今までどおり authorizeStaffFile */
export async function authorizeQualifications(): Promise<
  { ok: false } | { ok: true; admin: StaffFileClient; userId: string; userName: string; email: string; isAdmin: boolean }
> {
  const { user } = await getSessionUser();
  if (!user) return { ok: false };
  let admin: StaffFileClient;
  try {
    admin = createSupabaseAdminClient();
  } catch {
    return { ok: false };
  }
  if (!(await isActiveAccountId(user.id))) return { ok: false };
  const meta = user.user_metadata as Record<string, unknown> | null;
  const userName = typeof meta?.display_name === "string" ? meta.display_name.trim() : "";
  return { ok: true, admin, userId: user.id, userName, email: user.email ?? "", isAdmin: isAdminUser(user) };
}

export async function fetchQualification(admin: StaffFileClient, id: string): Promise<Qualification | null> {
  const { data, error } = await admin.from(HIRING_TABLE).select("id, data").eq("id", id).eq("record_type", QUAL_TYPE).maybeSingle();
  if (error) {
    if (missingTable(error.message)) return null;
    throw new Error(error.message);
  }
  return data ? normalizeQualification(String(data.id), data.data) : null;
}

/** 全員分（承認待ち・期限の近いものを管理者に出すため） */
export async function fetchAllQualifications(admin: StaffFileClient): Promise<Qualification[]> {
  const { data, error } = await admin.from(HIRING_TABLE).select("id, data").eq("record_type", QUAL_TYPE);
  if (error) {
    if (missingTable(error.message)) return [];
    throw new Error(error.message);
  }
  return (data ?? []).map((r) => normalizeQualification(String(r.id), r.data)).filter((q): q is Qualification => !!q);
}

/** 写真に10分の署名URLを付ける（保存はしない） */
export async function signQualPhotos(admin: StaffFileClient, list: Qualification[]): Promise<Qualification[]> {
  const paths = list.flatMap((q) => q.photos.map((p) => p.path));
  if (paths.length === 0) return list;
  const { urls } = await signBucketPaths(admin, HIRING_BUCKET, paths, HIRING_SIGNED_URL_TTL);
  return list.map((q) => ({ ...q, photos: q.photos.map((p) => ({ ...p, signedUrl: urls.get(p.path) ?? "" })) }));
}

/** 保存の前に署名URLを外す */
export function stripQualUrls(q: Qualification): Qualification {
  return { ...q, photos: q.photos.map(({ signedUrl: _s, ...p }) => (void _s, p)) };
}

export async function removeQualPhotoFiles(admin: StaffFileClient, paths: string[]): Promise<void> {
  if (paths.length === 0) return;
  const { error } = await admin.storage.from(HIRING_BUCKET).remove(paths);
  if (error && !/not.?found/i.test(error.message)) throw new Error(`写真の削除に失敗しました: ${error.message}`);
}

// ─── 事務長代行の記録 ───

export async function fetchDeputyRecords(admin: StaffFileClient, userId: string): Promise<DeputyRecord[]> {
  const { data, error } = await admin
    .from(HIRING_TABLE)
    .select("id, data")
    .eq("record_type", DEPUTY_TYPE)
    .eq("data->>userId", userId);
  if (error) {
    if (missingTable(error.message)) return [];
    throw new Error(error.message);
  }
  const list = sortDeputyRecords(
    (data ?? []).map((r) => normalizeDeputyRecord(String(r.id), r.data)).filter((d): d is DeputyRecord => !!d)
  );
  const paths = list.map((d) => d.filePath).filter(Boolean);
  if (paths.length === 0) return list;
  const { urls } = await signBucketPaths(admin, HIRING_BUCKET, paths, HIRING_SIGNED_URL_TTL);
  return list.map((d) => (d.filePath ? { ...d, signedUrl: urls.get(d.filePath) ?? "" } : d));
}

export async function fetchDeputyRecord(admin: StaffFileClient, id: string): Promise<DeputyRecord | null> {
  const { data, error } = await admin
    .from(HIRING_TABLE)
    .select("id, data")
    .eq("id", id)
    .eq("record_type", DEPUTY_TYPE)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data ? normalizeDeputyRecord(String(data.id), data.data) : null;
}

export async function saveDeputyRecord(admin: StaffFileClient, d: DeputyRecord, by: string): Promise<void> {
  const { id, signedUrl: _s, ...data } = d;
  void _s;
  const { error } = await admin
    .from(HIRING_TABLE)
    .upsert({ id, record_type: DEPUTY_TYPE, data, updated_by: by, updated_at: new Date().toISOString() });
  if (error) throw new Error(error.message);
}

/** 実体を先に消す（失敗したら参照を残す＝再試行できる）→ 行を消す */
export async function deleteDeputyRecord(admin: StaffFileClient, d: DeputyRecord): Promise<void> {
  if (d.filePath) {
    const { error } = await admin.storage.from(HIRING_BUCKET).remove([d.filePath]);
    if (error && !/not.?found/i.test(error.message)) throw new Error(`資料の削除に失敗しました: ${error.message}`);
  }
  const { error } = await admin.from(HIRING_TABLE).delete().eq("id", d.id).eq("record_type", DEPUTY_TYPE);
  if (error) throw new Error(error.message);
}

export const newDeputyId = () => newHiringId("deputy");

// ─── 第12便: 人事手続き（管理者だけ） ───

export async function fetchHrEvents(admin: StaffFileClient, userId?: string): Promise<HrEvent[]> {
  let q = admin.from(HIRING_TABLE).select("id, data").eq("record_type", HR_EVENT_TYPE);
  if (userId) q = q.eq("data->>userId", userId);
  const { data, error } = await q;
  if (error) {
    if (missingTable(error.message)) return [];
    throw new Error(error.message);
  }
  return sortHrEvents((data ?? []).map((r) => normalizeHrEvent(String(r.id), r.data)).filter((e): e is HrEvent => !!e));
}

export async function saveHrEvent(admin: StaffFileClient, e: HrEvent, by: string): Promise<void> {
  const { id, ...data } = e;
  const { error } = await admin
    .from(HIRING_TABLE)
    .upsert({ id, record_type: HR_EVENT_TYPE, data, updated_by: by, updated_at: new Date().toISOString() });
  if (error) throw new Error(error.message);
}

export async function deleteHrEvent(admin: StaffFileClient, id: string): Promise<void> {
  const { error } = await admin.from(HIRING_TABLE).delete().eq("id", id).eq("record_type", HR_EVENT_TYPE);
  if (error) throw new Error(error.message);
}

export const newHrEventId = () => newHiringId("hr");

/**
 * 第114便: 在籍の「いま」は、人事手続きの「産休・育休」「休職」の期間から決める（ここが正本）。
 * スタッフ一覧・連絡先・その人のページは、すべてこの結果を使う（何か所も手で直さない）。
 * 期間が空いている日付は法律の目安で補って判定する（保存してある値は変えない）。
 */
export type LeaveStatus = { employment: "maternity" | "leave"; label: string };
export async function loadLeaveStatusMap(admin: StaffFileClient, today = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Tokyo" })): Promise<Map<string, LeaveStatus>> {
  const out = new Map<string, LeaveStatus>();
  const md = (d?: string) => (d ? `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}` : "");
  let events: HrEvent[] = [];
  try {
    events = await fetchHrEvents(admin);
  } catch {
    return out;
  }
  for (const e of events) {
    if (e.kind !== "maternity" && e.kind !== "leave") continue;
    // 第163便: 予定の空いている日は法律の目安で補い、実績があれば実績を使う（hrPeriodNow の中で）
    const filled = e.kind === "maternity" ? { ...e, periods: fillMaternityDates(e.periods) } : e;
    const now = hrPeriodNow(filled, today);
    const p = effectivePeriods(filled.kind, filled.periods);
    let st: LeaveStatus | null = null;
    if (now === "産前休業中") st = { employment: "maternity", label: `産前休業中（出産予定日 ${md(p.dueDate)}）` };
    else if (now === "産後休業中") st = { employment: "maternity", label: `産後休業中（${md(p.postnatalEnd)}まで）` };
    else if (now === "育休中") st = { employment: "maternity", label: `育児休業中（${md(p.childcareEnd)}まで${p.returnDate ? `・復職 ${md(p.returnDate)}予定` : ""}）` };
    else if (now === "休職中") st = { employment: "leave", label: `休職中${p.returnDate ? `（復職 ${md(p.returnDate)}予定）` : ""}` };
    if (st && !out.has(e.userId)) out.set(e.userId, st);
  }
  return out;
}

/** 第162便: 産休・育休・休職の手続き（期間）を登録してある人。この人たちの「いま休み中か」は手続きの期間が決める */
export async function loadHrLeaveUserIds(admin: StaffFileClient): Promise<Set<string>> {
  try {
    return new Set((await fetchHrEvents(admin)).filter((e) => e.kind === "maternity" || e.kind === "leave").map((e) => e.userId));
  } catch {
    return new Set();
  }
}

// ─── 第122便: 休暇の申請（本人＋管理者。保存は採用資料と同じ非公開の表） ───

export async function fetchLeaves(admin: StaffFileClient, userId?: string): Promise<LeaveRequest[]> {
  let q = admin.from(HIRING_TABLE).select("id, data").eq("record_type", LEAVE_TYPE);
  if (userId) q = q.eq("data->>userId", userId);
  const { data, error } = await q;
  if (error) {
    if (missingTable(error.message)) return [];
    throw new Error(error.message);
  }
  return sortLeaves((data ?? []).map((r) => normalizeLeave(String(r.id), r.data)).filter((x): x is LeaveRequest => !!x));
}

export async function fetchLeave(admin: StaffFileClient, id: string): Promise<LeaveRequest | null> {
  const { data, error } = await admin.from(HIRING_TABLE).select("id, data").eq("id", id).eq("record_type", LEAVE_TYPE).maybeSingle();
  if (error) throw new Error(error.message);
  return data ? normalizeLeave(String(data.id), data.data) : null;
}

export async function saveLeave(admin: StaffFileClient, r: LeaveRequest, by: string): Promise<void> {
  const { id, ...data } = r;
  const { error } = await admin.from(HIRING_TABLE).upsert({ id, record_type: LEAVE_TYPE, data, updated_by: by, updated_at: new Date().toISOString() });
  if (error) throw new Error(error.message);
}

export const newLeaveId = () => newHiringId("leave");
