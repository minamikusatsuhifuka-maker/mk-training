// 第155便: 🗓️ 休診日（今の休診日アプリ kyushin-dandori を、ポータルへ段階的に移す・第1段）
// 院長の決定（2026-12-30）
// - ログインはポータルの1回だけ（名前えらび・合言葉なし）。人はポータルの名簿（userId）で持つ
// - 同じ情報を何度も入れない：名簿・職種・在籍（産休・育休・休職）はポータルのものを使う
// - 担当・締切・進捗・完了が一目で分かる
// - 本人のふりかえりはポートフォリオに出る・ありがとうは紙飛行機で届く
// - Googleカレンダー・ホームの「今日やること」・AI院長とつなげる
// - 今のアプリのバックアップを取り込み、移す前後の数を照らし合わせる
// 保存先：content_store の kyushin_plan（サーバー専用キー。読み書きは /api/kyushin だけ）

export const KYUSHIN_KEY = "kyushin_plan";
export const KYUSHIN_ITEM_KEY = "kyushin";
export const LEGACY_APP_URL = "https://kyushin-dandori.vercel.app/";

export type Choice = "yes" | "either" | "no" | "consult";
export type Part = "all" | "am" | "pm";
export const CHOICES: { id: Choice; icon: string; label: string; short: string }[] = [
  { id: "yes", icon: "○", label: "出勤する", short: "出勤" },
  { id: "either", icon: "△", label: "どちらでもよい", short: "どちらでも" },
  { id: "no", icon: "×", label: "休む", short: "休み" },
  { id: "consult", icon: "💬", label: "相談したい", short: "相談" },
];
export const PARTS: { id: Part; label: string }[] = [
  { id: "all", label: "終日" },
  { id: "am", label: "午前のみ" },
  { id: "pm", label: "午後のみ" },
];
export const SCORES = [
  { v: 3, icon: "◎", label: "よくできた", hint: "目的より先まで・ほかの人にも役立つ形に" },
  { v: 2, icon: "○", label: "できた", hint: "目的のところまでできた" },
  { v: 1, icon: "△", label: "もう少し", hint: "次にやることが分かった" },
] as const;
export const choiceOf = (c: string) => CHOICES.find((x) => x.id === c);
export const partLabel = (p: string) => PARTS.find((x) => x.id === p)?.label ?? "終日";
export const scoreOf = (v: number) => SCORES.find((x) => x.v === v);

export type ChangeReq = { choice: Choice; part: Part; note: string; at: string; status: "open" | "ok" | "ng"; reply: string };
export type Wish = { choice: Choice; part: Part; purpose: string; consult: string; note: string; at: string; leaveApplied: boolean; change: ChangeReq | null };
export type Final = { status: "work" | "off"; part: Part; note: string };
// 第171便: comments＝記録へのコメント（旧アプリ kyu_report_comments から。省略可）
export type RecordComment = { by: string; text: string; at: string };
export type DayRecord = { from: string; to: string; score: number; purpose: string; review: string; handover: string; at: string; likes: string[]; comments?: RecordComment[] };
export type Job = { id: string; title: string; start: string; end: string; leadId: string; withIds: string[]; done: boolean; afterMemo: string };
export type DayEvent = { title: string; start: string; end: string; people: string[] };
export type KyushinDay = {
  id: string;
  date: string;
  kind: "closed" | "work"; // 休診日／協力会社の作業日
  allDay: boolean;
  start: string;
  end: string;
  reason: string;
  deadline: string; // 希望の締切
  memo: string;
  training: string[]; // 研修などで不在の人（その日のメンバーから外す）
  events: DayEvent[]; // 時間を決めた予定（研修・面談・ミーティング）
  wishes: Record<string, Wish>;
  decided: boolean;
  decidedAt: string;
  decidedBy: string;
  final: Record<string, Final>;
  records: Record<string, DayRecord>;
  jobs: Job[];
  gcalId: string;
  legacyId: string;
};
export type Handover = { id: string; fromId: string; text: string; date: string; status: "open" | "done" | "scheduled"; dayId: string; at: string; legacyKey: string };
export type KyushinConfig = { coordinatorIds: string[]; keyword: string; dismissed: string[]; workdays: Record<string, number[]>; excluded: string[] };
export type ImportLog = { at: string; by: string; summary: string };
export type KyushinPlan = { days: KyushinDay[]; handovers: Handover[]; config: KyushinConfig; importLog: ImportLog[]; updatedAt: string };

/** 名簿の1人（ポータルの名簿から。アカウントのない人は "n:<名前>"）。away＝産休・育休・休職の表示 */
export type RosterPerson = { id: string; name: string; role: string; away: string };

