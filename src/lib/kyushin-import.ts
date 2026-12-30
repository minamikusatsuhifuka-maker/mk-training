// 第155便: 今の休診日アプリ（kyushin-dandori）のバックアップを、ポータルの休診日へ移す（純関数）
// - 人は名前でポータルの名簿と照らし合わせる（表記ゆれは formatPersonName でそろえる）。合わない人は mapping で選ぶ／名前のまま残す
// - 何度取り込んでも重ならない（今のアプリの id＝legacyId で上書き）。ポータルで新しく入れた日は消さない
// - 取り込む前後の数を返し、画面で照らし合わせる
import { normalizePlan, newKyId, type Choice, type DayRecord, type Final, type Handover, type KyushinDay, type KyushinPlan, type Part, type RosterPerson, type Wish } from "@/lib/kyushin";

type O = Record<string, unknown>;
const o = (v: unknown): O => (v && typeof v === "object" && !Array.isArray(v) ? (v as O) : {});
const a = (v: unknown): O[] => (Array.isArray(v) ? v.map(o) : []);
const s = (v: unknown) => (typeof v === "string" ? v : "");
const hm = (v: unknown) => (typeof v === "string" && /^\d{2}:\d{2}/.test(v) ? v.slice(0, 5) : "");

export type LegacyStaff = { id: string; name: string };
export type ImportPreview = {
  ok: boolean;
  error?: string;
  exportedAt: string;
  people: { legacyId: string; name: string; matched: string; matchedName: string }[];
  before: Record<string, number>; // 今のアプリの数
  after: Record<string, number>; // 取り込んだあとのポータルの数（今のアプリから来た分）
  perDay: { date: string; wishesBefore: number; wishesAfter: number; recordsBefore: number; recordsAfter: number }[];
};

/**
 * 取り込むファイル（第156便：2つまとめて渡せる）
 * - 今のアプリの「管理 › 書き出す › バックアップ（JSON）」（kyu_days などが入っている）
 * - 名前の対応ファイル kyushin-names-*.json（今のアプリの人の id と名前・勤務曜日・調整役・引継ぎの状態）
 * 第155便の1つにまとめた形 { backup, staff, members, handovers, coordinator } も読める
 */
export function readLegacy(input: unknown) {
  // 第171便: 旧院内アプリの全データ（[{ all_data: {...} }] または { all_data }）も、そのまま読める
  const unwrap = (x: O): O => (x.all_data && typeof x.all_data === "object" ? o(x.all_data) : x);
  const files = (Array.isArray(input) ? input.map(o) : [o(input)]).map(unwrap);
  for (const x of files) {
    if (!x.kyu_days || !Array.isArray(x.staff)) continue;
    // 全データの形 → 名前の対応（staff.name）・勤務曜日と対象（kyu_staff_info）・引継ぎの状態（kyu_handover_states）・調整役（kyu_settings）を組み立てる
    // ※ kyu_settings の合言葉・カレンダーの鍵（feed_token・gcal_ics_url）は読まない
    const info = a(x.kyu_staff_info);
    const set = a(x.kyu_settings)[0] ?? {};
    return {
      backup: x,
      staff: a(x.staff).map((p) => ({ id: s(p.id), name: s(p.name) })).filter((p) => p.id && p.name),
      members: info.map((m) => ({ id: s(m.staff_id), 勤務曜日: Array.isArray(m.work_days) ? m.work_days : [], 対象: m.excluded !== true })),
      handovers: [] as O[],
      handoverStatus: new Map(a(x.kyu_handover_states).map((h) => [s(h.source), s(h.status)])),
      coordinator: { id: s(set.coordinator_staff_id) } as O,
      exportedAt: "",
    };
  }
  const f: O = {};
  for (const x of files) {
    if (x.backup) Object.assign(f, x);
    else if (x.kyu_days) f.backup = x;
    else if (x.kind === "kyushin-names" || x.staff) Object.assign(f, { staff: x.staff, members: x.members, coordinator: x.coordinator, handoverStatus: x.handoverStatus });
  }
  const backup = o(f.backup);
  const staff: LegacyStaff[] = a(f.staff).map((x) => ({ id: s(x.id), name: s(x["名前"]) })).filter((x) => x.id && x.name);
  return {
    backup,
    staff,
    members: a(f.members),
    handovers: a(f.handovers),
    handoverStatus: new Map(a(f.handoverStatus).map((h) => [s(h.source), s(h["状態"])])),
    coordinator: o(f.coordinator),
    exportedAt: s(backup["書き出した日時"]),
  };
}

