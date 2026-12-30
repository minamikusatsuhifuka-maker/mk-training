// 第11便: スタッフのポートフォリオの「資格」と「事務長代行のメモ・面談資料」— 型・正規化（純関数）
//
// 保存先は採用資料と同じ RLS全拒否テーブル clinic_hiring_docs（record_type で区別）と
// 非公開バケット hiring-docs。新しいテーブルは作らない（本番でSQLを流さずに使える）。

export const QUAL_TYPE = "qual";
export const DEPUTY_TYPE = "deputy";

/** 資格（1件1行） */
export type Qualification = {
  id: string;
  userId: string;
  /** 第120便: 種類（免許／資格・認定／賞状・表彰） */
  kind: QualKind;
  name: string;
  /** 取得日 YYYY-MM-DD（空可） */
  acquiredOn: string;
  /** 第120便: 有効期限（あるものだけ） */
  expiresOn: string;
  /** 登録番号・メモ（空可） */
  note: string;
  /** 第120便: 書類の名義（改姓前の書類は旧姓のまま残す） */
  nameOnDoc: string;
  /** 第120便: 写真（非公開の保存場所。古い写真は消さずに「書き換え前」） */
  photos: QualPhoto[];
  /** 第120便: 管理者の承認（承認すると確定） */
  approval: QualApproval;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
};

export type QualKind = "license" | "cert" | "award";
export const QUAL_KINDS: { value: QualKind; label: string; icon: string }[] = [
  { value: "license", label: "免許", icon: "🪪" },
  { value: "cert", label: "資格・認定", icon: "📜" },
  { value: "award", label: "賞状・表彰", icon: "🏅" },
];
export const qualKindLabel = (k: QualKind) => QUAL_KINDS.find((x) => x.value === k)?.label ?? "";
export type QualPhoto = { path: string; name: string; uploadedAt: string; old?: boolean; signedUrl?: string };
export type QualApproval = { status: "pending" | "approved" | "returned"; by: string; byName: string; at: string; note: string };
export const QUAL_PHOTO_MAX = 10;
export const QUAL_PHOTO_MAX_BYTES = 8 * 1024 * 1024;
/** 有効期限が近い（この日数以内）ものを管理者の「今日やること」に出す */
export const QUAL_EXPIRY_NOTICE_DAYS = 60;

export type DeputyKind = "intake_memo" | "material";

export const DEPUTY_KIND_LABEL: Record<DeputyKind, string> = {
  intake_memo: "入職時面談の管理者代行メモ",
  material: "管理者代行との面談資料",
};

/** 管理者代行のメモ・面談資料（文章とファイル1つまで） */
export type DeputyRecord = {
  id: string;
  userId: string;
  kind: DeputyKind;
  title: string;
  body: string;
  /** 面談日など YYYY-MM-DD（空可） */
  date: string;
  /** hiring-docs バケット内のパス（無ければ空） */
  filePath: string;
  fileName: string;
  createdBy: string;
  createdByName: string;
  createdAt: string;
  /** 閲覧時だけ付く10分の署名URL（保存しない） */
  signedUrl?: string;
};

