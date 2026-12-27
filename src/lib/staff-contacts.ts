import { maternityPlan, type MaternityInput } from "./maternity";
import { normAddress, normEmail, normKana, normName, normTel, normText, normZip } from "@/lib/text-normalize";
// スタッフ連絡先（指示書169）— 型・正規化・クライアント呼び出し
//
// 【この機能が扱うもの】
// 本人の連絡先（住所・電話・私用メール・生年月日・入職日・備考）と、
// 緊急連絡先／保証人（氏名・続柄・電話・備考）。
//
// 【保存しないもの（169-2-3）— 項目として存在させない】
//   ・マイナンバー
//   ・銀行口座番号
//   ・保険証番号
//   ・家族の住所・生年月日・勤務先
// これらは「入力させない」ではなく **型に無い**。必要な場面はこのアプリの外で扱う。
// 指示書154の患者情報最小化（患者氏名フィールドを作らない）と同じ考え方で、
// 上のどれかを足したくなったときは、まず指示書に立ち返ること。
//
// 【緊急連絡先を最小限にする理由（169-2-2）】
// 登録される家族・保証人は、自分の情報がアプリに入っていることを知らない可能性がある。
// 目的は「緊急時に連絡が取れること」だけなので、それ以上の項目を持たない。

/** 緊急連絡先・保証人（第三者の情報。最小限） */
export type EmergencyContact = {
  /** 氏名 */
  name: string;
  /** 続柄（母・配偶者 など） */
  relation: string;
  /** 電話番号 */
  phone: string;
  /** 備考（自由記述） */
  memo: string;
};

/**
 * 家族構成（本人申告・指示書179 D）。**続柄・人数・備考だけ**。
 * 家族の住所・勤務先・生年月日の欄は作らない（169の決定を維持）。
 * 管理者のみ表示（169で指名された閲覧者にも見せない）＝サーバーが返す前に落とす。
 * 評価には使わない。カルテ（179 A）の年表・検索・絞り込みには出さない。
 */
export type FamilyMember = {
  /** 続柄（配偶者・子 など） */
  relation: string;
  /** 人数（空は未記入） */
  count: string;
  /** 備考（自由記述・本人が申告した範囲） */
  memo: string;
};

export type StaffContact = {
  id: string;
  /**
   * アカウント（Supabase Auth の userId）との紐付け。
   * 空でも登録できる（アカウントをまだ作っていない人・作らない人のため）。
   * 退職者（無効化アカウント）の判定にもこの値を使う。
   */
  userId: string;
  /** 氏名（必須） */
  name: string;
  /** ふりがな（184で追加・任意） */
  kana: string;
  /**
   * 第107便: 書類上の氏名（結婚などで改姓し、仕事では旧姓を使う人）。空なら氏名と同じ。
   * 画面の表示・名簿・タスクは「氏名」（仕事の名前）のまま。人事・労務の書類にはこちらを使う。
   */
  legalName?: string;
  legalKana?: string;
  /** 第108便: 出産予定日など（入れると産前・産後・育休の期間と在籍区分が自動で決まる） */
  dueDate?: string;
  birthDate?: string;
  multiple?: boolean;
  childcareEnd?: string;
  /** 第110便: 実際に休みに入った日（入れると、その日から休業中として一覧などに出る） */
  leaveStart?: string;
  /** 住所 */
  /** 郵便番号 123-4567（第68便） */
  zip: string;
  address: string;
  /** 電話番号（携帯） */
  phoneMobile: string;
  /** 電話番号（自宅） */
  phoneHome: string;
  /** メールアドレス（アカウントとは別の私用のもの） */
  privateEmail: string;
  /** 生年月日 YYYY-MM-DD */
  birthday: string;
  /** 入職日 YYYY-MM-DD */
  joinedOn: string;
  /**
   * 在籍区分（第5便）。**ログインの可否（アカウントの無効化）とは別**の事務情報。
   * 産休・育休・休職は在籍のまま区分だけ変える（退職やアカウント無効として扱わない）。
   * 旧データに無いときは「在籍」として扱う。
   */
  employment: EmploymentStatus;
  /** 備考（自由記述） */
  memo: string;
  /** 緊急連絡先・保証人（複数可） */
  emergency: EmergencyContact[];
  /** 家族構成（本人申告・管理者のみ・179 D） */
  family: FamilyMember[];
  createdAt: string;
  updatedAt: string;
};

