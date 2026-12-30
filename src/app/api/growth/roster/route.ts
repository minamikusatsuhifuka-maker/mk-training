// スタッフ名簿 → スタッフのポートフォリオ（指示書 mk_training_staff_sheet_1 §2）
//   GET → { members: [{ name, link: "open" | "unlinked" | "ambiguous" | "none", userId?, next? }], isAdmin }
//
// - 名簿（content_store `staff_members`＝名前だけ）と、名簿の軽量読み取り（staff_profiles_index の userId・氏名）を
//   **正規化した名前**（NFKC＋空白除去）で突き合わせる。1人に決まらない名前は紐付けない。
// - userId と概要（次の1on1・事前アンケートの状態）を返すのは、見ている人が **canViewStaff** でその人を見られるときだけ
//   （院長＝全員／担当の幹部＝担当スタッフだけ）。それ以外の名前は名前だけ（link: "none"）。
// - 「未連携」「同名で決められない」と分かるのは院長だけ（幹部には none と同じに見せる）。
// - 第5便: 名簿の管理（スタッフ管理）を任された人には「名簿の管理ビュー」を返す：連携・在籍区分・入職日・
//   未登録アカウントまで（＝一つの一覧で管理業務ができる）。ただしシートへのリンク（userId）と
//   1on1 の概要は出さない（ポートフォリオの閲覧権限は今までどおり canViewStaff）。
// - 回答の本文は返さない（「答えたか」だけ）。

import { maternityPlan } from "@/lib/maternity";
import {
  YEAR_REVIEW_CORE_IDS,
  YEAR_REVIEW_TYPE,
  coreAnsweredCount,
  normalizeYearReview,
  reviewYearOf,
} from "@/lib/year-review";
import { NextResponse } from "next/server";
import { authorizeGrowth, canViewStaff } from "@/lib/staff-growth-server";
import { getSessionUser } from "@/lib/staff-profiles-server";
import { loadDelegatedItems, isActiveAccountId } from "@/lib/admin-delegation-server";
import { createSupabaseAdminClient } from "@/lib/supabase-admin";
import { loadHrLeaveUserIds, loadLeaveStatusMap } from "@/lib/staff-file-server";
import { growthErrorResponse, hidden } from "@/lib/staff-growth-route";
import { serverGetContentRow, serverGetContentRowsByPrefix } from "@/lib/content-store-server";
import { loadProfilesIndexServer } from "@/lib/staff-growth-roster-server";
import { matchRosterNames, normalizePersonName, formatPersonName } from "@/lib/staff-sheet";
import { loadStaffRegistry } from "@/lib/staff-registry-server";
import { DEFAULT_SITE, registryKeyForName, registryKeyForUser } from "@/lib/staff-registry";
import { NEED_DETAIL_ITEMS, radarValuesOf, surveyCompletion, type NeedsSurvey, type SurveyInputState } from "@/lib/needs-survey";
import { fetchAllStaffContacts } from "@/lib/staff-contacts-server";
import { isTestSeedUser } from "@/lib/test-seed";
import { isExternalUser } from "@/lib/partner-role";
import { jstTodayYmd } from "@/lib/library";
import { fetchSchedules, withAnswerState } from "@/lib/one-on-one-schedule-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** lib/staff-tasks.ts の STAFF_MEMBERS_KEY と同じ値（あちらはクライアント用の content-store を読み込むので、ここでは写す） */
const STAFF_MEMBERS_KEY = "staff_members";