const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const ymd = (v: unknown) => {
  const s = str(v, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : "";
};

export function normalizeQualification(id: string, raw: unknown): Qualification | null {
  if (!raw || typeof raw !== "object") return null;
  const g = raw as Record<string, unknown>;
  const userId = str(g.userId, 80);
  const name = str(g.name, 100);
  if (!userId || !name) return null;
  const kind: QualKind = g.kind === "license" || g.kind === "award" ? g.kind : "cert";
  const photos: QualPhoto[] = Array.isArray(g.photos)
    ? (g.photos as unknown[])
        .map((x) => {
          if (!x || typeof x !== "object") return null;
          const o = x as Record<string, unknown>;
          const path = str(o.path, 400);
          if (!path) return null;
          return { path, name: str(o.name, 200), uploadedAt: str(o.uploadedAt, 40), ...(o.old === true ? { old: true } : {}) };
        })
        .filter((x): x is QualPhoto => !!x)
        .slice(0, QUAL_PHOTO_MAX)
    : [];
  const a = g.approval && typeof g.approval === "object" ? (g.approval as Record<string, unknown>) : null;
  // 第120便より前の記録は管理者が入れたものなので「承認済み」として読む
  const approval: QualApproval = a
    ? { status: a.status === "approved" || a.status === "returned" ? a.status : "pending", by: str(a.by, 200), byName: str(a.byName, 100), at: str(a.at, 40), note: str(a.note, 200) }
    : { status: "approved", by: "", byName: "", at: "", note: "" };
  return {
    id,
    userId,
    kind,
    name,
    acquiredOn: ymd(g.acquiredOn),
    expiresOn: ymd(g.expiresOn),
    note: str(g.note, 300),
    nameOnDoc: str(g.nameOnDoc, 60),
    photos,
    approval,
    createdBy: str(g.createdBy, 200),
    createdAt: str(g.createdAt, 40),
    updatedAt: str(g.updatedAt, 40),
  };
}

export function normalizeDeputyRecord(id: string, raw: unknown): DeputyRecord | null {
  if (!raw || typeof raw !== "object") return null;
  const g = raw as Record<string, unknown>;
  const userId = str(g.userId, 80);
  const kind: DeputyKind = g.kind === "material" ? "material" : g.kind === "intake_memo" ? "intake_memo" : "intake_memo";
  const title = str(g.title, 120);
  const body = str(g.body, 8000);
  const filePath = str(g.filePath, 400);
  if (!userId || (!title && !body && !filePath)) return null;
  return {
    id,
    userId,
    kind,
    title,
    body,
    date: ymd(g.date),
    filePath,
    fileName: str(g.fileName, 200),
    createdBy: str(g.createdBy, 80),
    createdByName: str(g.createdByName, 80),
    createdAt: str(g.createdAt, 40),
  };
}

export function sortQualifications(list: Qualification[]): Qualification[] {
  return [...list].sort((a, b) => (b.acquiredOn || "").localeCompare(a.acquiredOn || "") || a.name.localeCompare(b.name, "ja"));
}

export function sortDeputyRecords(list: DeputyRecord[]): DeputyRecord[] {
  return [...list].sort((a, b) => (b.date || b.createdAt).localeCompare(a.date || a.createdAt));
}

// ─── 第12便: 人事手続き（引っ越し・結婚・産休など）と書類の提出状況 ───
export const HR_EVENT_TYPE = "hr_event";

export type HrEventKind = "join" | "move" | "name" | "dependents" | "maternity" | "leave" | "return" | "retire" | "other";

/** 種類ごとの名前と、ふつう必要になる書類（院の運用に合わせて画面で足し引きできる） */
export const HR_EVENT_KINDS: { kind: HrEventKind; label: string; docs: string[] }[] = [
  {
    kind: "join",
    label: "🌱 入職",
    docs: [
      "雇用契約書・労働条件通知書",
      "誓約書・身元保証書",
      "履歴書・資格証の写し",
      "扶養控除等申告書",
      "給与振込口座の届",
      "通勤経路・通勤手当の届",
      "マイナンバーの届出",
      "健康保険・厚生年金の資格取得",
      "雇用保険の資格取得",
    ],
  },
  { kind: "move", label: "🏠 住所変更（引っ越し）", docs: ["住所変更届", "通勤経路・通勤手当の届"] },
  {
    kind: "name",
    label: "💍 氏名変更（結婚など）",
    docs: ["氏名変更届", "健康保険の氏名変更", "給与振込口座の変更届（必要なとき）"],
  },
  { kind: "dependents", label: "👪 扶養の変更", docs: ["被扶養者（異動）届", "扶養控除等申告書"] },
  {
    kind: "maternity",
    label: "🤱 産休・育休",
    docs: ["産前産後休業取得者申出書", "育児休業等取得者申出書", "出産手当金の申請", "育児休業給付金の申請"],
  },
  { kind: "leave", label: "🌿 休職", docs: ["休職届"] },
  { kind: "return", label: "🔁 復職", docs: ["復職届"] },
  { kind: "retire", label: "👋 退職", docs: ["退職届", "健康保険証の返却", "貸与物の返却", "離職票の手続き"] },
  { kind: "other", label: "📌 その他", docs: [] },
];

export function hrEventLabel(kind: HrEventKind): string {
  return HR_EVENT_KINDS.find((k) => k.kind === kind)?.label ?? "📌 その他";
}

export type HrDoc = { name: string; submitted: boolean; submittedOn: string };

/**
 * 第68便: 産休・育休・休職の「期間」（大手企業の人事台帳と同じ項目）。日付は YYYY-MM-DD
 * 産休・育休：出産予定日／産前休業の開始／出産日／産後休業の終わり／育休の開始・終わり（予定）／復職（予定）
 * 休職：開始／終わり（予定）／復職（予定）
 */
export const HR_PERIOD_FIELDS: Partial<Record<HrEventKind, { key: string; label: string }[]>> = {
  maternity: [
    { key: "dueDate", label: "出産予定日" },
    { key: "prenatalStart", label: "産前休業の開始" },
    { key: "birthDate", label: "出産日" },
    { key: "postnatalEnd", label: "産後休業の終わり" },
    { key: "childcareStart", label: "育休の開始" },
    { key: "childcareEnd", label: "育休の終わり（予定）" },
    { key: "returnDate", label: "復職（予定）" },
  ],
  leave: [
    { key: "start", label: "休職の開始" },
    { key: "end", label: "休職の終わり（予定）" },
    { key: "returnDate", label: "復職（予定）" },
  ],
};

/**
 * 第163便: 予定（仮）と実績を分けて持つ。予定は今までのキー（そのまま使える）、実績は「〜Actual」。
 * 出産は 予定＝dueDate／実績＝birthDate（今までどおり）。判定は「実績があれば実績、なければ予定」。
 */
export const HR_MILESTONES: Partial<Record<HrEventKind, { label: string; plan: string; actual: string; hint?: string }[]>> = {
  maternity: [
    { label: "出産", plan: "dueDate", actual: "birthDate", hint: "予定日／出産日" },
    { label: "産前休業の開始", plan: "prenatalStart", actual: "prenatalStartActual" },
    { label: "産後休業の終わり", plan: "postnatalEnd", actual: "postnatalEndActual" },
    { label: "育休の開始", plan: "childcareStart", actual: "childcareStartActual" },
    { label: "育休の終わり", plan: "childcareEnd", actual: "childcareEndActual" },
    { label: "復職", plan: "returnDate", actual: "returnDateActual" },
  ],
  leave: [
    { label: "休職の開始", plan: "start", actual: "startActual" },
    { label: "休職の終わり", plan: "end", actual: "endActual" },
    { label: "復職", plan: "returnDate", actual: "returnDateActual" },
  ],
};

/** 判定に使う日付（実績があれば実績、なければ予定）。出産は birthDate を残す（今までの計算と同じ） */
export function effectivePeriods(kind: HrEventKind, p: Record<string, string>): Record<string, string> {
  const out = { ...p };
  for (const m of HR_MILESTONES[kind] ?? []) {
    if (m.plan === "dueDate") continue;
    if (p[m.actual]) out[m.plan] = p[m.actual];
  }
  return out;
}

/** 第163便: 出産日が決まったら、産後休業・育休・復職の予定を出産日で計算し直す（実績・産前休業の開始・予定日は変えない） */
export function recalcFromBirth(p: Record<string, string>): Record<string, string> {
  if (!p.birthDate) return p;
  const n = { ...p };
  n.postnatalEnd = addDays(p.birthDate, 56);
  n.childcareStart = addDays(n.postnatalEnd, 1);
  const y = Number(p.birthDate.slice(0, 4)) + 1;
  n.childcareEnd = addDays(`${y}${p.birthDate.slice(4)}`, -1);
  n.returnDate = addDays(n.childcareEnd, 1);
  return n;
}

const addDays = (d: string, n: number) => {
  const t = new Date(`${d}T00:00:00Z`);
  t.setUTCDate(t.getUTCDate() + n);
  return t.toISOString().slice(0, 10);
};

/**
 * 法律の目安で、空いている日付を埋める（入っている日付は変えない）
 * - 産前休業：出産予定日の6週前（42日前）から
 * - 産後休業：出産日の翌日から8週（56日）まで
 * - 育休：産後休業の翌日から、子が1歳になる前日まで
 * 実際の日付は、本人の申出と書類で必ず確かめる
 */
export function fillMaternityDates(p: Record<string, string>): Record<string, string> {
  const n = { ...p };
  if (n.dueDate && !n.prenatalStart) n.prenatalStart = addDays(n.dueDate, -41);
  // 第115便: 出産日がまだのときは予定日で仮に計算（出産日を入れたら計算し直す）
  const base = n.birthDate || n.dueDate || "";
  if (base && !n.postnatalEnd) n.postnatalEnd = addDays(base, 56);
  if (n.postnatalEnd && !n.childcareStart) n.childcareStart = addDays(n.postnatalEnd, 1);
  if (base && !n.childcareEnd) {
    const y = Number(base.slice(0, 4)) + 1;
    n.childcareEnd = addDays(`${y}${base.slice(4)}`, -1);
  }
  if (n.childcareEnd && !n.returnDate) n.returnDate = addDays(n.childcareEnd, 1);
  return n;
}

/**
 * 第114便: 予定日・出産日を変えたら、そこから決まる日付を自動で入れ直す。
 * 手で別の日に直してある日付（前の自動計算と違う日）は、そのまま残す。予定日は予定日として残す。
 */
export function autoMaternityDates(prev: Record<string, string>, next: Record<string, string>): Record<string, string> {
  const derive = (p: Record<string, string>) => {
    const o: Record<string, string> = {};
    if (p.dueDate) o.prenatalStart = addDays(p.dueDate, -41);
    // 第115便: 予定日を入れた時点で、出産日以外の日を仮に全部入れる（予定日で計算）。出産日を入れたら出産日で計算し直す
    const base = p.birthDate || p.dueDate;
    if (base) {
      o.postnatalEnd = addDays(base, 56);
      o.childcareStart = addDays(o.postnatalEnd, 1);
      const y = Number(base.slice(0, 4)) + 1;
      o.childcareEnd = addDays(`${y}${base.slice(4)}`, -1);
      o.returnDate = addDays(o.childcareEnd, 1);
    }
    return o;
  };
  const before = derive(prev);
  const after = derive(next);
  const out = { ...next };
  for (const k of Object.keys(after)) {
    const untouched = !next[k] || next[k] === before[k];
    if (untouched) out[k] = after[k];
  }
  return out;
}

/** いま、どの期間にいるか（産前休業中・産後休業中・育休中・休職中・復職予定 など） */
export function hrPeriodNow(e: HrEvent, today: string): string {
  const p = effectivePeriods(e.kind, e.periods);
  const inR = (a?: string, b?: string) => !!a && a <= today && (!b || today <= b);
  if (e.kind === "maternity") {
    if (inR(p.prenatalStart, p.birthDate || p.dueDate)) return "産前休業中";
    const b = p.birthDate || p.dueDate;
    if (inR(b ? addDays(b, 1) : "", p.postnatalEnd)) return "産後休業中";
    if (inR(p.childcareStart, p.childcareEnd)) return "育休中";
    if (p.returnDate && today < p.returnDate && p.prenatalStart && today < p.prenatalStart) return "産休の前";
    if (p.returnDate && today >= p.returnDate) return "復職ずみ";
    return "";
  }
  if (e.kind === "leave") {
    if (inR(p.start, p.end)) return "休職中";
    if (p.returnDate && today >= p.returnDate) return "復職ずみ";
  }
  return "";
}

export type HrEvent = {
  id: string;
  userId: string;
  kind: HrEventKind;
  /** 起きた日・予定日 YYYY-MM-DD */
  date: string;
  /** 第68便: 期間の日付（産休・育休・休職） */
  periods: Record<string, string>;
  note: string;
  docs: HrDoc[];
  createdAt: string;
  updatedAt: string;
};

export function normalizeHrEvent(id: string, raw: unknown): HrEvent | null {
  if (!raw || typeof raw !== "object") return null;
  const g = raw as Record<string, unknown>;
  const userId = str(g.userId, 80);
  if (!userId) return null;
  const kind = (HR_EVENT_KINDS.some((k) => k.kind === g.kind) ? g.kind : "other") as HrEventKind;
  const docs: HrDoc[] = Array.isArray(g.docs)
    ? g.docs
        .map((d) => {
          const o = (d ?? {}) as Record<string, unknown>;
          const name = str(o.name, 80);
          return name ? { name, submitted: o.submitted === true, submittedOn: ymd(o.submittedOn) } : null;
        })
        .filter((d): d is HrDoc => !!d)
        .slice(0, 20)
    : [];
  return {
    id,
    userId,
    kind,
    date: ymd(g.date),
    periods: (() => {
      const src = (g.periods && typeof g.periods === "object" ? g.periods : {}) as Record<string, unknown>;
      const out: Record<string, string> = {};
      for (const f of HR_PERIOD_FIELDS[kind] ?? []) {
        const v = ymd(src[f.key]);
        if (v) out[f.key] = v;
      }
      // 第163便: 実績の日付
      for (const m of HR_MILESTONES[kind] ?? []) {
        const v = ymd(src[m.actual]);
        if (v) out[m.actual] = v;
      }
      return out;
    })(),
    note: str(g.note, 1000),
    docs,
    createdAt: str(g.createdAt, 40),
    updatedAt: str(g.updatedAt, 40),
  };
}

export function pendingDocCount(e: HrEvent): number {
  return e.docs.filter((d) => !d.submitted).length;
}

export function sortHrEvents(list: HrEvent[]): HrEvent[] {
  return [...list].sort((a, b) => (b.date || b.createdAt).localeCompare(a.date || a.createdAt));
}
