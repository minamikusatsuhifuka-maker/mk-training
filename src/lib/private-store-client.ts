// private_store のクライアント fetch ラッパー（指示書110・Phase 3 基盤）
// - 自己評価（111）・1on1ノート（112）はこのラッパーを呼ぶだけにする（重複実装禁止）。
// - データは認証付き /api/private-store 経由でのみ読み書きできる（anon 直読み不可）。
// - エラーの扱いをここに集約:
//   401 → kind "unauthenticated"（呼び出し側はログイン誘導を表示する）
//   403 → kind "forbidden"（権限なし表示）
//   その他 → kind "error"（メッセージ表示・再試行導線）

export type PrivateContentType =
  | "self_review"
  | "one_on_one"
  // 197: 1on1の事前アンケートの回答（本人=owner・1on1の相手=participantIds）
  | "one_on_one_presurvey"
  | "onboarding"
  // quotes_port: 格言のお気に入り（本人のみ・1ユーザー1レコード）
  | "quote_favorites"
  // 第14便: 左メニューの「⭐ よく使う」
  | "nav_favorites"
  | "sheet_theme"
  | "goal_checks"
  | "activity_days"
  // 第85便: 天気の地域（本人だけ）
  | "weather_regions";

// 「本人＋相手」で読める content_type（involved=1 が使える・指示書112／197）
export const INVOLVED_CONTENT_TYPES = [
  "one_on_one",
  "one_on_one_presurvey",
] as const;
export type InvolvedContentType = (typeof INVOLVED_CONTENT_TYPES)[number];

// record_key の形式（APIルートと共有・指示書111でlib共有化）
export const RECORD_KEY_RE = /^[\w.-]{1,64}$/;

export type PrivateRecord<T = unknown> = {
  id: string;
  ownerId: string;
  contentType: string;
  recordKey: string;
  data: T;
  createdAt: string;
  updatedAt: string;
};

export type PrivateStoreErrorKind = "unauthenticated" | "forbidden" | "error";

export class PrivateStoreError extends Error {
  kind: PrivateStoreErrorKind;
  status: number;
  constructor(kind: PrivateStoreErrorKind, status: number, message: string) {
    super(message);
    this.name = "PrivateStoreError";
    this.kind = kind;
    this.status = status;
  }
}

const API = "/api/private-store";

async function call<T>(input: string, init?: RequestInit): Promise<T> {
  const res = await fetch(input, {
    ...init,
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
    cache: "no-store",
  });
  if (!res.ok) {
    const j = (await res.json().catch(() => ({}))) as { error?: string };
    const message = j.error || `処理に失敗しました (${res.status})`;
    const kind: PrivateStoreErrorKind =
      res.status === 401
        ? "unauthenticated"
        : res.status === 403
          ? "forbidden"
          : "error";
    throw new PrivateStoreError(kind, res.status, message);
  }
  return (await res.json()) as T;
}

// 自分のレコード一覧（updated_at 降順）
export async function listMine<T = unknown>(
  contentType: PrivateContentType
): Promise<PrivateRecord<T>[]> {
  const j = await call<{ records: PrivateRecord<T>[] }>(
    `${API}?contentType=${encodeURIComponent(contentType)}`
  );
  return j.records;
}

// 単一取得（無ければ null）。owner は管理者が他者のレコードを読むときのみ指定
export async function getRecord<T = unknown>(
  contentType: PrivateContentType,
  recordKey: string,
  owner?: string
): Promise<PrivateRecord<T> | null> {
  const params = new URLSearchParams({ contentType, recordKey });
  if (owner) params.set("owner", owner);
  const j = await call<{ record: PrivateRecord<T> | null }>(
    `${API}?${params.toString()}`
  );
  return j.record;
}

// upsert（(owner, contentType, recordKey) 単位）。owner は管理者のみ有効（非管理者はサーバー側で無視される）
export async function upsertRecord<T = unknown>(
  contentType: PrivateContentType,
  recordKey: string,
  data: T,
  owner?: string
): Promise<PrivateRecord<T>> {
  const j = await call<{ record: PrivateRecord<T> }>(API, {
    method: "PUT",
    body: JSON.stringify({ contentType, recordKey, data, ...(owner ? { owner } : {}) }),
  });
  return j.record;
}

// 物理削除（冪等）。owner は管理者のみ有効
export async function deleteRecord(
  contentType: PrivateContentType,
  recordKey: string,
  owner?: string
): Promise<void> {
  await call<{ ok: boolean }>(API, {
    method: "DELETE",
    body: JSON.stringify({ contentType, recordKey, ...(owner ? { owner } : {}) }),
  });
}

// 自分が記録者（owner）または相手（participantIds）として関わる一覧（指示書112・197）。
// 対象は INVOLVED_CONTENT_TYPES のみ。他の contentType では API が 400 を返す
//（listMine の意味論は変えない）
export async function listInvolved<T = unknown>(
  contentType: InvolvedContentType
): Promise<PrivateRecord<T>[]> {
  const j = await call<{ records: PrivateRecord<T>[] }>(
    `${API}?contentType=${encodeURIComponent(contentType)}&involved=1`
  );
  return j.records;
}

// 管理者用: 全員分の一覧（非管理者は 403 = PrivateStoreError("forbidden")）
export async function listAll<T = unknown>(
  contentType: PrivateContentType
): Promise<PrivateRecord<T>[]> {
  const j = await call<{ records: PrivateRecord<T>[] }>(
    `${API}?contentType=${encodeURIComponent(contentType)}&all=1`
  );
  return j.records;
}

// 管理者用: 特定スタッフの一覧
export async function listOwner<T = unknown>(
  contentType: PrivateContentType,
  owner: string
): Promise<PrivateRecord<T>[]> {
  const params = new URLSearchParams({ contentType, owner });
  const j = await call<{ records: PrivateRecord<T>[] }>(
    `${API}?${params.toString()}`
  );
  return j.records;
}
