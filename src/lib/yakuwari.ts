// 第167便: 🎭 役割（セミナー・研修・院内イベントの役割の希望と担当表）— 旧院内アプリ「役割の希望と担当表」をポータルへ統合
// 院長の決定 2026-12-30：旧アプリの機能とデータをポータルに入れる。公開状態は管理画面でいつでも行き来できる
//   したく中（スタッフに見えない）⇄ 受付中（希望を出せる・指名だけの企画は担当がもう見える）→ 受付終了（抽選）→ 担当決定 → 開催ずみ（開催日のあと自動）
//   どの状態に変えても、企画の中身・役割・指名・メンバー・希望・やること・メモは消えない
// 人はポータルの名簿（userId）。休み中（産休・育休・休職・退職・業務の対象外）の人は希望の対象・未回答から自動で外れる
// 保存先：content_store の yakuwari_plan（サーバー専用。読み書きは /api/yakuwari だけ）

export const YAKUWARI_KEY = "yakuwari_plan";
export const YAKUWARI_ITEM_KEY = "yakuwari"; // 管理画面の項目（任せられる）
export const YAKUWARI_FEATURE = "yakuwari";

export type RoleMode = "appoint" | "lottery";
export type YRole = { id: string; name: string; desc: string; mode: RoleMode; capacity: number };
export type YTodo = { id: string; text: string; done: boolean; by: string; at: string };
export type WishMode = "listed" | "any" | "none";
export type YWish = { mode: WishMode; roleIds: string[]; at: string; proxyBy?: string };
export type YAssign = { roleId: string; uid: string; rank: number; late?: boolean };
export type YResult = { seed: string; at: string; assign: YAssign[]; fixed: boolean; fixedAt: string };
export type EventStatus = "draft" | "open" | "closed" | "fixed" | "cancelled";
/** 第168便: 企画の写真（ポータルのファイル置き場 event-photos の yakuwari/ 以下）。url は読み出しのときだけ付ける */
export type YPhoto = { id: string; path: string; name: string; caption: string; by: string; at: string; size: number; legacyId: string; url?: string };
export type YEvent = {
  id: string;
  title: string;
  heldOn: string; // 開催日 YYYY-MM-DD
  note: string; // 連絡事項
  status: EventStatus;
  opensAt: string; // 受付開始（ISO。空＝すぐ）
  deadline: string; // しめきり（ISO。指名だけの企画は空）
  roles: YRole[];
  appoint: Record<string, string[]>; // roleId → userId[]
  members: string[]; // 今回のメンバー（空＝全員）
  wishes: Record<string, YWish>;
  result: YResult | null;
  todos: Record<string, YTodo[]>; // roleId → やること
  roleMemo: Record<string, string>;
  photos: YPhoto[];
  legacyId: string;
  createdAt: string;
  updatedAt: string;
  log: { at: string; by: string; what: string }[];
};
export type YakuwariPlan = { events: YEvent[]; templates: YRole[]; importLog: { at: string; by: string; summary: string }[]; updatedAt: string };

export const STATUS_LABEL: Record<EventStatus | "done" | "scheduled", string> = {
  draft: "したく中",
  scheduled: "受付前",
  open: "受付中",
  closed: "抽選ずみ・確定まち",
  fixed: "担当決定",
  done: "開催ずみ",
  cancelled: "とりやめ",
};

