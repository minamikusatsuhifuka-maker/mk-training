// スタッフ育成カルテ系API（/api/growth/*）のクライアント呼び出しヘルパ（指示書179）
// 画面側はこのファイルの関数だけを呼ぶ（fetch の直書きをしない）。

import type {
  Course,
  CourseRequest,
  Feedback,
  Goal,
  GrowthPace,
  GrowthPref,
  GrowthConfig,
  GrowthLog,
  KarteDetail,
  KarteListEntry,
  LearningRecord,
  PromiseStatus,
  PromiseStatusValue,
  SearchHit,
} from "./staff-growth";

async function callApi<T>(
  path: string,
  init: RequestInit = {}
): Promise<T> {
  const isForm = init.body instanceof FormData;
  const res = await fetch(path, {
    cache: "no-store",
    credentials: "same-origin",
    ...init,
    headers: {
      ...(init.body && !isForm ? { "Content-Type": "application/json" } : {}),
      ...(init.headers ?? {}),
    },
  });
  const j = (await res.json().catch(() => ({}))) as T & {
    error?: string;
    tableMissing?: boolean;
    bucketMissing?: boolean;
  };
  if (!res.ok) {
    const e = new Error(j.error || `通信に失敗しました (${res.status})`) as Error & {
      status?: number;
      tableMissing?: boolean;
      bucketMissing?: boolean;
    };
    e.status = res.status;
    e.tableMissing = j.tableMissing;
    e.bucketMissing = j.bucketMissing;
    throw e;
  }
  return j;
}

// ─── 講座マスタ ───

export async function fetchCoursesApi(): Promise<{
  courses: Course[];
  tableMissing: boolean;
  isAdmin: boolean;
}> {
  return callApi("/api/growth/courses");
}

export type CourseInput = Pick<Course, "name" | "organizer" | "category"> & {
  status?: Course["status"];
  hidden?: boolean;
  defaultDays?: number;
  /** 第119便: 道しるべの学びのステップ（承認されたら①学ぶに印） */
  michiLearnIds?: string[];
};

export async function createCourseApi(
  input: CourseInput
): Promise<{ course: Course; existed: boolean }> {
  return callApi("/api/growth/courses", { method: "POST", body: JSON.stringify(input) });
}

export async function patchCourseApi(
  id: string,
  input: Partial<CourseInput>
): Promise<{ course: Course }> {
  return callApi("/api/growth/courses", {
    method: "PATCH",
    body: JSON.stringify({ id, ...input }),
  });
}

/** 並び順の保存（180）。ids の順に並ぶ */
export async function saveCourseOrderApi(ids: string[]): Promise<void> {
  await callApi("/api/growth/courses", { method: "PUT", body: JSON.stringify({ ids }) });
}

// ─── 講座の追加依頼（180）───

export async function fetchCourseRequestsApi(): Promise<{
  requests: CourseRequest[];
  tableMissing: boolean;
}> {
  return callApi("/api/growth/courses/requests");
}

/** 既に一覧にある講座なら request は null で existing にその講座が入る */
export async function createCourseRequestApi(
  name: string
): Promise<{ request: CourseRequest | null; existing: Course | null }> {
  return callApi("/api/growth/courses/requests", { method: "POST", body: JSON.stringify({ name }) });
}

/** 管理者: add=講座として追加（項目は任意で上書き）／link=既存の講座に紐づけて却下 */
export async function resolveCourseRequestApi(input: {
  id: string;
  action: "add" | "link";
  courseId?: string;
  organizer?: string;
  category?: Course["category"];
  defaultDays?: number;
}): Promise<{ request: CourseRequest; course: Course | null }> {
  return callApi("/api/growth/courses/requests", { method: "PATCH", body: JSON.stringify(input) });
}

export async function mergeCourseApi(
  fromId: string,
  intoId: string
): Promise<{ moved: number; into: Course }> {
  return callApi("/api/growth/courses/merge", {
    method: "POST",
    body: JSON.stringify({ fromId, intoId }),
  });
}

// ─── 学びの記録 ───

export type LearningListResponse = {
  records: LearningRecord[];
  courses: Course[];
  tableMissing: boolean;
  bucketMissing: boolean;
  isAdmin: boolean;
  userId: string;
  aiDraftEnabled: boolean;
};

export async function fetchLearningApi(userId?: string): Promise<LearningListResponse> {
  const q = userId ? `?user=${encodeURIComponent(userId)}` : "";
  return callApi(`/api/growth/learning${q}`);
}

