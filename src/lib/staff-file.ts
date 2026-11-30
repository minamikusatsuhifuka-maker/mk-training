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
