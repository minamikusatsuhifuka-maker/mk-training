"use client";
import { KyushinPortfolio } from "@/components/kyushin/KyushinPortfolio";
import { DailyPortfolio } from "@/components/daily/DailyPortfolio";
import { YakuwariPortfolio } from "@/components/yakuwari/YakuwariPortfolio";
import { surveyCompletion, type NeedsSurvey } from "@/lib/needs-survey";
import { KIZUKI_PREFILL_KEY, shareTemplate } from "@/lib/kizuki";
import { useRouter } from "next/navigation";
import { MyIndicators } from "@/components/MyIndicators";
import { markActivityToday } from "@/lib/my-indicators";
import { SheetHero } from "@/components/SheetHero";
import { sheetColorStyle, useSheetTheme } from "@/lib/sheet-theme";
import { YEAR_REVIEW_CORE_IDS, coreAnsweredCount, type YearReview } from "@/lib/year-review";
import { GROWTH_INTRO_KEY, isGrowthIntro } from "@/lib/growth-intro";
import { getContentObject } from "@/lib/content-store";
import { GrowthPath, type PathTarget } from "@/components/GrowthPath";
import { LifePyramid } from "@/components/LifePyramid";
import { YearReviewCard } from "@/components/YearReviewCard";
import { isYearReviewSeason } from "@/lib/year-review";
import Link from "next/link";
import { RwdepcInfo } from "@/components/RwdepcInfo";
// 220 §3: 「可能性ノート」と同じタブの並びにそろえる
import { GrowthTabsBar, useRememberedTab } from "@/components/GrowthTabsBar";
import { WeeklyReflections } from "@/components/gantt/GanttRhythm";
import { GROWTH_TABS, GROWTH_TAB_STORAGE_KEY, resolveGrowthTab, visibleGrowthTabs, type GrowthTabKey } from "@/lib/growth-tabs";
// 270 第2部: 🧭 道しるべタブ（見られるかはサーバーの答えで決める）
import { MichiBrief, MichiHalfGoalsList, MichiProgressTab, fetchMichiView } from "@/components/michishirube/MichiProgressTab";

// 本人ページ「私のポートフォリオ」（指示書179 C → スタッフのポートフォリオ mk_training_staff_sheet_1 で名前と最初の画面を変更）
// 表示するタブは growth-tabs.ts の GROWTH_TABS から「🔒 基本情報」を外した7つ（220 §3・227 §1）。
// 院長メモ・適性検査・履歴書・家族構成は**この画面に存在しない**（APIも返さない）。
// 機能フラグ growth_record（既定OFF）で守られている（ページ側 FeatureGate ＋ API側 authorizeGrowth）。

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  PROMISE_STATUSES,
  promiseStatusLabel,
  type Course,
  type CourseRequest,
  hasImprovementPlan,
  isFeedbackUnseen,
  type Feedback,
  type Goal,
  type GrowthPace,
  type LearningRecord,
  type PromiseStatusValue,
  formatDates,
} from "@/lib/staff-growth";
import {
  createGoalApi,
  createLearningApi,
  deleteEvidenceApi,
  deleteGoalApi,
  deleteLearningApi,
  fetchCourseRequestsApi,
  fetchGoalsApi,
  fetchLearningApi,
  fetchPromisesApi,
  patchGoalApi,
  patchLearningApi,
  savePromiseStatusApi,
  uploadEvidenceApi,
  type LearningInput,
  type PromiseItem,
} from "@/lib/staff-growth-client";
import {
  LearningRecordForm,
  emptyLearningForm,
  learningFormFrom,
} from "@/components/LearningRecordForm";
import { LearningRecordList } from "@/components/LearningRecordList";
import { QualificationsPanel } from "@/components/staff-file/QualificationsPanel";
import { useHasDraft } from "@/lib/retro-drafts";
import { GoalsStaged, weeklyLinksFromPromises, type WeeklyLink } from "@/components/GoalsStaged";
import { FeedbackPanel } from "@/components/FeedbackPanel";
import { CurrentPositionCard } from "@/components/CurrentPositionCard";
import { OPEN_LEARNING_EVENT } from "@/components/GrowthRequirementsTable";
// スタッフのポートフォリオ §3: 最初の3つ（次の1on1と今する操作／今月取り組みたいこと／前回の面談で決めたこと）
import { StaffSheetTop, type SheetSchedule } from "@/components/StaffSheetTop";
import { useMySchedules } from "@/lib/one-on-one-schedule-client";
import { useFeatureFlags } from "@/lib/use-feature-flags";
import { jstTodayYmd } from "@/lib/library";
import {
  fetchFeedbackApi,
  saveGrowthPrefApi,
  type GoalInput,
} from "@/lib/staff-growth-client";

// 220 §3: タブの種類は lib/growth-tabs.ts に一本化（院長が見る画面と同じ並び）