const s = (v: unknown, max = 2000) => (typeof v === "string" ? v.slice(0, max) : "");
const ids = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string").slice(0, 200) : []);
export const newYId = (p = "y") => `${p}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

export function jstTodayY(): string {
  return new Date(Date.now() + 9 * 3600_000).toISOString().slice(0, 10);
}

function normRole(v: unknown): YRole | null {
  const o = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  const name = s(o.name, 80).trim();
  if (!name) return null;
  const cap = Number(o.capacity);
  return { id: s(o.id, 80) || newYId("r"), name, desc: s(o.desc, 3000), mode: o.mode === "lottery" ? "lottery" : "appoint", capacity: cap >= 1 ? Math.min(20, Math.floor(cap)) : 1 };
}

export function normalizeEvent(v: unknown): YEvent | null {
  const o = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  const title = s(o.title, 120).trim();
  if (!title) return null;
  const roles = (Array.isArray(o.roles) ? o.roles : []).map(normRole).filter((r): r is YRole => !!r).slice(0, 40);
  const appoint: Record<string, string[]> = {};
  for (const [k, val] of Object.entries((o.appoint as Record<string, unknown>) ?? {})) appoint[k] = ids(val);
  const wishes: Record<string, YWish> = {};
  for (const [k, val] of Object.entries((o.wishes as Record<string, unknown>) ?? {})) {
    const w = (val ?? {}) as Record<string, unknown>;
    wishes[k] = { mode: w.mode === "any" || w.mode === "none" ? w.mode : "listed", roleIds: ids(w.roleIds), at: s(w.at, 40), ...(typeof w.proxyBy === "string" ? { proxyBy: w.proxyBy } : {}) };
  }
  const todos: Record<string, YTodo[]> = {};
  for (const [k, val] of Object.entries((o.todos as Record<string, unknown>) ?? {})) {
    todos[k] = (Array.isArray(val) ? val : []).map((t) => {
      const x = (t ?? {}) as Record<string, unknown>;
      return { id: s(x.id, 40) || newYId("t"), text: s(x.text, 300), done: x.done === true, by: s(x.by, 120), at: s(x.at, 40) };
    }).filter((t) => t.text).slice(0, 80);
  }
  const r = (o.result ?? null) as Record<string, unknown> | null;
  const result: YResult | null = r
    ? {
        seed: s(r.seed, 40),
        at: s(r.at, 40),
        fixed: r.fixed === true,
        fixedAt: s(r.fixedAt, 40),
        assign: (Array.isArray(r.assign) ? r.assign : []).map((a) => {
          const x = (a ?? {}) as Record<string, unknown>;
          return { roleId: s(x.roleId, 80), uid: s(x.uid, 120), rank: Number(x.rank) || 0, ...(x.late === true ? { late: true } : {}) };
        }).filter((a) => a.roleId && a.uid),
      }
    : null;
  const st = o.status;
  return {
    id: s(o.id, 80) || newYId("e"),
    title,
    heldOn: /^\d{4}-\d{2}-\d{2}$/.test(s(o.heldOn)) ? s(o.heldOn) : "",
    note: s(o.note, 5000),
    status: st === "open" || st === "closed" || st === "fixed" || st === "cancelled" ? st : "draft",
    opensAt: s(o.opensAt, 40),
    deadline: s(o.deadline, 40),
    roles,
    appoint,
    members: ids(o.members),
    wishes,
    result,
    todos,
    roleMemo: Object.fromEntries(Object.entries((o.roleMemo as Record<string, unknown>) ?? {}).map(([k, v2]) => [k, s(v2, 2000)])),
    photos: (Array.isArray(o.photos) ? o.photos : []).map((p) => {
      const x = (p ?? {}) as Record<string, unknown>;
      return { id: s(x.id, 80) || newYId("p"), path: s(x.path, 300), name: s(x.name, 200), caption: s(x.caption, 500), by: s(x.by, 120), at: s(x.at, 40), size: Number(x.size) || 0, legacyId: s(x.legacyId, 80) };
    }).filter((p) => p.path.startsWith("yakuwari/")).slice(0, 40),
    legacyId: s(o.legacyId, 80),
    createdAt: s(o.createdAt, 40),
    updatedAt: s(o.updatedAt, 40),
    log: (Array.isArray(o.log) ? o.log : []).map((l) => {
      const x = (l ?? {}) as Record<string, unknown>;
      return { at: s(x.at, 40), by: s(x.by, 120), what: s(x.what, 300) };
    }).slice(0, 100),
  };
}

export function normalizePlan(v: unknown): YakuwariPlan {
  const o = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  return {
    events: (Array.isArray(o.events) ? o.events : []).map(normalizeEvent).filter((e): e is YEvent => !!e),
    templates: (Array.isArray(o.templates) ? o.templates : []).map(normRole).filter((r): r is YRole => !!r).slice(0, 100),
    importLog: (Array.isArray(o.importLog) ? o.importLog : []).map((l) => {
      const x = (l ?? {}) as Record<string, unknown>;
      return { at: s(x.at, 40), by: s(x.by, 120), summary: s(x.summary, 500) };
    }).slice(0, 50),
    updatedAt: s(o.updatedAt, 40),
  };
}

/** 画面に出す状態（担当決定で開催日を過ぎたら開催ずみ。受付中で開始前なら受付前） */
export function stageOf(e: YEvent, now = Date.now()): keyof typeof STATUS_LABEL {
  if (e.status === "fixed" && e.heldOn && e.heldOn < jstTodayY()) return "done";
  if (e.status === "open" && e.opensAt && Date.parse(e.opensAt) > now) return "scheduled";
  return e.status;
}

export const isAppointOnly = (e: YEvent) => e.roles.length > 0 && e.roles.every((r) => r.mode === "appoint");
export const lotteryRoles = (e: YEvent) => e.roles.filter((r) => r.mode === "lottery");
export const appointedIds = (e: YEvent) => new Set(Object.values(e.appoint).flat());

/** その企画のメンバー（空＝名簿の全員）。休み中の人は外す */
export function membersOfEvent(e: YEvent, roster: { id: string; away?: string }[]): string[] {
  const all = roster.filter((p) => !p.away).map((p) => p.id);
  return e.members.length ? e.members.filter((id) => all.includes(id)) : all;
}

/** 希望を出す必要がある人（受付中・抽選の役割あり・メンバー・指名されていない・休み中でない） */
export function wishTargets(e: YEvent, roster: { id: string; away?: string }[]): string[] {
  if (e.status !== "open" || !lotteryRoles(e).length) return [];
  const ap = appointedIds(e);
  return membersOfEvent(e, roster).filter((id) => !ap.has(id));
}

/** 担当表（指名＋抽選）。roleId → userId[] */
export function assignmentOf(e: YEvent): Record<string, { uid: string; how: string }[]> {
  const out: Record<string, { uid: string; how: string }[]> = {};
  for (const r of e.roles) out[r.id] = (e.appoint[r.id] ?? []).map((uid) => ({ uid, how: "指名" }));
  for (const a of e.result?.assign ?? []) (out[a.roleId] ??= []).push({ uid: a.uid, how: a.late ? "あとから抽選" : a.rank ? `第${a.rank}希望` : "調整で決定" });
  return out;
}

/** その人が担当する役割 */
export function myRoles(e: YEvent, uid: string): YRole[] {
  const a = assignmentOf(e);
  return e.roles.filter((r) => (a[r.id] ?? []).some((x) => x.uid === uid));
}

/** やることを、役割の説明文から作る（1行1項目） */
export function todosFromDesc(desc: string): YTodo[] {
  return desc
    .split(/\r?\n/)
    .map((l) => l.replace(/^[・\-\s]+/, "").trim())
    .filter(Boolean)
    .slice(0, 60)
    .map((text, i) => ({ id: `t${i}-${Math.random().toString(36).slice(2, 6)}`, text, done: false, by: "", at: "" }));
}

// ─── 抽選（旧アプリと同じ考え方）───────────────────────────────
// まず全員に1つずつ。希望順（第1→第2…）を先に判定し、取れなかった人に残りを配る。「今回は希望しない」は入らない。同じ種なら同じ結果
function seedNum(seed: string) {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) {
    h = Math.imul(h ^ seed.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return h >>> 0;
}
function rng(seed: string) {
  let a = seedNum(seed);
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function shuffle<T>(arr: T[], rnd: () => number): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function drawLottery(e: YEvent, eligible: string[], seed: string): YAssign[] {
  const target = lotteryRoles(e);
  const left = new Map(target.map((r) => [r.id, r.capacity]));
  const free = (id: string) => (left.get(id) ?? 0) > 0;
  const freeRoles = () => target.map((r) => r.id).filter(free);
  const rnd = rng(seed);
  const ap = appointedIds(e);
  const people = new Map<string, { order: string[]; mode: WishMode }>();
  for (const uid of eligible) {
    if (ap.has(uid)) continue;
    const w = e.wishes[uid];
    if (!w || w.mode === "none") continue;
    const order = w.roleIds.filter((id) => left.has(id));
    if (!order.length && w.mode !== "any") continue;
    people.set(uid, { order, mode: w.mode });
  }
  const got = new Set<string>();
  const out: YAssign[] = [];
  // ① 希望順
  for (;;) {
    if (!freeRoles().length) break;
    const cand = [...people.keys()].filter((uid) => !got.has(uid) && people.get(uid)!.order.some(free));
    if (!cand.length) break;
    let any = false;
    for (const uid of shuffle(cand, rnd)) {
      if (got.has(uid)) continue;
      const order = people.get(uid)!.order;
      const take = order.find(free);
      if (!take) continue;
      left.set(take, (left.get(take) ?? 0) - 1);
      got.add(uid);
      out.push({ roleId: take, uid, rank: order.indexOf(take) + 1 });
      any = true;
    }
    if (!any) break;
  }
  // ② 残りを、取れなかった人に配る
  if (freeRoles().length) {
    const wait = shuffle([...people.keys()].filter((uid) => !got.has(uid)), rnd);
    const slots: string[] = [];
    freeRoles().forEach((id) => {
      for (let k = 0; k < (left.get(id) ?? 0); k++) slots.push(id);
    });
    const order = shuffle(slots, rnd);
    for (const uid of wait) {
      const take = order.shift();
      if (!take) break;
      got.add(uid);
      out.push({ roleId: take, uid, rank: 0 });
    }
  }
  return out;
}

// ─── 旧アプリのバックアップ（/api/state の中身）からの取り込み ──────────────
type OldRole = { id: string; 名前: string; 内容?: string; 決め方?: string; 定員?: number };
type OldEvent = Record<string, unknown>;
export type YImportPreview = {
  events: { legacyId: string; title: string; heldOn: string; status: EventStatus; exists: boolean; roles: number; appointed: number; wishes: number; todos: number }[];
  unknownStaff: { oldId: string; name: string }[];
  templates: number;
  diff?: { title: string; changes: string[] }[];
};

/** 旧アプリの人（id）→ ポータルの userId。名前が合わない人は "n:名前"（あとで付け替えられる） */
export function buildPersonMap(oldStaff: Record<string, string>, roster: { id: string; name: string }[], norm: (n: string) => string): Map<string, string> {
  const byName = new Map(roster.map((p) => [norm(p.name), p.id]));
  const m = new Map<string, string>();
  for (const [oldId, name] of Object.entries(oldStaff)) m.set(oldId, byName.get(norm(name)) ?? `n:${name || oldId.slice(0, 4)}`);
  return m;
}

function oldStatus(v: unknown): EventStatus {
  if (v === "受付中" || v === "予定" || v === "これから") return "open";
  if (v === "抽選ずみ") return "closed";
  if (v === "確定ずみ" || v === "確定" || v === "担当決定") return "fixed";
  if (v === "とりやめ") return "cancelled";
  return "draft";
}

export function convertOldEvent(o: OldEvent, status: EventStatus, pm: Map<string, string>, now: string): YEvent | null {
  const mapId = (x: unknown) => pm.get(String(x)) ?? `n:${String(x).slice(0, 4)}`;
  const roles: YRole[] = ((o["役割"] as OldRole[]) ?? []).map((r) => ({ id: r.id, name: r["名前"], desc: r["内容"] ?? "", mode: r["決め方"] === "抽選" ? ("lottery" as const) : ("appoint" as const), capacity: Math.max(1, Number(r["定員"]) || 1) }));
  const appoint: Record<string, string[]> = {};
  const apSrc = (o["指名"] as Record<string, unknown>) ?? ((o["結果"] as Record<string, unknown> | null)?.["指名"] as Record<string, unknown>) ?? {};
  for (const [rid, v] of Object.entries(apSrc)) appoint[rid] = (Array.isArray(v) ? v : [v]).filter(Boolean).map(mapId);
  const wishes: Record<string, YWish> = {};
  for (const [sid, w] of Object.entries((o["希望"] as Record<string, Record<string, unknown>>) ?? {})) {
    wishes[mapId(sid)] = { mode: w["方式"] === "any" ? "any" : w["方式"] === "none" ? "none" : "listed", roleIds: ((w["順"] as string[]) ?? (w["役割"] as string[]) ?? []).map(String), at: String(w["日時"] ?? "") };
  }
  const todos: Record<string, YTodo[]> = {};
  for (const [rid, list] of Object.entries((o["やること"] as Record<string, Record<string, unknown>[]>) ?? {})) {
    todos[rid] = (list ?? []).map((t) => ({ id: String(t.id ?? newYId("t")), text: String(t["文"] ?? ""), done: t["済み"] === true, by: String(t["だれ"] ?? ""), at: String(t["日時"] ?? "") })).filter((t) => t.text);
  }
  const res = o["結果"] as Record<string, unknown> | null;
  const result: YResult | null = res
    ? {
        seed: String(res["種"] ?? ""),
        at: String(res["実行日時"] ?? ""),
        fixed: res["確定済み"] === true || status === "fixed",
        fixedAt: String(o["確定日時"] ?? ""),
        assign: ((res["割当"] as Record<string, unknown>[]) ?? []).map((a) => ({ roleId: String(a.role), uid: mapId(a.staff), rank: Number(a["順位"]) || 0, ...(a["追加"] ? { late: true } : {}) })),
      }
    : null;
  return normalizeEvent({
    id: newYId("e"),
    title: String(o["名前"] ?? ""),
    heldOn: String(o["開催日"] ?? ""),
    note: String(o["連絡"] ?? ""),
    status,
    opensAt: String(o["開始"] ?? ""),
    deadline: String(o["締切"] ?? ""),
    roles,
    appoint,
    members: ((o["メンバー"] as unknown[]) ?? []).map(mapId),
    wishes,
    result,
    todos,
    roleMemo: (o["役割メモ"] as Record<string, string>) ?? {},
    legacyId: String(o["id"] ?? o["回id"] ?? ""),
    createdAt: now,
    updatedAt: now,
    log: [{ at: now, by: "取り込み", what: "旧アプリから取り込み" }],
  });
}

/** 旧アプリのバックアップを読む（したく中・受付中・抽選ずみ・担当決定・履歴） */
export function readOldBackup(data: unknown): { events: { o: OldEvent; status: EventStatus }[]; staff: Record<string, string>; templates: OldRole[] } {
  const d = (data ?? {}) as Record<string, unknown>;
  if (!Array.isArray(d["回たち"]) && !Array.isArray(d["したく"])) throw new Error("役割アプリのバックアップ（yakuwari-kibou-data-backup-…json）を選んでください");
  const staff: Record<string, string> = {};
  for (const p of (d["スタッフ"] as { id: string; 名前: string }[]) ?? []) staff[p.id] = p["名前"];
  const events: { o: OldEvent; status: EventStatus }[] = [];
  for (const e of (d["回たち"] as OldEvent[]) ?? []) events.push({ o: e, status: oldStatus(e["状態"]) });
  for (const e of (d["予定"] as OldEvent[]) ?? []) events.push({ o: e, status: "open" });
  for (const e of (d["したく"] as OldEvent[]) ?? []) events.push({ o: e, status: "draft" });
  const seen = new Set(events.map((x) => String(x.o.id)));
  for (const h of (d["履歴"] as OldEvent[]) ?? []) {
    const id = String(h["回id"] ?? "");
    if (seen.has(id)) continue;
    seen.add(id);
    // 履歴の人の名前は、その回の名前表にある（今の名簿にいない人も）
    const names = (((h["結果"] as Record<string, unknown>)?.["名前表"] as Record<string, Record<string, string>>)?.["人"]) ?? {};
    for (const [k, v] of Object.entries(names)) staff[k] ??= v;
    events.push({ o: { ...h, id }, status: "fixed" });
  }
  for (const x of (d["整理"] as OldEvent[]) ?? []) {
    const id = String(x.id ?? "");
    if (seen.has(id)) continue;
    seen.add(id);
    events.push({ o: { id, 名前: x["名前"], 開催日: x["開催日"], 役割: [] }, status: oldStatus(x["状態"]) });
  }
  return { events, staff, templates: (d["役割"] as OldRole[]) ?? [] };
}

export const YAKUWARI_PHOTO_PREFIX = "yakuwari/";
export const yPhotoPath = (eventId: string, ext: string) => `${YAKUWARI_PHOTO_PREFIX}${eventId.replace(/[^a-zA-Z0-9-]/g, "")}/${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}.${ext}`;

/** 第168便: 旧アプリのバックアップと、ポータルに入っている企画を照らし合わせる */
export type YVerifyRow = { title: string; heldOn: string; found: boolean; checks: { label: string; ok: boolean; detail: string }[] };
export function verifyAgainst(plan: YakuwariPlan, converted: YEvent[], photoCountByLegacy: Record<string, number>, nameOf: (id: string) => string): YVerifyRow[] {
  return converted.map((c) => {
    const p = plan.events.find((e) => e.legacyId && e.legacyId === c.legacyId);
    if (!p) return { title: c.title, heldOn: c.heldOn, found: false, checks: [] };
    const roleNames = (e: YEvent) => e.roles.map((r) => r.name).join("・");
    const apNames = (e: YEvent) => e.roles.map((r) => `${r.name}:${(e.appoint[r.id] ?? []).map(nameOf).sort().join("・")}`).join(" / ");
    const todoCount = (e: YEvent) => Object.values(e.todos).flat().length;
    const todoText = (e: YEvent) => e.roles.map((r) => (e.todos[r.id] ?? []).map((t) => t.text).join("|")).join("#");
    const assignNames = (e: YEvent) => (e.result?.assign ?? []).map((a) => `${a.roleId}:${nameOf(a.uid)}`).sort().join(",");
    const photos = photoCountByLegacy[c.legacyId] ?? 0;
    const checks = [
      { label: "名前・開催日", ok: p.title === c.title && p.heldOn === c.heldOn, detail: `${p.title}（${p.heldOn}）` },
      { label: "役割", ok: roleNames(p) === roleNames(c), detail: `${p.roles.length}件` },
      { label: "指名", ok: apNames(p) === apNames(c), detail: `${Object.values(p.appoint).flat().length}人` },
      { label: "担当内容（役割の説明）", ok: p.roles.map((r) => r.desc).join("#") === c.roles.map((r) => r.desc).join("#"), detail: "" },
      { label: "チェック項目", ok: todoCount(p) === todoCount(c) && todoText(p) === todoText(c), detail: `${todoCount(p)}項目` },
      { label: "メンバー", ok: p.members.length === c.members.length, detail: `${p.members.length}人` },
      { label: "抽選の担当", ok: assignNames(p) === assignNames(c), detail: `${p.result?.assign.length ?? 0}人` },
      { label: "写真", ok: p.photos.length >= photos, detail: `${p.photos.length}/${photos}枚` },
    ];
    return { title: c.title, heldOn: c.heldOn, found: true, checks };
  });
}

/** 第174便: 切り替え直前の差分の取り込み — 旧アプリで出された希望・変わった指名・やることの✓・新しい役割を、取り込み済みの企画に重ねる。
 *  ポータルで決めた公開の状態（したく中・受付中・受付開始・しめきり）と、ポータルで付いた希望・✓は残す。二重には入らない */
export function mergeYEvent(cur: YEvent, inc: YEvent): { e: YEvent; changes: string[] } {
  const changes: string[] = [];
  const e: YEvent = JSON.parse(JSON.stringify(cur));
  // 役割：旧アプリで増えた役割を足す・名前や定員の変更を写す
  for (const r of inc.roles) {
    const i = e.roles.findIndex((x) => x.id === r.id);
    if (i < 0) {
      e.roles.push(r);
      changes.push(`役割＋${r.name}`);
    } else if (JSON.stringify(e.roles[i]) !== JSON.stringify(r)) {
      e.roles[i] = r;
      changes.push(`役割の変更 ${r.name}`);
    }
  }
  // 指名：旧アプリの内容にそろえる（旧アプリで指名している間は、旧アプリが正）
  for (const [rid, ids] of Object.entries(inc.appoint)) {
    if (JSON.stringify(e.appoint[rid] ?? []) !== JSON.stringify(ids)) {
      e.appoint[rid] = ids;
      changes.push(`指名の変更 ${e.roles.find((r) => r.id === rid)?.name ?? rid}`);
    }
  }
  // 希望：旧アプリの希望のほうが新しい（またはポータルに無い）ときだけ写す
  let w = 0;
  for (const [uid, wish] of Object.entries(inc.wishes)) {
    const mine = e.wishes[uid];
    if (!mine || (wish.at && wish.at > (mine.at ?? "") && JSON.stringify({ ...mine, at: "" }) !== JSON.stringify({ ...wish, at: "" }))) {
      e.wishes[uid] = wish;
      w++;
    }
  }
  if (w) changes.push(`希望 ${w}件`);
  // やること：文で見分けて足す。✓はどちらかで付いていれば付ける
  let td = 0;
  for (const [rid, list] of Object.entries(inc.todos)) {
    const mine = e.todos[rid] ?? [];
    for (const t of list) {
      const hit = mine.find((x) => x.id === t.id || x.text === t.text);
      if (!hit) {
        mine.push(t);
        td++;
      } else if (t.done && !hit.done) {
        hit.done = true;
        hit.by = t.by;
        hit.at = t.at;
        td++;
      }
    }
    e.todos[rid] = mine;
  }
  if (td) changes.push(`やること ${td}件`);
  // 抽選の結果：ポータルにまだ無いときだけ写す
  if (!e.result && inc.result) {
    e.result = inc.result;
    changes.push("抽選の結果");
  }
  // 写真：旧アプリで増えた写真の記録を足す（中身は写真の取り込みで入れる）
  for (const p of inc.photos) if (p.legacyId && !e.photos.some((x) => x.legacyId === p.legacyId)) {
    e.photos.push(p);
    changes.push(`写真＋1`);
  }
  if (inc.note && inc.note !== e.note) {
    e.note = inc.note;
    changes.push("連絡事項");
  }
  return { e, changes };
}