export type LearningInput = Pick<
  LearningRecord,
  "courseId" | "dates" | "venueType" | "venueName" | "learned" | "nextAction" | "tags"
>;

export async function createLearningApi(
  input: LearningInput,
  userId?: string
): Promise<{ record: LearningRecord }> {
  return callApi("/api/growth/learning", {
    method: "POST",
    body: JSON.stringify(userId ? { ...input, userId } : input),
  });
}

export async function patchLearningApi(
  id: string,
  input: Partial<LearningInput>
): Promise<{ record: LearningRecord }> {
  return callApi("/api/growth/learning", {
    method: "PATCH",
    body: JSON.stringify({ id, ...input }),
  });
}

export async function deleteLearningApi(id: string): Promise<void> {
  await callApi("/api/growth/learning?id=" + encodeURIComponent(id), { method: "DELETE" });
}

export async function uploadEvidenceApi(
  learningId: string,
  files: Blob[]
): Promise<{ record: LearningRecord }> {
  const form = new FormData();
  form.set("learningId", learningId);
  files.forEach((f, i) => form.append("files", f, `evidence-${i}.jpg`));
  return callApi("/api/growth/learning/evidence", { method: "POST", body: form });
}

export async function deleteEvidenceApi(
  learningId: string,
  path: string
): Promise<{ record: LearningRecord }> {
  return callApi("/api/growth/learning/evidence", {
    method: "DELETE",
    body: JSON.stringify({ learningId, path }),
  });
}

export type LearningDraft = {
  courseName: string;
  organizer: string;
  category: Course["category"] | "";
  startDate: string;
  endDate: string;
  dates: string[];
  venueType: LearningRecord["venueType"] | "";
  venueName: string;
  candidates: Course[];
  note: string;
};

/** AI下書き（設定OFFのときは 404 が返る＝呼び出し側でボタン自体を出さない） */
export async function draftLearningApi(file: Blob): Promise<{ draft: LearningDraft }> {
  const form = new FormData();
  form.set("file", file, "evidence.jpg");
  return callApi("/api/growth/learning/draft", { method: "POST", body: form });
}

// ─── 自分の目標 ───

export async function fetchGoalsApi(userId?: string): Promise<{ goals: Goal[]; pref: GrowthPref; tableMissing: boolean; canSupport: boolean; isOwner: boolean }> {
  const q = userId ? `?user=${encodeURIComponent(userId)}` : "";
  return callApi(`/api/growth/goals${q}`);
}

/** 本人が書ける項目（185 A-3）。機会・支援／コメント／合意は含まない */
export type GoalInput = Partial<
  Pick<Goal, "level" | "parentId" | "title" | "detail" | "why" | "jitsu" | "axes" | "achievedState" | "status" | "dueDate" | "review" | "fromLearningId">
>;

/** 院長・担当幹部: 機会・支援の記入／コメントの追加／合意の記録 */
export async function supportGoalApi(input: { id: string; support?: string; comment?: string; agree?: boolean }): Promise<{ goal: Goal }> {
  return callApi("/api/growth/goals/support", { method: "PUT", body: JSON.stringify(input) });
}

export async function saveGrowthPrefApi(pace: GrowthPace): Promise<{ pref: GrowthPref }> {
  return callApi("/api/growth/goals/pref", { method: "PUT", body: JSON.stringify({ pace }) });
}

// ─── フィードバック（185 B/C）───

export type FeedbackListResponse = { feedback: Feedback[]; tableMissing: boolean; mode: "owner" | "admin" | "delegate"; viewerId: string };

export async function fetchFeedbackApi(userId?: string): Promise<FeedbackListResponse> {
  const q = userId ? `?user=${encodeURIComponent(userId)}` : "";
  return callApi(`/api/growth/feedback${q}`);
}

export type FeedbackAuthorInput = Partial<
  Pick<Feedback, "type" | "date" | "scene" | "approval" | "whatGood" | "viewpoints" | "fact" | "iMessage" | "issue" | "plan" | "planDue" | "nextCheckOn" | "result">
>;

export async function createFeedbackApi(userId: string, input: FeedbackAuthorInput): Promise<{ feedback: Feedback }> {
  return callApi("/api/growth/feedback", { method: "POST", body: JSON.stringify({ userId, ...input }) });
}