export function MyGrowthRecord() {
  // スタッフのポートフォリオ §3-1: 次の1on1（院長・担当が登録した予定／本人が予約した枠）と事前アンケートの状態
  const mySchedules = useMySchedules();
  const { flags } = useFeatureFlags();
  const today = jstTodayYmd();
  const [rememberedTab, setTab] = useRememberedTab(GROWTH_TAB_STORAGE_KEY.my, GROWTH_TABS);
  // 270: 🧭 道しるべタブを出すか（スイッチの判定はサーバー。404なら出さない）
  const [michiOk, setMichiOk] = useState(false);
  useEffect(() => {
    let alive = true;
    void fetchMichiView().then((v) => {
      if (alive) setMichiOk(!!v);
    });
    return () => {
      alive = false;
    };
  }, []);
  // 197 A: 現在地の受講日から「学びの記録」へ移る（別タブなので切り替える）
  useEffect(() => {
    const open = () => setTab("learning");
    window.addEventListener(OPEN_LEARNING_EVENT, open);
    return () => window.removeEventListener(OPEN_LEARNING_EVENT, open);
  }, [setTab]);
  const [records, setRecords] = useState<LearningRecord[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [myRequests, setMyRequests] = useState<CourseRequest[]>([]);
  const [goals, setGoals] = useState<Goal[]>([]);
  const [pace, setPace] = useState<GrowthPace>("");
  const [promises, setPromises] = useState<PromiseItem[]>([]);
  // 185: もらった承認・フィードバック（未読の印を出す）
  const [feedbackAll, setFeedbackAll] = useState<Feedback[]>([]);
  const unseenCount = useMemo(() => feedbackAll.filter(isFeedbackUnseen).length, [feedbackAll]);
  const [aiDraftEnabled, setAiDraftEnabled] = useState(false);
  const [bucketMissing, setBucketMissing] = useState(false);
  const [tableMissing, setTableMissing] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  /** "" / "new" / 記録id */
  const [editing, setEditing] = useState("");

  const load = useCallback(async () => {
    setError("");
    try {
      const [l, g, p, rq, fb] = await Promise.all([
        fetchLearningApi(),
        fetchGoalsApi(),
        fetchPromisesApi(),
        fetchCourseRequestsApi().catch(() => ({ requests: [] as CourseRequest[], tableMissing: false })),
        fetchFeedbackApi().catch(() => ({ feedback: [] as Feedback[], tableMissing: false, mode: "owner" as const, viewerId: "" })),
      ]);
      setPace(g.pref?.pace ?? "");
      setFeedbackAll(fb.feedback);
      setRecords(l.records);
      setCourses(l.courses);
      setMyRequests(rq.requests);
      setAiDraftEnabled(l.aiDraftEnabled);
      setBucketMissing(l.bucketMissing);
      setTableMissing(l.tableMissing || g.tableMissing || p.tableMissing);
      setGoals(g.goals);
      setPromises(p.promises);
    } catch (e) {
      const status = (e as { status?: number }).status;
      if (status === 404) setHidden(true);
      else setError(e instanceof Error ? e.message : "読み込みに失敗しました");
    } finally {
      setLoaded(true);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const flash = (t: string) => {
    setMsg(t);
    setError("");
  };

  // ─── 学びの記録 ───

  const submitLearning = async (
    id: string,
    input: LearningInput,
    evidence: Blob | null
  ): Promise<string | null> => {
    setBusy(true);
    try {
      if (id === "new") {
        let { record } = await createLearningApi(input);
        if (evidence) {
          try {
            record = (await uploadEvidenceApi(record.id, [evidence])).record;
          } catch (e) {
            setError(
              `記録は保存しましたが、証跡の添付に失敗しました: ${e instanceof Error ? e.message : ""}`
            );
          }
        }
        setRecords((prev) => [...prev, record]);
        flash("💾 学びの記録を保存しました");
        void markActivityToday();
      } else {
        const { record } = await patchLearningApi(id, input);
        setRecords((prev) => prev.map((r) => (r.id === id ? record : r)));
        flash("💾 学びの記録を更新しました");
        void markActivityToday();
      }
      setEditing("");
      return null;
    } catch (e) {
      return e instanceof Error ? e.message : "保存に失敗しました";
    } finally {
      setBusy(false);
    }
  };

  const removeLearning = async (r: LearningRecord) => {
    if (!confirm("この学びの記録を削除します（証跡の画像も消えます）。よろしいですか？")) return;
    setBusy(true);
    try {
      await deleteLearningApi(r.id);
      setRecords((prev) => prev.filter((x) => x.id !== r.id));
      flash("🗑 学びの記録を削除しました");
    } catch (e) {
      setError(e instanceof Error ? e.message : "削除に失敗しました");
    } finally {
      setBusy(false);
    }
  };

  const replaceRecord = (record: LearningRecord) =>
    setRecords((prev) => prev.map((r) => (r.id === record.id ? record : r)));

  const moveToGoal = async (r: LearningRecord) => {
    const firstLine = r.nextAction.trim().split("\n")[0].slice(0, 200);
    if (!confirm(`「${firstLine}」を自分の目標に移します。よろしいですか？`)) return;
    setBusy(true);
    try {
      const { goal } = await createGoalApi({
        level: "monthly",
        title: firstLine,
        detail: r.nextAction.trim(),
        status: "active",
        dueDate: "",
        fromLearningId: r.id,
      });
      setGoals((prev) => [goal, ...prev]);
      setTab("goals");
      flash("🎯 目標に移しました");
    } catch (e) {
      setError(e instanceof Error ? e.message : "目標の追加に失敗しました");
    } finally {
      setBusy(false);
    }
  };

  // 185: 週の実践に並べる 1on1の約束＋ギャップFBの改善計画
  const weeklyLinks = useMemo<WeeklyLink[]>(
    () => [
      ...weeklyLinksFromPromises(promises),
      ...feedbackAll.filter(hasImprovementPlan).map((f) => ({
        key: `fb:${f.id}`,
        date: f.planDue || f.date,
        label: "改善計画",
        text: f.plan,
        status: f.progress.trim() ? "進捗あり" : "",
        href: "/my-growth",
      })),
    ],
    [promises, feedbackAll]
  );
  const goalHandlers = {
    onCreate: async (input: GoalInput) => {
      setBusy(true);
      try {
        const { goal } = await createGoalApi(input);
        setGoals((prev) => [goal, ...prev]);
        flash("🎯 目標を追加しました");
        return null;
      } catch (e) {
        return e instanceof Error ? e.message : "追加に失敗しました";
      } finally {
        setBusy(false);
      }
    },
    onPatch: async (id: string, input: GoalInput) => {
      setBusy(true);
      try {
        const { goal } = await patchGoalApi(id, input);
        setGoals((prev) => prev.map((g) => (g.id === id ? goal : g)));
        flash("💾 目標を更新しました");
        return null;
      } catch (e) {
        return e instanceof Error ? e.message : "更新に失敗しました";
      } finally {
        setBusy(false);
      }
    },
    onDelete: async (g: Goal) => {
      if (!confirm(`「${g.title}」を削除します。よろしいですか？`)) return;
      setBusy(true);
      try {
        await deleteGoalApi(g.id);
        setGoals((prev) => prev.filter((x) => x.id !== g.id));
        flash("🗑 目標を削除しました");
      } catch (e) {
        setError(e instanceof Error ? e.message : "削除に失敗しました");
      } finally {
        setBusy(false);
      }
    },
    onPace: async (p: GrowthPace) => {
      setBusy(true);
      try {
        const { pref } = await saveGrowthPrefApi(p);
        setPace(pref.pace);
        flash("💾 希望のペースを保存しました");
      } catch (e) {
        setError(e instanceof Error ? e.message : "保存に失敗しました");
      } finally {
        setBusy(false);
      }
    },
  };

  // 第26便: 導入期（院長が「👁 スタッフに見せる画面（公開・準備中）」で切り替え。値が無いときは導入期）
  const [intro, setIntro] = useState(true);
  useEffect(() => {
    getContentObject<unknown>(GROWTH_INTRO_KEY)
      .then((v) => setIntro(isGrowthIntro(v)))
      .catch(() => {});
  }, []);

  const router = useRouter();
  // 第27便: 着せかえ・名前・ふりかえりの書けた数（キャラクターの声かけに使う）
  const [sheetTheme, setSheetTheme] = useSheetTheme();
  const [myName, setMyName] = useState("");
  const [reviewCore, setReviewCore] = useState<number | null>(null);
  // 第31便: サーベイの修正が残っているか（残っている間はキャラクターが最初に知らせる）
  const [surveyFixLeft, setSurveyFixLeft] = useState(0);
  useEffect(() => {
    let alive = true;
    fetch("/api/profile", { cache: "no-store", credentials: "same-origin" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { profile?: { name?: string; displayName?: string; needsSurvey?: NeedsSurvey } } | null) => {
        const n = j?.profile?.displayName || j?.profile?.name || "";
        if (alive && n) setMyName(n.split(/[\s　]/)[0]);
        if (alive && j?.profile) {
          const sc = surveyCompletion(j.profile.needsSurvey ?? null);
          setSurveyFixLeft(sc.state === "partial" ? sc.todo.length : 0);
        }
      })
      .catch(() => {});
    fetch("/api/growth/year-review", { cache: "no-store", credentials: "same-origin" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { review: YearReview | null } | null) => {
        if (alive && j) setReviewCore(coreAnsweredCount(j.review));
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);
  // ホームの検索などから「学びを記録する」（/my-growth#learning-new）で来たら、学びの記録をすぐ開く
  useEffect(() => {
    if (typeof window === "undefined" || window.location.hash !== "#learning-new") return;
    const t = setTimeout(() => {
      setTab("learning");
      setEditing("new");
    }, 0);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 第25便: ホームの「今年のふりかえり 書く ›」（/my-growth#year-review）から来たら「面談とふりかえり」を開く
  useEffect(() => {
    if (typeof window === "undefined" || window.location.hash !== "#year-review") return;
    const t = setTimeout(() => setTab("one_on_one"), 0);
    return () => clearTimeout(t);
    // 開いたときに一度だけ（ハッシュが残っていても、そのあとのタブ移動は自由）
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (hidden) {
    return (
      <div className="flex flex-col items-center justify-center py-24 px-4 text-center gap-3">
        <p className="text-3xl">🌱</p>
        <p className="text-sm font-medium text-gray-800">この機能は現在準備中です。</p>
        <p className="text-xs text-muted-foreground">公開までもうしばらくお待ちください。</p>
      </div>
    );
  }

  if (tableMissing) {
    return (
      <div className="max-w-2xl mx-auto p-4">
        <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl">
          <p className="text-sm font-medium text-gray-900">🌱 私のポートフォリオの準備がまだ終わっていません</p>
          <p className="text-xs text-gray-700 mt-2 leading-relaxed">
            データの保存先がまだ作られていません。院長にお伝えください
            （管理者向け: <code className="mx-1">~/Downloads/179_スタッフ育成カルテ_テーブル作成.sql</code>
            を Supabase の SQL Editor で実行してください）。
          </p>
        </div>
      </div>
    );
  }

  // 220 §3: 院長が見る画面と同じ並び。本人には「基本情報」は無い
  // 第25便: 本人の画面はタブ3つ（目標／学び／面談とふりかえり）。概要は「成長の道のり」と「今やること」と重なるのでやめた
  const baseTabs = visibleGrowthTabs({ basic: false, admin: false, overview: false }).map((t) =>
    t.key === "goals"
      ? { ...t, label: "🎯 目標" }
      : t.key === "learning"
        ? { ...t, label: "📚 学び" }
        : t.key === "one_on_one"
          ? { ...t, label: unseenCount > 0 ? `🤝 面談とふりかえり（新着 ${unseenCount}）` : "🤝 面談とふりかえり" }
          : t
  ); // 道しるべ・現在地・アンケート・フィードバックは束ねた先のタブ内（第3便）
  const tabs = baseTabs.map((t) =>
    t.key === "feedback" && unseenCount > 0 ? { ...t, label: `${t.label}（新着 ${unseenCount}）` } : t
  );
  const tab: GrowthTabKey = resolveGrowthTab(rememberedTab, tabs);
  // 第30便: 分かち合い — 日々の気づきに書き出しを入れて開く（インサイドアウト：まず自分から）
  const shareToKizuki = (topic: string) => {
    try {
      sessionStorage.setItem(KIZUKI_PREFILL_KEY, shareTemplate(topic));
    } catch {
      /* 書き出しが入らなくても開く */
    }
    router.push("/kizuki");
  };

  // 第27便: 「＋ 学びを記録する」— 学びタブを開き、記録の欄を出してそこまで動かす
  const openNewLearning = () => {
    setTab("learning");
    setEditing("new");
    setMsg("");
    setTimeout(() => {
      document.querySelector("[data-learning-panel]")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 120);
  };
  // キャラクターの声かけ（その時にいちばん大事な1つだけ）
  const coreTotal = YEAR_REVIEW_CORE_IDS.length;
  const reviewLeft = reviewCore === null ? null : coreTotal - reviewCore;
  const heroHappy = (reviewLeft !== null && reviewLeft <= 0) || records.length > 0;
  const heroMessage =
    surveyFixLeft > 0
      ? `サーベイの修正が、あと${surveyFixLeft}つあるよ。マイプロフィールで直せるよ`
      : intro && reviewLeft !== null && reviewLeft > 0
      ? reviewLeft === coreTotal
        ? `今年のふりかえり、まずは${coreTotal}問だけ書いてみよう`
        : `ふりかえり、あと${reviewLeft}問！短くて大丈夫だよ`
      : records.length === 0
        ? "学んだことを1つ、残してみよう。小さなことで大丈夫"
        : intro && reviewLeft === 0
          ? `ふりかえり書けたね！面談で院長と一緒に見よう`
          : `学び${records.length}件。次は、だれかに分かち合ってみよう`;

  // 第25便: 道のり・ピラミッドから、タブを開いてその場所まで動かす（ホームの「書く ›」= #year-review も）
  const goTo = (t: PathTarget) => {
    setTab(t.tab);
    if (!t.anchor) return;
    const sel = t.anchor;
    setTimeout(() => {
      const el = document.querySelector(sel);
      if (el instanceof HTMLDetailsElement) el.open = true;
      el?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 120);
  };
  const purposeGoal = goals.find((g) => g.level === "purpose");
  const monthlyGoal = goals.find((g) => g.level === "monthly");

  return (
    <div className="max-w-3xl mx-auto space-y-3" style={sheetColorStyle(sheetTheme.color)} data-sheet-color={sheetTheme.color}>
      {/* 227 §1: 「3つだけです」は実際のタブ（7つ）と合っていないので消した。
          すぐ下のタブの帯が、見られるものの一覧になっている。
          227 §2: 担当の管理者も見られる（220の決まり）ので「院長と担当の方」に直した */}
      {/* 第27便: わたしのシート（キャラクターと色を選べる・学びの記録の入口） */}
      {loaded && (
        <SheetHero
          name={myName}
          theme={sheetTheme}
          onTheme={setSheetTheme}
          happy={heroHappy}
          message={heroMessage}
          stats={[
            { label: "学び", value: `${records.length}件` },
            ...(reviewCore !== null ? [{ label: "ふりかえり", value: `${reviewCore}/${YEAR_REVIEW_CORE_IDS.length}` }] : []),
            ...(!intro ? [{ label: "目標", value: `${new Set(goals.map((g) => g.level)).size}/6段` }] : []),
          ]}
          onAddLearning={openNewLearning}
        />
      )}

      {/* 第34便: わたしの締切・目標に向けた指標（今週やった✓）・続けて記録した日 */}
      {loaded && (
        <MyIndicators
          goals={goals}
          records={records}
          onOpenGoals={() => setTab("goals")}
          extraDeadlines={
            reviewCore !== null && reviewCore < YEAR_REVIEW_CORE_IDS.length
              ? [{ title: `今年のふりかえり（あと${YEAR_REVIEW_CORE_IDS.length - reviewCore}問）`, due: `${today.slice(0, 4)}-12-31`, onClick: () => {
                  const el = document.querySelector("[data-year-review]");
                  if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
                  else setTab("one_on_one");
                } }]
              : []
          }
        />
      )}

      <details className="text-[11px] text-gray-600">
        <summary className="cursor-pointer select-none">だれが見られる？</summary>
        <p className="mt-1 leading-relaxed">
          自分の学びと目標は自分で書き、院長と担当の方も見ることができます。ほかのスタッフの記録は見られません。
        </p>
      </details>

      {/* 第25便: 入口「成長の道のり」（次にやる1つだけを光らせる。5つそろったら1行にたたむ） */}
      {loaded && <GrowthPath goals={goals} records={records} today={mySchedules?.today || today} onGo={goTo} intro={intro} />}

      {/* 第26便: 導入期は、ふりかえりをいちばん上に（タブの中には出さない） */}
      {loaded && intro && <YearReviewCard mode="self" defaultOpen />}

      {/* スタッフのポートフォリオ §3: 最初に見る3つ（197 B-2 の「次回1on1」もここに含めた）
          第26便: 導入期は出さない（はじめての年は、ふりかえりだけに集中する） */}
      {loaded && !intro && (
        <StaffSheetTop
          mode="self"
          today={mySchedules?.today || today}
          schedule={mySchedules === null ? undefined : toSheetSchedule(mySchedules.mine[0])}
          presurveyEnabled={mySchedules?.alertsEnabled === true}
          bookingEnabled={flags.one_on_one_booking === true}
          goals={goals}
          promises={promises}
          onOpenTab={setTab}
          onPromiseStatus={async (p, status) => {
            try {
              const { status: saved } = await savePromiseStatusApi({
                oneOnOneKey: p.oneOnOneKey,
                ownerId: p.ownerId,
                status,
                note: p.note,
              });
              setPromises((prev) =>
                prev.map((x) =>
                  x.oneOnOneKey === p.oneOnOneKey && x.ownerId === p.ownerId
                    ? { ...x, status: saved.status, note: saved.note, updatedAt: saved.updatedAt }
                    : x
                )
              );
              flash("💾 取り組み状況を保存しました");
            } catch (e) {
              setError(e instanceof Error ? e.message : "保存に失敗しました");
            }
          }}
        />
      )}


      <GrowthTabsBar tabs={tabs} current={tab} onChange={setTab} label="私のポートフォリオの表示切替" />
      {/* 195: 印刷用の表示（自分の記録だけ） */}
      <div className="flex justify-end">
        <Link href="/my-growth/print" className="text-xs px-3 py-1.5 border border-gray-300 text-gray-700 rounded-full hover:bg-gray-50 min-h-[32px] inline-flex items-center" data-print-link>
          🖨 印刷用に表示
        </Link>
      </div>

      {error && (
        <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg p-2">{error}</p>
      )}
      {msg && (
        <p className="text-xs text-teal-800 bg-teal-50 border border-teal-200 rounded-lg p-2">{msg}</p>
      )}

      {!loaded ? (
        <p className="text-xs text-gray-500">読み込み中…</p>
      ) : tab === "overview" ? (
        // 220 §2-3: 各タブの最新1件だけを小さなカードで並べる
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2" data-tab-panel="overview">
          {/* 第5便: 🧭 サーベイの入口（登録・修正はプロフィール画面で＝二重入力を作らない） */}
          <Link
            href="/profile#needs-survey"
            className="sm:col-span-2 flex items-center justify-between rounded-xl border border-teal-200 bg-teal-50/50 p-3 hover:bg-teal-50"
            data-survey-entry
          >
            <span className="text-sm text-gray-900">🧭 5つの基本的欲求サーベイを登録・修正する</span>
            <span className="text-xs text-teal-800 underline underline-offset-2">プロフィール画面へ →</span>
          </Link>
          <MyCard title="🎯 目標" onMore={() => setTab("goals")}>
            {purposeGoal || monthlyGoal ? (
              <>
                <p className="text-[12px] text-gray-900 line-clamp-2">目的: {purposeGoal?.title || "未記入"}</p>
                <p className="text-[12px] text-gray-900 line-clamp-2">今月: {monthlyGoal?.title || "未記入"}</p>
              </>
            ) : (
              <p className="text-[11px] text-gray-500">まだ目標が書かれていません。</p>
            )}
          </MyCard>
          <MyCard title="🤝 1on1" onMore={() => setTab("one_on_one")}>
            {promises.length === 0 ? (
              <p className="text-[11px] text-gray-500">まだ約束がありません。</p>
            ) : (
              <>
                <p className="text-[11px] text-gray-500">{promises[0].heldOn.replaceAll("-", "/")}</p>
                <p className="text-[12px] text-gray-900 line-clamp-2">{promises[0].text}</p>
              </>
            )}
          </MyCard>
          <MyCard title="🌟 フィードバック" onMore={() => setTab("one_on_one")}>
            {feedbackAll.length === 0 ? (
              <p className="text-[11px] text-gray-500">まだ記録がありません。</p>
            ) : (
              <p className="text-[12px] text-gray-900">
                <span className="text-[11px] text-gray-500 mr-1">{feedbackAll[0].date.replaceAll("-", "/")}</span>
                {feedbackAll[0].type === "gap" ? "ギャップフィードバック" : "ポジティブフィードバック"}
                {unseenCount > 0 && <span className="ml-1 text-[11px] text-amber-800">（新着 {unseenCount}）</span>}
              </p>
            )}
          </MyCard>
          <MyCard title="📚 学び" onMore={() => setTab("learning")}>
            {records.length === 0 ? (
              <p className="text-[11px] text-gray-500">まだ学びの記録がありません。</p>
            ) : (
              <p className="text-[12px] text-gray-900 line-clamp-2">
                <span className="text-[11px] text-gray-500 mr-1">{formatDates(records[0].dates)}</span>
                {courses.find((c) => c.id === records[0].courseId)?.name ?? "（講座不明）"}
              </p>
            )}
          </MyCard>
          <MyCard title="🧭 現在地" onMore={() => setTab("goals")}>
            <p className="text-[11px] text-gray-600">成長マトリクスの位置と、必須の学びの進み具合を見られます。</p>
          </MyCard>
          <MyCard title="📝 アンケート" onMore={() => setTab("one_on_one")}>
            <p className="text-[11px] text-gray-600">次の1on1の事前アンケートに答えられます。</p>
          </MyCard>
        </div>
      ) : tab === "learning" ? (
        <section className="space-y-3 scroll-mt-20" data-learning-panel>
          {/* 第155便: 休診日の出勤の目的とふりかえり（休診日の画面で書いたものがそのまま出る） */}
          <KyushinPortfolio />
          <DailyPortfolio />
          <YakuwariPortfolio />
          {/* 第27便: 学びの3ステップ（学ぶ → 実践 → 分かち合う）。何を書けばよいかを先に見せる */}
          <div className="rounded-xl border border-gray-200 bg-white p-3">
            <p className="text-sm font-semibold text-gray-900">学びの記録は、この3つ</p>
            <ol className="mt-2 grid grid-cols-3 gap-2 text-center">
              <li className="rounded-lg bg-sky-50 px-2 py-2">
                <p className="text-xs font-semibold text-sky-900">1. 学ぶ</p>
                <p className="mt-0.5 text-[11px] text-gray-600">研修・勉強会・本・ブックの章</p>
              </li>
              <li className="rounded-lg bg-amber-50 px-2 py-2">
                <p className="text-xs font-semibold text-amber-900">2. やってみる</p>
                <p className="mt-0.5 text-[11px] text-gray-600">1か月以内に職場で1つ使う</p>
              </li>
              <li className="rounded-lg bg-teal-50 px-2 py-2">
                <p className="text-xs font-semibold text-teal-900">3. 分かち合う</p>
                <p className="mt-0.5 text-[11px] text-gray-600">話す場は自分で選んでOK</p>
              </li>
            </ol>
            <p className="mt-2 text-[11px] text-gray-500">まずは「1. 学ぶ」だけ書けば大丈夫。2と3はあとから書き足せます。</p>
            <button
              type="button"
              onClick={() => shareToKizuki("")}
              className="mt-2 w-full rounded-lg border border-teal-300 bg-white px-3 py-2 text-xs font-medium text-teal-800 hover:bg-teal-50 min-h-[40px]"
            >
              🍀 「3. 分かち合う」— 日々の気づきに書く
            </button>
          </div>
          {editing === "new" ? (
            <LearningRecordForm
              key="new"
              draftKey="growth:learning:new"
              initial={emptyLearningForm()}
              courses={courses}
              myRequests={myRequests}
              aiDraftEnabled={aiDraftEnabled}
              busy={busy}
              isEdit={false}
              onCancel={() => setEditing("")}
              onRequestCreated={(r) => setMyRequests((prev) => [...prev, r])}
              onSubmit={(input, evidence) => submitLearning("new", input, evidence)}
            />
          ) : (
            <NewLearningButton onClick={() => setEditing("new")} />
          )}
          <LearningRecordList
            records={records}
            courses={courses}
            canEdit
            busy={busy}
            bucketMissing={bucketMissing}
            editingId={editing}
            renderEditor={(r) => (
              <LearningRecordForm
                key={r.id}
                draftKey={`growth:learning:${r.id}`}
                initial={learningFormFrom(r)}
                courses={courses}
                myRequests={myRequests}
                aiDraftEnabled={false}
                busy={busy}
                isEdit
                onCancel={() => setEditing("")}
                onRequestCreated={(rq) => setMyRequests((prev) => [...prev, rq])}
                onSubmit={(input) => submitLearning(r.id, input, null)}
              />
            )}
            onEdit={(r) => {
              setEditing(r.id);
              setMsg("");
            }}
            onDelete={removeLearning}
            onUploadEvidence={async (r, files) => {
              const { record } = await uploadEvidenceApi(r.id, files);
              replaceRecord(record);
            }}
            onDeleteEvidence={async (r, path) => {
              const { record } = await deleteEvidenceApi(r.id, path);
              replaceRecord(record);
            }}
            onMoveToGoal={moveToGoal}
            onShare={(_, courseName) => shareToKizuki(courseName)}
          />
          {/* 第120便: 持っている証明（免許証・認定証・賞状）は、学びの記録のすぐ下の1か所に */}
          <QualificationsPanel self />
        </section>
      ) : tab === "goals" ? (
        <div className="space-y-2" data-tab-panel="goals">
        {/* 第24便: 人生ピラミッド（目的・価値観の土台から今日の行動まで）＋当院の理念と重ねる */}
        <LifePyramid goals={goals} mode="self" onPick={(lv) => goTo({ tab: "goals", anchor: `[data-goal-level="${lv}"]` })} />
        {/* 第25便: 「自分を知る」— 院長の土台の5つの基本的欲求サーベイ（登録・修正はプロフィール画面） */}
        <Link
          href="/profile#needs-survey"
          className="flex items-center justify-between rounded-xl border border-teal-200 bg-teal-50/50 p-3 hover:bg-teal-50"
          data-survey-entry
        >
          <span className="text-sm text-gray-900">自分を知る：5つの基本的欲求サーベイ</span>
          <span className="text-xs text-teal-800 underline underline-offset-2">登録・修正する →</span>
        </Link>
        {michiOk && <MichiHalfGoalsList />}
        <GoalsStaged
          mode="owner"
          goals={goals}
          pace={pace}
          weeklyLinks={weeklyLinks}
          busy={busy}
          draftPrefix="growth:goal"
          onCreate={goalHandlers.onCreate}
          onPatch={goalHandlers.onPatch}
          onDelete={goalHandlers.onDelete}
          onPace={goalHandlers.onPace}
        />
        {/* 🧭 道しるべ（スイッチONのときだけ）と 🧭 現在地 — 「目標と成長」に束ねた（第3便） */}
        {michiOk && <MichiProgressTab />}
        <CurrentPositionCard mode="owner" />
        </div>
      ) : (
        // 🤝 1on1・面談（1on1の約束・事前アンケート・フィードバック — 第3便で束ねた）
        <div className="space-y-2" data-tab-panel="one_on_one">
        {/* 第25便: 今年のふりかえりはこのタブの一番上（12〜1月は開いた状態） */}
        {!intro && <YearReviewCard mode="self" defaultOpen={isYearReviewSeason(mySchedules?.today || today)} />}
        {michiOk && <MichiBrief onOpen={() => setTab("goals")} />}
        {/* 266 §4: 年間計画の今週のひとこと（自分の分・最近4週間） */}
        <WeeklyReflections />
        <PromisesSection
          promises={promises}
          busy={busy}
          onSave={async (p, status, note) => {
            setBusy(true);
            try {
              const { status: saved } = await savePromiseStatusApi({
                oneOnOneKey: p.oneOnOneKey,
                ownerId: p.ownerId,
                status,
                note,
              });
              setPromises((prev) =>
                prev.map((x) =>
                  x.oneOnOneKey === p.oneOnOneKey && x.ownerId === p.ownerId
                    ? { ...x, status: saved.status, note: saved.note, updatedAt: saved.updatedAt }
                    : x
                )
              );
              flash("💾 取り組み状況を保存しました");
              return null;
            } catch (e) {
              return e instanceof Error ? e.message : "保存に失敗しました";
            } finally {
              setBusy(false);
            }
          }}
        />
        <section className="rounded-xl border border-gray-200 bg-white p-3 space-y-2" data-tab-panel="presurvey">
          <h3 className="text-sm font-medium text-gray-900">📝 1on1の事前アンケート</h3>
          {/* 本人に見せる範囲は今までのまま（回答そのものは1on1の事前アンケートの画面で見る・220 §3） */}
        <div>
          <p className="text-[11px] text-gray-600 leading-relaxed">
            1on1の事前アンケートは、次の1on1の予定が登録されると答えられます。
            第1部（働く目的と目標）は、この画面の「🎯 目標」と同じものです。
          </p>
          <Link href="/one-on-one/presurvey" className="inline-flex items-center px-4 py-2 bg-teal-600 text-white rounded-full text-sm hover:bg-teal-700 min-h-[44px]">
            📝 事前アンケートの画面へ
          </Link>
        </div>
              </section>
        <section className="rounded-xl border border-gray-200 bg-white p-3 space-y-2" data-tab-panel="feedback">
          <h3 className="text-sm font-medium text-gray-900">🌟 フィードバックの記録</h3>
        <div>
          <p className="text-[11px] text-gray-600 leading-relaxed">
            院長・担当の管理者からの<strong>ポジティブフィードバック（もらった承認）</strong>と、対面で話し合ったあとに記録された
            <strong>ギャップフィードバック</strong>（①事実・②すり合わせ・③改善計画・その後）です。反応や改善計画の進捗はあなたが書けます。
          </p>
          <FeedbackPanel mode="owner" onLoaded={(list) => setFeedbackAll(list)} />
        </div>
              </section>
        </div>
      )}
    </div>
  );
}

function NewLearningButton({ onClick }: { onClick: () => void }) {
  const hasDraft = useHasDraft("growth:learning:new");
  return (
    <button
      type="button"
      onClick={onClick}
      className="w-full px-4 py-3 bg-[var(--sheet-btn,#0d9488)] text-white rounded-xl text-sm font-medium hover:bg-[var(--sheet-btn-hover,#0f766e)] min-h-[48px]"
    >
      ＋ 学びを記録する{hasDraft ? "（下書きあり）" : ""}
    </button>
  );
}

// ─── 1on1の約束 ───

function PromisesSection({
  promises,
  busy,
  onSave,
}: {
  promises: PromiseItem[];
  busy: boolean;
  onSave: (p: PromiseItem, status: PromiseStatusValue, note: string) => Promise<string | null>;
}) {
  if (promises.length === 0) {
    return (
      <p className="text-xs text-gray-600">
        1on1ノートに「実行の約束」または「次の一歩」が書かれた回がまだありません。
      </p>
    );
  }
  return (
    <section className="space-y-3">
      <p className="text-[11px] text-gray-600 leading-relaxed">
        約束の本文は1on1で合意したものなので、ここでは変えられません（変更は1on1ノートから）。
        ここでは<strong>取り組み状況</strong>を書けます。ギャップフィードバックの改善計画は「🌟 もらった承認・FB」と「🎯 目標」の週の実践に並びます。
      </p>
      <ul className="space-y-2">
        {promises.map((p) => (
          <li key={`${p.ownerId}/${p.oneOnOneKey}`}>
            <PromiseCard p={p} busy={busy} onSave={onSave} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function PromiseCard({
  p,
  busy,
  onSave,
}: {
  p: PromiseItem;
  busy: boolean;
  onSave: (p: PromiseItem, status: PromiseStatusValue, note: string) => Promise<string | null>;
}) {
  const [status, setStatus] = useState<PromiseStatusValue>(p.status ?? "not_started");
  const [note, setNote] = useState(p.note);
  const [error, setError] = useState("");
  const changed = status !== (p.status ?? "not_started") || note !== p.note;
  return (
    <div className="rounded-xl border border-gray-200 bg-white p-3 space-y-2">
      <p className="text-[11px] text-gray-500">
        📅 {p.heldOn.replaceAll("-", "/")} ・ {p.partnerName}さんと
        {p.mode === "rwdepc" ? (
          <span className="inline-flex items-center">
            （<RwdepcInfo className="text-[11px]" />・実行の約束）
          </span>
        ) : (
          "（次の一歩）"
        )}
        {p.status && (
          <span className="ml-2 px-1.5 py-0.5 rounded-full bg-teal-50 text-teal-800 border border-teal-200 text-[10px]">
            {promiseStatusLabel(p.status)}
          </span>
        )}
      </p>
      <p className="text-sm text-gray-900 whitespace-pre-wrap">{p.text}</p>
      <div className="flex flex-wrap gap-2">
        {PROMISE_STATUSES.map((s) => (
          <label key={s.value} className="flex items-center gap-1 text-[12px] text-gray-800 min-h-[36px]">
            <input
              type="radio"
              name={`st-${p.ownerId}-${p.oneOnOneKey}`}
              checked={status === s.value}
              onChange={() => setStatus(s.value)}
            />
            {s.label}
          </label>
        ))}
      </div>
      <textarea
        value={note}
        onChange={(e) => setNote(e.target.value)}
        rows={2}
        placeholder="取り組んでみてどうだったか（任意）"
        className="w-full rounded-md border border-gray-200 px-3 py-2 text-sm bg-white"
      />
      {error && <p className="text-[11px] text-red-700">{error}</p>}
      <button
        type="button"
        disabled={busy || !changed}
        onClick={async () => {
          const err = await onSave(p, status, note);
          setError(err ?? "");
        }}
        className="px-3 py-2 bg-teal-600 text-white rounded-full text-xs hover:bg-teal-700 disabled:opacity-40 min-h-[40px]"
      >
        💾 取り組み状況を保存
      </button>
    </div>
  );
}

/** 220 §2-3: 概要タブの小さなカード（「すべて見る →」でそのタブへ） */
function MyCard({
  title,
  onMore,
  children,
}: {
  title: string;
  onMore: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border border-gray-200 bg-white p-3 space-y-1" data-overview-card={title}>
      <div className="flex items-center justify-between gap-2">
        <p className="text-[12px] font-medium text-gray-900">{title}</p>
        <button type="button" onClick={onMore} className="text-[11px] text-teal-800 underline underline-offset-2 shrink-0 min-h-[28px]">
          すべて見る →
        </button>
      </div>
      {children}
    </div>
  );
}

/** スタッフのポートフォリオ §3-1: 予定（ScheduleView）を最初の画面の形にする。無ければ null */
function toSheetSchedule(
  v: { id: string; date: string; time: string; partnerName: string; partnerIsDirector: boolean; answered: boolean; state: string } | undefined
): SheetSchedule | null {
  if (!v) return null;
  return {
    id: v.id,
    date: v.date,
    time: v.time,
    partnerName: v.partnerIsDirector ? "院長" : v.partnerName,
    answered: v.answered,
    state: v.state,
  };
}