export function matchPeople(staff: LegacyStaff[], roster: RosterPerson[], formatName: (n: string) => string, mapping: Record<string, string> = {}) {
  const byName = new Map(roster.map((p) => [formatName(p.name), p]));
  return staff.map((x) => {
    const pick = mapping[x.id];
    const hit = pick ? roster.find((p) => p.id === pick) : byName.get(formatName(x.name));
    return { legacyId: x.id, name: formatName(x.name), matched: hit?.id ?? `n:${formatName(x.name)}`, matchedName: hit?.name ?? "" };
  });
}

export function importLegacy(
  file: unknown,
  current: KyushinPlan,
  roster: RosterPerson[],
  formatName: (n: string) => string,
  mapping: Record<string, string> = {},
): { plan: KyushinPlan; preview: ImportPreview } {
  const L = readLegacy(file);
  const days = a(L.backup.kyu_days);
  const empty: ImportPreview = { ok: false, exportedAt: L.exportedAt, people: [], before: {}, after: {}, perDay: [] };
  if (!days.length) return { plan: current, preview: { ...empty, error: "休診日アプリのバックアップ（JSON）が見つかりません。今のアプリの「管理 › 書き出す › バックアップ（JSON）」で保存したファイルも選んでください" } };
  if (!L.staff.length) return { plan: current, preview: { ...empty, error: "名前の対応ファイル（kyushin-names-…json）も一緒に選んでください（今のアプリの人と、ポータルの名簿を合わせるために使います）" } };

  const people = matchPeople(L.staff, roster, formatName, mapping);
  const pid = (legacy: unknown) => {
    const id = s(legacy);
    return people.find((p) => p.legacyId === id)?.matched ?? (id ? `n:名簿外${id.slice(0, 4)}` : "");
  };
  const wishes = a(L.backup.kyu_wishes);
  const reports = a(L.backup.kyu_reports);
  const events = a(L.backup.kyu_events);
  const visits = a(L.backup.kyu_visits);
  const jobsMaster = new Map(a(L.backup.kyu_jobs).map((j) => [s(j.id), s(j.name)]));

  const plan = normalizePlan(JSON.parse(JSON.stringify(current)));
  const byLegacy = new Map(plan.days.map((d) => [d.legacyId, d]));

  for (const d of days) {
    const legacyId = s(d.id);
    const old = byLegacy.get(legacyId);
    const dayWishes = wishes.filter((w) => s(w.day_id) === legacyId);
    const decided = !!s(d.adjusted_at);
    const w: Record<string, Wish> = {};
    const fin: Record<string, Final> = {};
    for (const x of dayWishes) {
      const id = pid(x.staff_id);
      if (!id) continue;
      const choice: Choice = x.wish === "want" ? "yes" : x.wish === "either" ? "either" : x.wish === "no" ? "no" : "consult";
      const part: Part = x.part === "am" || x.part === "pm" ? x.part : "all";
      const comment = s(x.comment);
      const reqWish = s(x.req_wish);
      w[id] = {
        choice,
        part,
        purpose: choice === "yes" ? comment : "",
        consult: choice === "consult" ? comment : "",
        note: choice === "yes" || choice === "consult" ? s(x.result_note) : comment,
        at: s(x.updated_at),
        leaveApplied: x.leave_applied === true,
        change: reqWish
          ? { choice: reqWish === "want" ? "yes" : reqWish === "no" ? "no" : reqWish === "either" ? "either" : "consult", part: x.req_part === "am" || x.req_part === "pm" ? x.req_part : "all", note: s(x.req_note), at: s(x.req_at), status: x.req_status === "ok" || x.req_status === "approved" ? "ok" : x.req_status === "ng" || x.req_status === "rejected" ? "ng" : "open", reply: s(x.req_reply) }
          : null,
      };
      if (decided) fin[id] = choice === "yes" && x.adjusted_out !== true ? { status: "work", part, note: s(x.result_note) } : { status: "off", part: "all", note: s(x.result_note) };
    }
    const rec: Record<string, DayRecord> = {};
    for (const r of reports.filter((r) => s(r.day_id) === legacyId)) {
      const id = pid(r.staff_id);
      if (!id) continue;
      rec[id] = {
        from: hm(r.work_from),
        to: hm(r.work_to),
        score: [1, 2, 3].includes(Number(r.score)) ? Number(r.score) : 0,
        purpose: s(r.goal),
        review: [s(r.result), s(r.review)].filter(Boolean).join("\n"),
        handover: s(r.handover),
        at: s(r.updated_at),
        // 第171便: 👍（kyu_report_likes）とコメント（kyu_report_comments）も移す。ポータルで付いた👍は残す
        likes: Array.from(new Set([...(old?.records[id]?.likes ?? []), ...a(L.backup.kyu_report_likes).filter((l) => s(l.report_id) === s(r.id)).map((l) => pid(l.staff_id)).filter(Boolean)])),
        ...(() => {
          const cm = a(L.backup.kyu_report_comments).filter((c) => s(c.report_id) === s(r.id)).map((c) => ({ by: pid(c.staff_id), text: s(c.body), at: s(c.created_at) }));
          const prev = old?.records[id]?.comments ?? [];
          const all = [...prev, ...cm.filter((c) => !prev.some((p) => p.at === c.at && p.text === c.text))];
          return all.length ? { comments: all } : {};
        })(),
      };
      // 記録はあるが確定に入っていない人（予定外に出勤した人）は、出勤として残す
      if (decided && !fin[id]) fin[id] = { status: "work", part: "all", note: "予定外に出勤" };
    }
    const day: KyushinDay = {
      id: old?.id ?? newKyId("day"),
      date: s(d.day),
      kind: d.kind === "work" ? "work" : "closed",
      allDay: d.all_day !== false,
      start: hm(d.start_time),
      end: hm(d.end_time),
      reason: s(d.reason),
      deadline: s(d.wish_deadline),
      memo: [s(d.memo), s(d.training_note), s(d.adjust_note)].filter(Boolean).join("\n"),
      training: (Array.isArray(d.training_staff) ? d.training_staff : []).map(pid).filter(Boolean),
      events: events
        .filter((e) => s(e.day_id) === legacyId)
        .map((e) => ({ title: [s(e.title), s(e.memo)].filter(Boolean).join("：").slice(0, 80), start: hm(e.start_time), end: hm(e.end_time), people: (Array.isArray(e.staff_ids) ? e.staff_ids : []).map(pid).filter(Boolean) })),
      wishes: { ...(old?.wishes ?? {}), ...w },
      decided: old?.decided || decided,
      decidedAt: old?.decidedAt || s(d.adjusted_at),
      decidedBy: old?.decidedBy || (d.adjusted_by ? pid(d.adjusted_by) : ""),
      final: { ...(old?.final ?? {}), ...fin },
      records: { ...(old?.records ?? {}), ...rec },
      jobs: visits
        .filter((v) => s(v.day_id) === legacyId)
        .map((v) => ({ id: `legacy_${s(v.id)}`, title: s(v.title) || jobsMaster.get(s(v.job_id)) || s(v.vendor) || "立ち会い", start: hm(v.start_time), end: hm(v.end_time), leadId: pid(v.lead_staff_id), withIds: v.learner_staff_id ? [pid(v.learner_staff_id)] : [], done: v.status === "done", afterMemo: [s(v.note), s(v.result)].filter(Boolean).join("\n") })),
      gcalId: old?.gcalId ?? "",
      legacyId,
    };
    if (old) plan.days = plan.days.map((x) => (x.id === old.id ? day : x));
    else plan.days.push(day);
  }
  plan.days.sort((x, y) => x.date.localeCompare(y.date));

  // 引継ぎ（今のアプリの一覧。終わったものも残す）
  const dayIdOfLegacy = (lid: string) => plan.days.find((d) => d.legacyId === lid)?.id ?? "";
  // 第156便：今のアプリのバックアップ（出勤の記録の引継ぎ・立ち会いの終わったあとのメモ）から作り、状態は名前の対応ファイルから
  if (!L.handovers.length) {
    for (const r of reports) {
      if (!s(r.handover)) continue;
      const day = days.find((d) => s(d.id) === s(r.day_id));
      L.handovers.push({ source: `report:${s(r.id)}`, 本文: s(r.handover), 名前: people.find((p) => p.legacyId === s(r.staff_id))?.name ?? "", 日付: s(day?.day), 状態: L.handoverStatus.get(`report:${s(r.id)}`) ?? "open", 入れた日id: "" });
    }
    for (const v of visits) {
      if (!s(v.result)) continue;
      const day = days.find((d) => s(d.id) === s(v.day_id));
      L.handovers.push({ source: `visit:${s(v.id)}`, 本文: s(v.result), 名前: people.find((p) => p.legacyId === s(v.lead_staff_id))?.name ?? "", 日付: s(day?.day), 状態: L.handoverStatus.get(`visit:${s(v.id)}`) ?? "open", 入れた日id: "" });
    }
  }
  for (const h of L.handovers) {
    const text = s(h["本文"]);
    if (!text) continue;
    const key = `${s(h.source)}|${s(h["日付"])}|${text.slice(0, 40)}`;
    const nameId = people.find((p) => p.name === formatName(s(h["名前"])))?.matched ?? (s(h["名前"]) ? `n:${formatName(s(h["名前"]))}` : "");
    const st = s(h["状態"]);
    const item: Handover = { id: newKyId("ho"), fromId: nameId, text, date: /^\d{4}-\d{2}-\d{2}$/.test(s(h["日付"])) ? s(h["日付"]) : "", status: /終|done/.test(st) ? "done" : s(h["入れた日id"]) ? "scheduled" : "open", dayId: dayIdOfLegacy(s(h["入れた日id"])), at: "", legacyKey: key };
    const i = plan.handovers.findIndex((x) => x.legacyKey === key);
    if (i >= 0) plan.handovers[i] = { ...item, id: plan.handovers[i].id };
    else plan.handovers.push(item);
  }

  // 調整役・勤務曜日・対象外
  const coord = s(L.coordinator.id);
  if (coord) {
    const c = pid(coord);
    if (c && !c.startsWith("n:") && !plan.config.coordinatorIds.includes(c)) plan.config.coordinatorIds.push(c);
  }
  for (const m of L.members) {
    const id = pid(m.id);
    if (!id || id.startsWith("n:")) continue;
    const wd = (Array.isArray(m["勤務曜日"]) ? m["勤務曜日"] : []).map((x) => ("日月火水木金土".indexOf(String(x)) >= 0 ? "日月火水木金土".indexOf(String(x)) : Number(x))).filter((n) => Number.isInteger(n) && n >= 0 && n <= 6);
    if (wd.length) plan.config.workdays[id] = wd;
    if (m["対象"] === false && !plan.config.excluded.includes(id)) plan.config.excluded.push(id);
  }

  // 照らし合わせ
  const legacyDays = new Set(days.map((d) => s(d.id)));
  const mine = plan.days.filter((d) => legacyDays.has(d.legacyId));
  const likesOld = a(L.backup.kyu_report_likes).filter((l) => reports.some((r) => s(r.id) === s(l.report_id))).length;
  const commentsOld = a(L.backup.kyu_report_comments).length;
  const before = { 休診日: days.length, 希望: wishes.length, 出勤の記録: reports.length, 立ち会い: visits.length, 予定: events.length, 引継ぎ: L.handovers.filter((h) => s(h["本文"])).length, ...(likesOld || commentsOld ? { "記録への👍": likesOld, "記録へのコメント": commentsOld } : {}) };
  const after = {
    休診日: mine.length,
    希望: mine.reduce((n, d) => n + Object.keys(d.wishes).filter((k) => wishes.some((w) => s(w.day_id) === d.legacyId && pid(w.staff_id) === k)).length, 0),
    出勤の記録: mine.reduce((n, d) => n + Object.keys(d.records).filter((k) => reports.some((r) => s(r.day_id) === d.legacyId && pid(r.staff_id) === k)).length, 0),
    立ち会い: mine.reduce((n, d) => n + d.jobs.filter((j) => j.id.startsWith("legacy_")).length, 0),
    予定: mine.reduce((n, d) => n + d.events.length, 0),
    引継ぎ: plan.handovers.filter((h) => h.legacyKey).length,
    ...(likesOld || commentsOld
      ? {
          // 旧アプリから来た👍の数（ポータルで付いた分は数えない）
          "記録への👍": mine.reduce((n, d) => n + reports.filter((r) => s(r.day_id) === d.legacyId).reduce((m, r) => m + a(L.backup.kyu_report_likes).filter((l) => s(l.report_id) === s(r.id) && (d.records[pid(r.staff_id)]?.likes ?? []).includes(pid(l.staff_id))).length, 0), 0),
          "記録へのコメント": mine.reduce((n, d) => n + Object.values(d.records).reduce((m, r) => m + (r.comments?.length ?? 0), 0), 0),
        }
      : {}),
  };
  const perDay = days.map((d) => {
    const lid = s(d.id);
    const p = mine.find((x) => x.legacyId === lid);
    return {
      date: s(d.day),
      wishesBefore: wishes.filter((w) => s(w.day_id) === lid).length,
      wishesAfter: p ? Object.keys(p.wishes).length : 0,
      recordsBefore: reports.filter((r) => s(r.day_id) === lid).length,
      recordsAfter: p ? Object.keys(p.records).length : 0,
    };
  });
  return { plan, preview: { ok: true, exportedAt: L.exportedAt, people, before, after, perDay } };
}