export type EmploymentStatus = "active" | "maternity" | "leave" | "left";
export const EMPLOYMENT_OPTIONS: { value: EmploymentStatus; label: string; badge?: string }[] = [
  { value: "active", label: "在籍" },
  { value: "maternity", label: "産前・産後休業／育休", badge: "🤱 産休・育休" },
  { value: "leave", label: "休職", badge: "🌿 休職" },
  { value: "left", label: "退職", badge: "退職" },
];
export function employmentLabel(v: EmploymentStatus): string {
  return EMPLOYMENT_OPTIONS.find((o) => o.value === v)?.label ?? "在籍";
}
export function normalizeEmployment(v: unknown): EmploymentStatus {
  return EMPLOYMENT_OPTIONS.some((o) => o.value === v) ? (v as EmploymentStatus) : "active";
}

export const NAME_MAX = 60;
export const ADDRESS_MAX = 200;
export const PHONE_MAX = 30;
export const EMAIL_MAX = 200;
export const MEMO_MAX = 1000;
export const RELATION_MAX = 20;
/** 緊急連絡先の上限（本人・保証人・予備で足りる） */
export const EMERGENCY_MAX = 3;
/** 家族構成の行数上限（続柄ごとに1行） */
export const FAMILY_MAX = 6;
export const FAMILY_MEMO_MAX = 200;

function text(v: unknown, max: number): string {
  return typeof v === "string" ? v.slice(0, max) : "";
}

/** YYYY-MM-DD だけを通す（それ以外は空） */
export function ymd(v: unknown): string {
  if (typeof v !== "string") return "";
  const s = v.trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : "";
}

function normalizeEmergency(raw: unknown): EmergencyContact[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .slice(0, EMERGENCY_MAX)
    .map((v) => {
      const g = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
      return {
        name: normName(text(g.name, NAME_MAX)),
        relation: normText(text(g.relation, RELATION_MAX)),
        phone: normTel(text(g.phone, PHONE_MAX)),
        memo: text(g.memo, MEMO_MAX),
      };
    })
    // 全部空の行は保存しない（編集画面で行だけ足したときのゴミを残さない）
    .filter((e) => e.name || e.relation || e.phone || e.memo);
}

function normalizeFamily(raw: unknown): FamilyMember[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .slice(0, FAMILY_MAX)
    .map((v) => {
      const g = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
      const countRaw = typeof g.count === "number" ? String(g.count) : text(g.count, 3).trim();
      return {
        relation: text(g.relation, RELATION_MAX).trim(),
        // 人数は 0〜99 の整数だけ（それ以外は未記入）
        count: /^\d{1,2}$/.test(countRaw) ? String(Number(countRaw)) : "",
        memo: text(g.memo, FAMILY_MEMO_MAX),
      };
    })
    .filter((f) => f.relation || f.count || f.memo);
}

/** 管理者以外へ返す形（家族構成を落とす・179 D）。型は保ったまま中身を空にする */
export function withoutFamily(c: StaffContact): StaffContact {
  return { ...c, family: [] };
}

function autoEmployment(cur: EmploymentStatus, m: MaternityInput): EmploymentStatus {
  if (!m.dueDate || cur === "left" || cur === "leave") return cur;
  const p = maternityPlan(m);
  if (!p) return cur;
  if (p.phase === "prenatal" || p.phase === "postnatal" || p.phase === "childcare") return "maternity";
  // 第110便: 休みに入る前は、手で決めた区分のまま（早めに休みに入った人を「在籍」に戻さない）。育休が終わったら「在籍」
  return p.phase === "after" ? "active" : cur;
}