const s = (v: unknown, max = 300) => (typeof v === "string" ? v.slice(0, max) : "");
const ymd = (v: unknown) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : "");
const hm = (v: unknown) => (typeof v === "string" && /^\d{2}:\d{2}/.test(v) ? v.slice(0, 5) : "");
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const ids = (v: unknown) => arr(v).filter((x): x is string => typeof x === "string" && !!x).slice(0, 300);
const obj = (v: unknown) => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const isChoice = (v: unknown): v is Choice => CHOICES.some((c) => c.id === v);
const isPart = (v: unknown): v is Part => PARTS.some((p) => p.id === v);

export const newKyId = (p = "ky") => `${p}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

function normWish(v: unknown): Wish | null {
  const o = obj(v);
  if (!isChoice(o.choice)) return null;
  const c = obj(o.change);
  const change: ChangeReq | null = isChoice(c.choice)
    ? { choice: c.choice, part: isPart(c.part) ? c.part : "all", note: s(c.note, 300), at: s(c.at, 40), status: c.status === "ok" || c.status === "ng" ? c.status : "open", reply: s(c.reply, 300) }
    : null;
  return { choice: o.choice, part: isPart(o.part) ? o.part : "all", purpose: s(o.purpose, 300), consult: s(o.consult, 300), note: s(o.note, 300), at: s(o.at, 40), leaveApplied: o.leaveApplied === true, change };
}

function normRecord(v: unknown): DayRecord | null {
  const o = obj(v);
  const r: DayRecord = { from: hm(o.from), to: hm(o.to), score: [1, 2, 3].includes(Number(o.score)) ? Number(o.score) : 0, purpose: s(o.purpose, 300), review: s(o.review, 2000), handover: s(o.handover, 1000), at: s(o.at, 40), likes: ids(o.likes) };
  const cm = (Array.isArray(o.comments) ? o.comments : []).map((c) => { const x = (c ?? {}) as Record<string, unknown>; return { by: s(x.by, 120), text: s(x.text, 1000), at: s(x.at, 40) }; }).filter((c) => c.text);
  if (cm.length) r.comments = cm;
  return r.review || r.score || r.from || r.handover ? r : null;
}

function mapOf<T>(v: unknown, f: (x: unknown) => T | null): Record<string, T> {
  const out: Record<string, T> = {};
  for (const [k, x] of Object.entries(obj(v))) {
    const n = f(x);
    if (n && k) out[k] = n;
  }
  return out;
}

export function normalizeDay(v: unknown): KyushinDay | null {
  const o = obj(v);
  const id = s(o.id, 60);
  const date = ymd(o.date);
  if (!id || !date) return null;
  return {
    id,
    date,
    kind: o.kind === "work" ? "work" : "closed",
    allDay: o.allDay !== false,
    start: hm(o.start),
    end: hm(o.end),
    reason: s(o.reason, 80),
    deadline: ymd(o.deadline),
    memo: s(o.memo, 1000),
    training: ids(o.training),
    events: arr(o.events)
      .map((e) => obj(e))
      .filter((e) => s(e.title))
      .slice(0, 30)
      .map((e) => ({ title: s(e.title, 80), start: hm(e.start), end: hm(e.end), people: ids(e.people) })),
    wishes: mapOf(o.wishes, normWish),
    decided: o.decided === true,
    decidedAt: s(o.decidedAt, 40),
    decidedBy: s(o.decidedBy, 80),
    final: mapOf(o.final, (x) => {
      const f = obj(x);
      return f.status === "work" || f.status === "off" ? { status: f.status, part: isPart(f.part) ? f.part : "all", note: s(f.note, 300) } : null;
    }),
    records: mapOf(o.records, normRecord),
    jobs: arr(o.jobs)
      .map((j) => obj(j))
      .filter((j) => s(j.id) && s(j.title))
      .slice(0, 30)
      .map((j) => ({ id: s(j.id, 60), title: s(j.title, 80), start: hm(j.start), end: hm(j.end), leadId: s(j.leadId, 80), withIds: ids(j.withIds), done: j.done === true, afterMemo: s(j.afterMemo, 2000) })),
    gcalId: s(o.gcalId, 200),
    legacyId: s(o.legacyId, 60),
  };
}

export function normalizePlan(v: unknown): KyushinPlan {
  const o = obj(v);
  const c = obj(o.config);
  const workdays: Record<string, number[]> = {};
  for (const [k, x] of Object.entries(obj(c.workdays))) workdays[k] = arr(x).map(Number).filter((n) => n >= 0 && n <= 6);
  const days = arr(o.days).map(normalizeDay).filter((d): d is KyushinDay => !!d);
  days.sort((a, b) => a.date.localeCompare(b.date));
  return {
    days,
    handovers: arr(o.handovers)
      .map((h) => obj(h))
      .filter((h) => s(h.id) && s(h.text))
      .map((h) => ({ id: s(h.id, 60), fromId: s(h.fromId, 80), text: s(h.text, 2000), date: ymd(h.date), status: h.status === "done" || h.status === "scheduled" ? h.status : "open", dayId: s(h.dayId, 60), at: s(h.at, 40), legacyKey: s(h.legacyKey, 200) })),
    config: { coordinatorIds: ids(c.coordinatorIds), keyword: s(c.keyword, 20) || "休診", dismissed: ids(c.dismissed).slice(-300), workdays, excluded: ids(c.excluded) },
    importLog: arr(o.importLog)
      .map((x) => obj(x))
      .map((x) => ({ at: s(x.at, 40), by: s(x.by, 80), summary: s(x.summary, 1000) }))
      .slice(-20),
    updatedAt: s(o.updatedAt, 40),
  };
}

// ─── 日付 ───
export const jstToday = () => new Date(Date.now() + 9 * 3600_000).toISOString().slice(0, 10);
export const weekdayOf = (date: string) => new Date(Date.UTC(Number(date.slice(0, 4)), Number(date.slice(5, 7)) - 1, Number(date.slice(8, 10)))).getUTCDay();
export const dayLabel = (date: string) => (ymd(date) ? `${Number(date.slice(5, 7))}/${Number(date.slice(8, 10))}（${"日月火水木金土"[weekdayOf(date)]}）` : date);
const utc = (d: string) => Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10));
export function daysUntil(date: string, today = jstToday()): number {
  if (!ymd(date)) return 0;
  return Math.round((utc(date) - utc(today)) / 86400_000);
}
/** 締切が入っていなければ、休診日の7日前 */
export function deadlineOf(d: KyushinDay): string {
  if (d.deadline) return d.deadline;
  return new Date(utc(d.date) - 7 * 86400_000).toISOString().slice(0, 10);
}

// ─── その日のメンバー（ポータルの名簿から自動で決まる） ───
export function membersOf(d: KyushinDay, roster: RosterPerson[], config: KyushinConfig): RosterPerson[] {
  const wd = weekdayOf(d.date);
  return roster.filter((p) => {
    if (p.away) return false; // 産休・育休・休職
    if (config.excluded.includes(p.id)) return false;
    if (d.training.includes(p.id)) return false; // 研修などで不在
    const days = config.workdays[p.id];
    if (days && days.length && !days.includes(wd)) return false;
    return true;
  });
}

/** その人の出勤（確定のあとは確定、確定前は希望から見込み） */
export function finalOf(d: KyushinDay, id: string): Final | null {
  if (d.decided) return d.final[id] ?? null;
  const w = d.wishes[id];
  return w?.choice === "yes" ? { status: "work", part: w.part, note: "" } : null;
}

/** 確定するときの初めの案：○出勤 → 出勤、ほかはお休み（担当が直す） */
export function draftFinal(d: KyushinDay, members: RosterPerson[]): Record<string, Final> {
  const out: Record<string, Final> = {};
  for (const m of members) {
    const w = d.wishes[m.id];
    out[m.id] = w?.choice === "yes" ? { status: "work", part: w.part, note: "" } : { status: "off", part: "all", note: "" };
  }
  return out;
}

/** 午前・午後の出勤の人数（終日は両方に数える） */
export function headcount(d: KyushinDay, members: RosterPerson[]): { am: number; pm: number } {
  let am = 0;
  let pm = 0;
  const people = new Set([...members.map((m) => m.id), ...Object.keys(d.final)]);
  for (const id of people) {
    const f = finalOf(d, id);
    if (f?.status !== "work") continue;
    if (f.part !== "pm") am++;
    if (f.part !== "am") pm++;
  }
  return { am, pm };
}

export type DayStage = "wish" | "deciding" | "decided" | "done";
export function stageOf(d: KyushinDay, today = jstToday()): DayStage {
  if (d.date < today) return "done";
  if (d.decided) return "decided";
  return deadlineOf(d) < today ? "deciding" : "wish";
}
export const STAGE_LABEL: Record<DayStage, { text: string; cls: string }> = {
  wish: { text: "希望を受付中", cls: "bg-[#EEF3EC] text-[#3F5442]" },
  deciding: { text: "締切すぎ・確定待ち", cls: "bg-[#FDF3E4] text-[#8A5A1F]" },
  decided: { text: "✓ 確定ずみ", cls: "bg-[#E8EEF6] text-[#2F4A6B]" },
  done: { text: "すんだ日", cls: "bg-[#F1EEE8] text-[#5F6B64]" },
};

/** 本人の「やること」（ホームの「今日やること」と、休診日の画面のいちばん上） */
export type Todo = { kind: "wish" | "record" | "change" | "leave" | "decide" | "job"; dayId: string; text: string };
export function todosOf(plan: KyushinPlan, roster: RosterPerson[], me: string, isCoordinator: boolean, today = jstToday()): Todo[] {
  const out: Todo[] = [];
  for (const d of plan.days) {
    const members = membersOf(d, roster, plan.config);
    const isMember = members.some((m) => m.id === me);
    const st = stageOf(d, today);
    const w = d.wishes[me];
    const f = d.final[me];
    if (isMember && st === "wish" && !w) out.push({ kind: "wish", dayId: d.id, text: `${dayLabel(d.date)}の出勤の希望を出す（締切 ${dayLabel(deadlineOf(d))}）` });
    if (d.decided && f?.status === "off" && w && w.choice !== "yes" && !w.leaveApplied && d.date >= today) out.push({ kind: "leave", dayId: d.id, text: `${dayLabel(d.date)}はお休みに決まりました（有給などの申請は freee人事労務で）` });
    if (d.decided && f?.status === "work" && d.date <= today && daysUntil(d.date, today) >= -21 && !d.records[me]) out.push({ kind: "record", dayId: d.id, text: `${dayLabel(d.date)}の出勤の記録（目的のふりかえり）を書く` });
    for (const j of d.jobs) if (!j.done && (j.leadId === me || j.withIds.includes(me)) && d.date >= today) out.push({ kind: "job", dayId: d.id, text: `${dayLabel(d.date)}「${j.title}」の立ち会い` });
    if (isCoordinator && st === "deciding") out.push({ kind: "decide", dayId: d.id, text: `${dayLabel(d.date)}の出勤を確定する（締切がすぎました）` });
    if (isCoordinator && d.decided && d.date >= today && Object.values(d.wishes).some((x) => x.change?.status === "open")) out.push({ kind: "change", dayId: d.id, text: `${dayLabel(d.date)}の変更のお願いに答える` });
  }
  return out;
}

/** 名前（名簿にない人は "n:名前" の名前を出す） */
export function nameOf(id: string, roster: RosterPerson[]): string {
  if (id.startsWith("n:")) return id.slice(2);
  return roster.find((p) => p.id === id)?.name ?? "（名簿にありません）";
}

/** 第165便: 名簿外の人（n:名簿外xxxx）や別の書き方の人を、名簿の本人に付け替える（希望・確定・記録・立ち会い・予定・引継ぎ・担当・設定のすべて）。
 *  本人にもう同じ日の分があるときは、本人の分を残す（上書きしない） */
export function remapPerson(plan: KyushinPlan, from: string, to: string): { plan: KyushinPlan; moved: number } {
  if (!from || !to || from === to) return { plan, moved: 0 };
  let moved = 0;
  const swap = (id: string) => {
    if (id === from) {
      moved++;
      return to;
    }
    return id;
  };
  const uniq = (a: string[]) => Array.from(new Set(a.map(swap)));
  const moveKey = <T,>(m: Record<string, T>) => {
    if (!(from in m)) return m;
    const n = { ...m };
    if (!(to in n)) n[to] = n[from];
    delete n[from];
    moved++;
    return n;
  };
  const days = plan.days.map((d) => ({
    ...d,
    training: uniq(d.training),
    events: d.events.map((e) => ({ ...e, people: uniq(e.people) })),
    wishes: moveKey(d.wishes),
    final: moveKey(d.final),
    records: Object.fromEntries(Object.entries(moveKey(d.records)).map(([k, r]) => [k, { ...r, likes: uniq(r.likes), ...(r.comments ? { comments: r.comments.map((c) => ({ ...c, by: swap(c.by) })) } : {}) }])),
    jobs: d.jobs.map((j) => ({ ...j, leadId: swap(j.leadId), withIds: uniq(j.withIds) })),
    decidedBy: swap(d.decidedBy),
  }));
  const handovers = plan.handovers.map((h) => ({ ...h, fromId: swap(h.fromId), legacyKey: h.legacyKey.replace(`|${from}`, `|${to}`) }));
  const config = {
    ...plan.config,
    coordinatorIds: uniq(plan.config.coordinatorIds),
    excluded: uniq(plan.config.excluded),
    workdays: Object.fromEntries(Object.entries(moveKey(plan.config.workdays))),
  };
  return { plan: { ...plan, days, handovers, config }, moved };
}

/** 計画の中に出てくる、名簿にいない人のid（n:〜） */
export function unknownPeople(plan: KyushinPlan, rosterIds: Set<string>): string[] {
  const s = new Set<string>();
  const add = (id: string) => id && !rosterIds.has(id) && id.startsWith("n:") && s.add(id);
  for (const d of plan.days) {
    Object.keys(d.wishes).forEach(add);
    Object.keys(d.final).forEach(add);
    Object.keys(d.records).forEach(add);
    d.training.forEach(add);
    d.jobs.forEach((j) => [j.leadId, ...j.withIds].forEach(add));
  }
  plan.handovers.forEach((h) => add(h.fromId));
  return [...s];
}