/** 記録者・院長は本文、本人は reaction / progress だけ（サーバーが書き分ける） */
export async function patchFeedbackApi(id: string, input: FeedbackAuthorInput & Partial<Pick<Feedback, "reaction" | "progress">>): Promise<{ feedback: Feedback }> {
  return callApi("/api/growth/feedback", { method: "PATCH", body: JSON.stringify({ id, ...input }) });
}

export async function deleteFeedbackApi(id: string): Promise<void> {
  await callApi("/api/growth/feedback?id=" + encodeURIComponent(id), { method: "DELETE" });
}

/** 本人: 一覧を見た印を付ける */
export async function markFeedbackSeenApi(): Promise<void> {
  await callApi("/api/growth/feedback/seen", { method: "PUT", body: "{}" });
}

export async function createGoalApi(input: GoalInput): Promise<{ goal: Goal }> {
  return callApi("/api/growth/goals", { method: "POST", body: JSON.stringify(input) });
}

export async function patchGoalApi(id: string, input: GoalInput): Promise<{ goal: Goal }> {
  return callApi("/api/growth/goals", { method: "PATCH", body: JSON.stringify({ id, ...input }) });
}

export async function deleteGoalApi(id: string): Promise<void> {
  await callApi("/api/growth/goals?id=" + encodeURIComponent(id), { method: "DELETE" });
}

// ─── 1on1の約束 ───

export type PromiseItem = {
  oneOnOneKey: string;
  ownerId: string;
  heldOn: string;
  partnerName: string;
  mode: string;
  text: string;
  status: PromiseStatusValue | null;
  note: string;
  updatedAt: string;
};

export async function fetchPromisesApi(userId?: string): Promise<{
  promises: PromiseItem[];
  tableMissing: boolean;
}> {
  const q = userId ? `?user=${encodeURIComponent(userId)}` : "";
  return callApi(`/api/growth/promises${q}`);
}

export async function savePromiseStatusApi(input: {
  oneOnOneKey: string;
  ownerId: string;
  status: PromiseStatusValue;
  note: string;
}): Promise<{ status: PromiseStatus }> {
  return callApi("/api/growth/promises", { method: "PUT", body: JSON.stringify(input) });
}

// ─── カルテ（管理者のみ）───

export type KarteListResponse = {
  entries: KarteListEntry[];
  courses: Course[];
  tableMissing: boolean;
  today: string;
  /** 183: false＝担当の幹部（閲覧のみ・担当スタッフだけ） */
  isAdmin: boolean;
};

export async function fetchKarteListApi(): Promise<KarteListResponse> {
  return callApi("/api/growth/karte");
}

export type KarteDetailResponse = KarteDetail & {
  courses: Course[];
  tableMissing: boolean;
  today: string;
  /** 183: false＝担当の幹部（閲覧のみ） */
  isAdmin: boolean;
  /** 188: 連絡先を見る権限がある（院長・169で指名された人）。false なら「📇 連絡先」ボタン自体を出さない */
  contactAccess?: boolean;
  /**
   * 214 §3: 事前アンケートの回答を見られる（院長・委任＋担当がそろった管理者）。
   * false なら「アンケート」タブ自体を出さない（APIも404）。
   */
  presurveyAccess?: boolean;
  /** 221: いま見ている人の表示名（書き起こしから記録するときの記録者名） */
  viewerName?: string;
};

export async function fetchKarteDetailApi(userId: string): Promise<KarteDetailResponse> {
  return callApi(`/api/growth/karte?user=${encodeURIComponent(userId)}`);
}

export async function searchKarteApi(q: string): Promise<{ hits: SearchHit[] }> {
  return callApi(`/api/growth/karte?q=${encodeURIComponent(q)}`);
}

// ─── 設定・操作ログ（管理者のみ）───

export async function fetchGrowthConfigApi(): Promise<{ config: GrowthConfig }> {
  return callApi("/api/growth/config");
}

export async function saveGrowthConfigApi(aiDraftEnabled: boolean): Promise<{ config: GrowthConfig }> {
  return callApi("/api/growth/config", { method: "PUT", body: JSON.stringify({ aiDraftEnabled }) });
}

export async function fetchGrowthLogsApi(before?: string): Promise<{
  logs: GrowthLog[];
  tableMissing: boolean;
}> {
  const q = before ? `?before=${encodeURIComponent(before)}` : "";
  return callApi(`/api/admin/growth-logs${q}`);
}