export type RosterMemberView = {
  name: string;
  link: "open" | "unlinked" | "ambiguous" | "none";
  userId?: string;
  next?: { date: string; time: string; answered: boolean; state: string } | null;
  /** 第108便: 産休・育休の今の段階（出産予定日から自動）。例：産前休業中（出産予定日 2/10） */
  leaveLabel?: string;
  /** 第106便: 🧪 検証用（デモ）アカウント。スタッフの人数には数えない */
  testSeed?: boolean;
  /** 第2便：アカウントの状態（院長だけ）。disabled=無効化（退職の扱い・169-3-4） */
  account?: "active" | "disabled";
  /** 第2便：入職日 YYYY-MM-DD（院長だけ・スタッフ連絡先から。未登録は空） */
  joinedOn?: string;
  /** 第5便：在籍区分（スタッフ連絡先から）。産休・育休/休職は在籍のまま・無効化とは別 */
  employment?: "active" | "maternity" | "leave" | "left";
  /** 第126便: メンバーの区分（院長・河村だけ）。職種（アカウントのない人）・勤務形態・拠点 */
  registry?: { key: string; jobType: string; workStyle: "full" | "part"; siteName: string; noAccount: boolean; statusBadge?: string; workTarget?: boolean };
  /** 第19便: そろっているか一覧用（管理者・任された人）。中身は返さない */
  hasContact?: boolean;
  hasRole?: boolean;
  qualCount?: number;
  /** 第26便: 今年のふりかえり（院長だけ・書けた数だけ。中身は返さない） */
  yearReview?: { core: number; coreTotal: number; comment: boolean };
  /** 第6便：サーベイの入力様式の状態（管理者だけ）。
   *  「答えたか・結果画像・詳細15項目の入力数・公開範囲の統一状況」の**状態だけ**で、
   *  点数・画像・注力・現況は返さない（見える範囲はこれまでどおり本人の公開設定で決まる） */
  survey?: {
    policy: "done" | "pending" | "none";
    image: boolean;
    values: boolean;
    details: number;
    aiParsed: boolean;
    updatedOn: string;
    /** 第9便: 入力状態（本人の画面と同じ判定・同じ表記）と、本人にお願いすること */
    state: SurveyInputState;
    missing: string[];
    /** 第10便: 次にすること（本人の画面の「次にすること」と同じ文） */
    todo: string[];
    /** 第10便: 結果PDFがあるか */
    pdf: boolean;
  };
};

/** 第2便：アカウント（プロフィール登録済み）はあるのに名簿に載っていない人（院長だけ） */
export type UnregisteredAccountView = {
  userId: string;
  name: string;
  account: "active" | "disabled";
};

