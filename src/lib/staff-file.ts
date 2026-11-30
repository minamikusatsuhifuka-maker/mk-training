// 第11便: スタッフ個人シートの「資格」と「事務長代行のメモ・面談資料」— 型・正規化（純関数）
//
// 保存先は採用資料と同じ RLS全拒否テーブル clinic_hiring_docs（record_type で区別）と
// 非公開バケット hiring-docs。新しいテーブルは作らない（本番でSQLを流さずに使える）。

export const QUAL_TYPE = "qual";
export const DEPUTY_TYPE = "deputy";

/** 資格（1件1行） */
export type Qualification = {
  id: string;
  userId: string;
  name: string;
  /** 取得日 YYYY-MM-DD（空可） */
  acquiredOn: string;
  /** 登録番号・メモ（空可） */
  note: string;
  createdAt: string;
  updatedAt: string;
};

export type DeputyKind = "intake_memo" | "material";

export const DEPUTY_KIND_LABEL: Record<DeputyKind, string> = {
  intake_memo: "入職時面談の事務長代行メモ",
  material: "事務長代行との面談資料",
};

/** 事務長代行のメモ・面談資料（文章とファイル1つまで） */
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
  return {
    id,
    userId,
    name,
    acquiredOn: ymd(g.acquiredOn),
    note: str(g.note, 300),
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

export type HrEvent = {
  id: string;
  userId: string;
  kind: HrEventKind;
  /** 起きた日・予定日 YYYY-MM-DD */
  date: string;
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