export function normalizeStaffContact(
  id: string,
  raw: unknown
): StaffContact | null {
  if (!raw || typeof raw !== "object") return null;
  const g = raw as Record<string, unknown>;
  // 第59便: 入れ方にかかわらず同じ形にそろえる（text-normalize）
  const name = normName(text(g.name, NAME_MAX));
  if (!name) return null; // 氏名が無い行は表示できない
  return {
    id,
    userId: text(g.userId, 100),
    name,
    kana: normKana(text(g.kana, NAME_MAX)),
    legalName: normName(text(g.legalName, NAME_MAX)),
    legalKana: normKana(text(g.legalKana, NAME_MAX)),
    zip: normZip(text(g.zip, 10)),
    address: normAddress(text(g.address, ADDRESS_MAX)),
    phoneMobile: normTel(text(g.phoneMobile, PHONE_MAX)),
    phoneHome: normTel(text(g.phoneHome, PHONE_MAX)),
    privateEmail: normEmail(text(g.privateEmail, EMAIL_MAX)),
    birthday: ymd(g.birthday),
    joinedOn: ymd(g.joinedOn),
    // 第108便: 出産予定日があるときは、今日の日付で在籍区分を自動で決める（休業中＝産休・育休／終わったら在籍）。退職・休職は手で決めたまま
    employment: autoEmployment(normalizeEmployment(g.employment), { dueDate: ymd(g.dueDate), birthDate: ymd(g.birthDate), multiple: g.multiple === true, childcareEnd: ymd(g.childcareEnd), leaveStart: ymd(g.leaveStart) }),
    leaveStart: ymd(g.leaveStart),
    dueDate: ymd(g.dueDate),
    birthDate: ymd(g.birthDate),
    multiple: g.multiple === true,
    childcareEnd: ymd(g.childcareEnd),
    memo: text(g.memo, MEMO_MAX),
    emergency: normalizeEmergency(g.emergency),
    family: normalizeFamily(g.family),
    createdAt: text(g.createdAt, 40),
    updatedAt: text(g.updatedAt, 40),
  };
}

export function emptyStaffContact(): StaffContact {
  return {
    id: "",
    userId: "",
    name: "",
    kana: "",
    zip: "",
    address: "",
    phoneMobile: "",
    phoneHome: "",
    privateEmail: "",
    birthday: "",
    joinedOn: "",
    employment: "active",
    memo: "",
    emergency: [],
    family: [],
    createdAt: "",
    updatedAt: "",
  };
}

// ─── 並び替え・絞り込み（純関数）───

/** 氏名の五十音順（同名は登録順）。並び替えの選択肢は設けない */
export function sortStaffContacts(list: StaffContact[]): StaffContact[] {
  return list
    .slice()
    .sort(
      (a, b) =>
        a.name.localeCompare(b.name, "ja") ||
        a.createdAt.localeCompare(b.createdAt)
    );
}

/**
 * キーワード絞り込み（169-3-3「人数が増えたときに探せるように」）。
 * 対象は氏名・電話・私用メール・住所・緊急連絡先の氏名／続柄／電話。
 * 生年月日と備考は入れない（探す手がかりにならず、打ち間違いで意図しない人が出るため）。
 */
export function matchStaffContact(c: StaffContact, keyword: string): boolean {
  const q = keyword.trim().toLowerCase();
  if (!q) return true;
  const hay = [
    c.name,
    c.phoneMobile,
    c.phoneHome,
    c.privateEmail,
    c.address,
    ...c.emergency.flatMap((e) => [e.name, e.relation, e.phone]),
  ]
    .join("")
    .toLowerCase();
  return hay.includes(q);
}

// ─── 操作ログ（指示書159-Bと同じ仕組み）───
//
// 【値そのものを残さない】
// 159では院内メモの本文だけを「記載あり／空」に丸めたが、この機能は
// **住所・電話番号・緊急連絡先そのものが機微**なので、変更内容は
// 「空 → 記載あり」「記載あり → 記載あり（変更）」の粒度だけを残す。
// 誰がいつどの項目を触ったかは調査に足り、
// 削除した連絡先の中身が操作ログに永久に残る（＝第二の台帳になる）ことを防げる。
// 氏名だけは対象を識別するために実際の値を残す。

export type StaffContactLogChange = {
  field: string;
  before: string;
  after: string;
};

export type StaffContactLog = {
  id: string;
  /** 日時 ISO */
  at: string;
  /** 操作した人（メール or userId・サーバーが確定させる） */
  by: string;
  /** 「登録」「更新」「削除」「設定変更」 */
  action: string;
  /** 対象（氏名）。設定変更では空 */
  target: string;
  changes: StaffContactLogChange[];
};

/** 一覧の1ページ件数（時系列のみ・集計はしない） */
export const STAFF_CONTACT_LOG_PAGE_SIZE = 100;