export async function GET() {
  const auth = await authorizeGrowth();
  // 院長、または担当スタッフを指定された幹部（183）。第5便: 「スタッフ管理」を任された人は名簿の管理ビュー
  // 第7便修正: 委任の判定は**管理者以外の全員**で行う。これまで担当ありの幹部は判定を
  // スキップしていたため、「スタッフ管理」を任されていても管理ビュー（連携・未登録・ナビ）が出なかった。
  let rosterManager = false;
  if (!auth.ok || !auth.isAdmin) {
    const userId = auth.ok ? auth.userId : (await getSessionUser()).user?.id;
    if (!userId) return hidden();
    try {
      rosterManager =
        (await loadDelegatedItems(userId)).includes("staff-members") &&
        (await isActiveAccountId(userId));
    } catch {
      rosterManager = false;
    }
    // 開ける条件は従来どおり: 院長／担当ありの幹部／任された人
    if (!rosterManager && !(auth.ok && auth.assignedStaffIds.length > 0)) return hidden();
  }
  const isAdmin = auth.ok && auth.isAdmin;
  const adminClient = auth.ok ? auth.admin : createSupabaseAdminClient();
  try {
    const row = await serverGetContentRow(STAFF_MEMBERS_KEY);
    const names = Array.isArray(row?.data) ? (row.data as unknown[]).filter((n): n is string => typeof n === "string") : [];
    const people = await loadProfilesIndexServer();
    // 第16便: 検証用アカウント（テスト花子・テスト次郎）は名簿の軽量読み取り（index）に載せない決まり（191）。
    // 院長が「入職の流れ」を検証用アカウントで確かめられるよう、院長が見るときだけ名簿の照合に足す
    // （本物のスタッフ・任された人には今までどおり出さない＝237）。
    if (isAdmin) {
      try {
        const { data } = await adminClient.auth.admin.listUsers({ page: 1, perPage: 1000 });
        for (const u of data?.users ?? []) {
          if (!isTestSeedUser(u) || people.some((p) => p.userId === u.id)) continue;
          const meta = u.user_metadata as Record<string, unknown> | null;
          const name = typeof meta?.display_name === "string" ? meta.display_name.trim() : "";
          if (name) people.push({ userId: u.id, name });
        }
      } catch {
        // 足せなくても名簿は出す
      }
    }
    const matches = matchRosterNames(names, people);

    const viewable = auth.ok ? matches.filter((m) => m.userId && canViewStaff(auth, m.userId)).map((m) => m.userId) : [];
    const today = jstTodayYmd();
    const nextByUser = new Map<string, RosterMemberView["next"]>();
    if (auth.ok && viewable.length > 0) {
      const { schedules } = await fetchSchedules(auth.admin, {});
      const mine = schedules.filter((s) => viewable.includes(s.userId));
      const views = await withAnswerState(auth.admin, mine, today);
      for (const v of views) {
        if (nextByUser.has(v.userId)) continue; // withAnswerState は日付の早い順
        nextByUser.set(v.userId, { date: v.date, time: v.time, answered: v.answered, state: v.state });
      }
    }

    const members: RosterMemberView[] = matches.map((m) => {
      if (auth.ok && m.userId && canViewStaff(auth, m.userId)) {
        return { name: m.name, link: "open", userId: m.userId, next: nextByUser.get(m.userId) ?? null };
      }
      // 第5便: 名簿の管理ビュー（院長・任された人）。連携済みでも userId は出さない（シートは開けない）
      if ((isAdmin || rosterManager) && m.ambiguous) return { name: m.name, link: "ambiguous" };
      if ((isAdmin || rosterManager) && !m.userId) return { name: m.name, link: "unlinked" };
      if (rosterManager && m.userId) return { name: m.name, link: "open" };
      return { name: m.name, link: "none" };
    });

    // ── 第2便（§1・§3）：院長にだけ、アカウントの状態・入職日・「名簿に未登録のアカウント」を足す ──
    // どれも**今ある情報を集めて見せるだけ**（新しい保存先は作らない）。取得に失敗しても名簿本体は返す。
    let unregisteredAccounts: UnregisteredAccountView[] | undefined;
    let profilelessAccountCount: number | undefined;
    if (isAdmin || rosterManager) {
      try {
        const now = Date.now();
        const { data } = await adminClient.auth.admin.listUsers({ page: 1, perPage: 1000 });
        const disabledIds = new Set<string>();
        const authIds = new Set<string>();
        const testIds = new Set<string>();
        for (const u of data?.users ?? []) {
          if (isExternalUser(u)) continue; // 第127便: 外部のサポートメンバーはスタッフの名簿に数えない
          authIds.add(u.id);
          if ((u.app_metadata as Record<string, unknown> | null)?.test_seed === true) testIds.add(u.id);
          const until = (u as { banned_until?: string | null }).banned_until;
          if (until && !Number.isNaN(new Date(until).getTime()) && new Date(until).getTime() > now) {
            disabledIds.add(u.id);
          }
        }
        for (const m of members) {
          if (m.userId) m.account = disabledIds.has(m.userId) ? "disabled" : "active";
          if (m.userId && testIds.has(m.userId)) m.testSeed = true;
        }
        // 名簿（正規化名）に無いプロフィール登録者 ＝ 「一覧に出ないスタッフ」の主な原因
        const rosterKeys = new Set(matches.map((m) => normalizePersonName(m.name)));
        unregisteredAccounts = people
          .filter((p) => p.name && !rosterKeys.has(normalizePersonName(p.name)))
          .map((p) => ({
            userId: p.userId,
            name: p.name,
            account: disabledIds.has(p.userId) ? ("disabled" as const) : ("active" as const),
          }));
        // アカウントはあるがプロフィール（表示名）も未登録の人は、名前が無いので件数だけ
        const profiled = new Set(people.map((p) => p.userId));
        profilelessAccountCount = [...authIds].filter((id) => !profiled.has(id)).length;
      } catch {
        // ベストエフォート（アカウント一覧が読めなくても名簿は出す）
      }
      try {
        const { contacts } = await fetchAllStaffContacts(adminClient);
        // 第5便: 入職日と在籍区分（産休・育休/休職/退職）。名簿名→連絡先は userId、無ければ正規化名で引く
        const byUser = new Map(contacts.map((c) => [c.userId, c] as const));
        const byName = new Map(contacts.map((c) => [normalizePersonName(c.name), c] as const));
        const matchByName = new Map(matches.map((m) => [m.name, m.userId] as const));
        for (const m of members) {
          const uid = matchByName.get(m.name);
          const c = (uid ? byUser.get(uid) : undefined) ?? byName.get(normalizePersonName(m.name));
          if (c) {
            m.joinedOn = c.joinedOn;
            m.employment = c.employment;
            const plan = maternityPlan({ dueDate: c.dueDate, birthDate: c.birthDate, multiple: c.multiple, childcareEnd: c.childcareEnd, leaveStart: c.leaveStart });
            // 第110便: 一覧の「在籍」欄にもそのまま出す。区分が「産休・育休」なのに予定より前のときは「休業中」と出す
            if (plan && plan.phase !== "after") m.leaveLabel = plan.phase === "before" && c.employment === "maternity" ? `産前休業中（出産予定日 ${plan.birth.slice(5).replace("-", "/").replace(/^0/, "")}）` : plan.label;
          }
          m.hasContact = !!c;
        }
      } catch {
        // 連絡先テーブル未作成などでも名簿は出す
      }
      // 第126便→第128便: メンバーの区分（管理者だけ）。職種（アカウントのない人）・勤務形態・拠点だけ。
      // 在籍・入職日・住所などは、アカウントの有無にかかわらず 📇 連絡先 が正本（ここでは持たない・重ねない）
      if (isAdmin) {
        try {
          const reg = await loadStaffRegistry();
          const siteName = (id: string) => reg.sites.find((x) => x.id === id)?.name ?? DEFAULT_SITE.name;
          for (const m of members) {
            const uid = m.userId ?? matches.find((x) => x.name === m.name)?.userId;
            const nameKey = registryKeyForName(formatPersonName(m.name));
            const key = uid ? registryKeyForUser(uid) : nameKey;
            // 復職などでアカウントを作ったあとも、アカウントのない間に決めた区分を引き継ぐ（名前の行を読む）
            const e = reg.items.find((x) => x.key === key) ?? (uid ? reg.items.find((x) => x.key === nameKey) : undefined);
            m.registry = { key, jobType: e?.jobType ?? "", workStyle: e?.workStyle ?? "full", siteName: siteName(e?.siteId ?? DEFAULT_SITE.id), noAccount: !uid, workTarget: e?.workTarget !== false };
          }
        } catch {
          // 区分が読めなくても名簿は出す
        }
      }
    }

    // ── 第6便: サーベイの入力様式の状態 ── 第9便: 「スタッフ管理」を任された人（河村）にも出す。
    //   返すのは入力の有無・件数・公開範囲の統一状況だけで、点数・画像・注力・現況は返さない。
    // 第5便の確定事項「管理者に統一済み／本人確認待ちを表示・確認前の非公開の回答内容は表示しない」の
    // スタッフ管理版。状態フラグだけを集め、点数・画像・注力・現況は一切返さない。
    if (isAdmin || rosterManager) {
      try {
        const rows = await serverGetContentRowsByPrefix("staff_profile:");
        const surveyByUser = new Map<string, NeedsSurvey | null>();
        const roleByUser = new Map<string, string>();
        for (const row of rows) {
          const p = row.data as { userId?: unknown; needsSurvey?: NeedsSurvey; role?: unknown } | null;
          if (p && typeof p.userId === "string") {
            surveyByUser.set(p.userId, p.needsSurvey ?? null);
            roleByUser.set(p.userId, typeof p.role === "string" ? p.role : "");
          }
        }
        // 第19便: 資格の件数（管理者だけ・中身は返さない）
        const qualCount = new Map<string, number>();
        if (isAdmin) {
          try {
            const { data: q } = await adminClient.from("clinic_hiring_docs").select("data").eq("record_type", "qual");
            for (const r of q ?? []) {
              const uid = (r.data as { userId?: unknown } | null)?.userId;
              if (typeof uid === "string") qualCount.set(uid, (qualCount.get(uid) ?? 0) + 1);
            }
          } catch {
            /* 件数が取れなくても続ける */
          }
        }
        // 第26便: 今年のふりかえりの書けた数（院長だけ・中身は返さない）
        const reviewByUser = new Map<string, { core: number; comment: boolean }>();
        if (isAdmin) {
          try {
            const year = reviewYearOf(jstTodayYmd());
            const { data: yr } = await adminClient
              .from("clinic_staff_growth")
              .select("id, data")
              .eq("record_type", YEAR_REVIEW_TYPE)
              .like("id", `yr_%_${year}`);
            for (const r of yr ?? []) {
              const rv = normalizeYearReview(String(r.id), r.data);
              if (rv && rv.year === year) reviewByUser.set(rv.userId, { core: coreAnsweredCount(rv), comment: !!rv.comment });
            }
          } catch {
            /* 取れなくても続ける */
          }
        }
        const uidByName = new Map(matches.map((m) => [m.name, m.userId] as const));
        for (const m of members) {
          const uid = uidByName.get(m.name);
          if (!uid || !surveyByUser.has(uid)) continue; // アカウント未連携・プロフィール未登録は出さない（推測しない）
          m.hasRole = !!roleByUser.get(uid);
          if (isAdmin) m.qualCount = qualCount.get(uid) ?? 0;
          if (isAdmin) {
            const rv = reviewByUser.get(uid);
            m.yearReview = { core: rv?.core ?? 0, coreTotal: YEAR_REVIEW_CORE_IDS.length, comment: rv?.comment ?? false };
          }
          const s = surveyByUser.get(uid);
          const details = s?.details ?? {};
          const comp = surveyCompletion(s ?? null);
          m.survey = {
            state: comp.state,
            missing: comp.missing,
            todo: comp.todo,
            pdf: comp.hasPdf,
            policy: !s ? "none" : s.visibility === "public_details" ? "done" : "pending",
            image: !!s?.imageUrl,
            values: Object.keys(radarValuesOf(s ?? null)).length > 0,
            details: NEED_DETAIL_ITEMS.filter((i) => typeof details[i.key]?.desire === "number").length,
            aiParsed: s?.aiParsed === true,
            updatedOn: (s?.updatedAt ?? "").slice(0, 10),
          };
        }
      } catch {
        // プロフィールが読めなくても名簿は出す
      }
    }

    // 第114便: 在籍の「いま」は人事手続き（産休・育休／休職の期間）を正本にする。退職の人はそのまま
    if (isAdmin) {
      try {
        const [leave, tracked] = await Promise.all([loadLeaveStatusMap(adminClient), loadHrLeaveUserIds(adminClient)]);
        for (const m of members) {
          const st = m.userId ? leave.get(m.userId) : undefined;
          if (st && m.employment !== "left") {
            m.employment = st.employment;
            m.leaveLabel = st.label;
          } else if (m.userId && tracked.has(m.userId) && (m.employment === "maternity" || m.employment === "leave")) {
            // 第162便: 手続きの期間が終わっている（復職ずみ・まだ前）なら在籍に（区分の直し忘れで外れたままにしない）
            m.employment = "active";
            m.leaveLabel = undefined;
          }
        }
      } catch {
        // 読めなくても名簿は出す
      }
    }

    return NextResponse.json({
      members,
      isAdmin,
      rosterManager,
      ...(unregisteredAccounts !== undefined ? { unregisteredAccounts } : {}),
      ...(profilelessAccountCount !== undefined ? { profilelessAccountCount } : {}),
    });
  } catch (e) {
    return growthErrorResponse(e);
  }
}