export function normalizeStaffContactLog(
  id: string,
  raw: unknown
): StaffContactLog | null {
  if (!raw || typeof raw !== "object") return null;
  const g = raw as Record<string, unknown>;
  const rawChanges = Array.isArray(g.changes) ? g.changes : [];
  return {
    id,
    at: text(g.at, 40),
    by: text(g.by, 200),
    action: text(g.action, 40),
    target: text(g.target, NAME_MAX),
    changes: rawChanges.slice(0, 40).map((c) => {
      const e = (c && typeof c === "object" ? c : {}) as Record<string, unknown>;
      return {
        field: text(e.field, 60),
        before: text(e.before, 200),
        after: text(e.after, 200),
      };
    }),
  };
}

// ─── クライアント → /api/staff-contacts 呼び出しヘルパ ───

export type StaffContactsListResponse = {
  contacts: StaffContact[];
  /** 退職者（無効化されたアカウント）の userId。一覧の既定では隠す（169-3-4） */
  retiredUserIds: string[];
  /** 191: 検証用アカウントの userId（院長の画面で「🧪 検証用」を出す） */
  testUserIds?: string[];
  isAdmin: boolean;
  tableMissing: boolean;
};

async function callApi<T>(
  init: RequestInit & { path?: string; query?: string }
): Promise<T> {
  const { path = "", query = "", ...rest } = init;
  const res = await fetch(`/api/staff-contacts${path}${query}`, {
    cache: "no-store",
    credentials: "same-origin",
    headers: rest.body ? { "Content-Type": "application/json" } : undefined,
    ...rest,
  });
  const j = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(j.error || `通信に失敗しました (${res.status})`);
  }
  return j;
}

export async function fetchStaffContacts(): Promise<StaffContactsListResponse> {
  return callApi<StaffContactsListResponse>({ method: "GET" });
}

/** 指名リストの取得（管理者のみ） */
export async function fetchStaffContactsConfig(): Promise<{
  viewerUserIds: string[];
  editorUserIds: string[];
}> {
  const j = await callApi<{ viewerUserIds?: string[]; editorUserIds?: string[] }>({
    method: "GET",
    path: "/config",
  });
  return {
    viewerUserIds: Array.isArray(j.viewerUserIds) ? j.viewerUserIds : [],
    editorUserIds: Array.isArray(j.editorUserIds) ? j.editorUserIds : [],
  };
}

/** 指名リストの保存（管理者のみ・サーバー側で操作者自身が必ず閲覧に含まれる）。第5便: 編集も任せる人も一緒に保存 */
export async function saveStaffContactsConfig(
  viewerUserIds: string[],
  editorUserIds: string[] = []
): Promise<{ viewerUserIds: string[]; editorUserIds: string[] }> {
  const j = await callApi<{ viewerUserIds: string[]; editorUserIds?: string[] }>({
    method: "PUT",
    path: "/config",
    body: JSON.stringify({ viewerUserIds, editorUserIds }),
  });
  return { viewerUserIds: j.viewerUserIds, editorUserIds: j.editorUserIds ?? [] };
}

/** 登録・更新で送れる項目（id / createdAt / updatedAt はサーバーが決める） */
export type StaffContactInput = Omit<
  StaffContact,
  "id" | "createdAt" | "updatedAt"
>;

export async function createStaffContact(
  input: StaffContactInput
): Promise<StaffContact> {
  const j = await callApi<{ contact: StaffContact }>({
    method: "POST",
    body: JSON.stringify(input),
  });
  return j.contact;
}

export async function patchStaffContact(
  id: string,
  input: StaffContactInput
): Promise<StaffContact> {
  const j = await callApi<{ contact: StaffContact }>({
    method: "PATCH",
    body: JSON.stringify({ id, ...input }),
  });
  return j.contact;
}

export async function deleteStaffContact(id: string): Promise<void> {
  await callApi<{ ok: true }>({
    method: "DELETE",
    query: `?id=${encodeURIComponent(id)}`,
  });
}

/**
 * 操作ログの取得（管理者のみ）。
 * 返るのは新しい順の時系列だけ。集計・並び替えの引数は用意しない（159-B-5）。
 */
export async function fetchStaffContactLogs(before?: string): Promise<{
  logs: StaffContactLog[];
  tableMissing: boolean;
}> {
  const qs = before ? `?before=${encodeURIComponent(before)}` : "";
  const res = await fetch(`/api/admin/staff-contact-logs${qs}`, {
    cache: "no-store",
    credentials: "same-origin",
  });
  if (!res.ok) throw new Error("操作ログを取得できませんでした");
  return (await res.json()) as {
    logs: StaffContactLog[];
    tableMissing: boolean;
  };
}
