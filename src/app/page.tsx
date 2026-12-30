"use client";

import { KyushinHomeEntry } from "@/components/kyushin/KyushinHomeEntry";
import { DailyHomeEntry } from "@/components/daily/DailyHomeEntry";
import { YakuwariHomeEntry } from "@/components/yakuwari/YakuwariHomeEntry";
import { WeeklyStepHomeCard } from "@/components/growth-actions/WeeklyStepHomeCard";
import { MySheetHomeCard } from "@/components/MySheetHomeCard";
import { SurveyHomeEntry } from "@/components/SurveyHomeEntry";
import { DeputyHomeEntry } from "@/components/staff-file/DeputyHomeEntry";
import { Fragment, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { PresurveyAlertBanner, ScheduleReminderBanner } from "@/components/OneOnOneSchedule";
import { NoticesHomeBanner } from "@/components/notices/NoticesAlerts";
import { GanttAlerts } from "@/components/gantt/GanttConnect";
import { DateTimeSelect } from "@/components/TimeSelect";
import {
  loadPortalItems,
  savePortalItems,
  loadTodayWord,
  loadCharacterSettings,
  appendNewsLog,
} from "@/lib/portal-store";
import CharacterNotification from "@/components/CharacterNotification";
import { loadTasks, taskCounts, assigneesOf } from "@/lib/staff-tasks";
import { resolveTaskActor } from "@/lib/task-actor";
import { HomeLauncher } from "@/components/home/HomeLauncher";
import { MascotStage } from "@/components/home/MascotStage";
import { MessagesHomeEntry } from "@/components/home/MessagesHomeEntry";
import { YearReviewHomeEntry } from "@/components/YearReviewHomeEntry";
import { useUiLook } from "@/lib/ui-mode";
import { getCurrentActorName, monthlyTopContributors } from "@/lib/news-log";
import { ThankyouFormModal } from "@/components/ThankyouFormModal";
import { useFeatureFlags } from "@/lib/use-feature-flags";
import {
  useNewsReactions,
  ReactionBar,
  ReactionSummary,
} from "@/components/NewsReactions";
import {
  useNewsColumns,
  NewsColumnsSelector,
  NewsGrid,
} from "@/components/NewsColumns";
import { NEWS_AUTHOR_LS_KEY } from "@/lib/news-reactions";
import {
  QUICK_ACCESS_KEY,
  applyQuickAccessLayout,
  type QuickAccessConfig,
  type QuickLinkDef,
} from "@/lib/quick-access";
import {
  CHARACTER_CHOICES,
  loadCharacterOrderedChoices,
} from "@/lib/character-order";
import { WeeklyQuestionSection } from "@/components/WeeklyQuestionSection";
import { MonthlySloganSection } from "@/components/MonthlySloganSection";
import { MonthOpeningShow } from "@/components/MonthOpeningShow";
import { WeatherStrip } from "@/components/WeatherStrip";
import { HomeIdentity } from "@/components/home/HomeIdentity";
import { SecretaryNote } from "@/components/home/SecretaryNote";
import { HomeHeader } from "@/components/home/HomeHeader";
import { HeaderNotices, markNewsSeen } from "@/components/home/HeaderNotices";
import { HomeCategoryTiles } from "@/components/home/HomeCategoryTiles";
import { CollapsedSection, TodaySummary } from "@/components/home/TodaySummary";
import { MonthlyDigestSection } from "@/components/MonthlyDigestSection";
import { AnniversarySection } from "@/components/AnniversarySection";
import { DocTasksHomeAlert } from "@/components/DocTasksHomeAlert";
import { seasonalThemeFor } from "@/lib/seasonal";
import {
  currentYm as currentMascotYm,
  loadMascotDuty,
  mascotForYm,
} from "@/lib/mascot-duty";
import { GanttSummarySection } from "@/components/GanttSummarySection";
import { ClinicMetricsSection } from "@/components/ClinicMetricsSection";
import { LibraryNewsSection } from "@/components/LibraryNewsSection";
import {
  DEFAULT_PORTAL_FEATURES,
  loadPortalFeatures,
  type PortalFeatures,
} from "@/lib/portal-features";
import {
  PORTAL_KEYS,
  URGENCY_META,
  URGENCY_OPTIONS,
  urgencyOf,
  urgencyCardClass,
  isNewsExpired,
  DEFAULT_CHARACTER_SETTINGS,
  DEFAULT_HOME_LAYOUT,
  visibleHomeSectionKeys,
  thankyouToNames,
  formatThankyouTo,
  type ArchivedNewsItem,
  type NewsItem,
  type NewsCategory,
  type Urgency,
  type CharacterSvgType,
  type HiyariItem,
  type HiyariType,
  type ThankyouItem,
  type PolicyItem,
  type TodayWord,
  type HomeSectionConfig,
  type HomeSectionKey,
} from "@/types/portal";

// 投稿フォームのカテゴリ・キャラ選択肢（管理画面と同じ内容）
const NEWS_CATEGORY_CHOICES: { value: NewsCategory; label: string }[] = [
  { value: "important", label: "重要" },
  { value: "drug_info", label: "新薬情報" },
  { value: "notice", label: "お知らせ" },
  { value: "event", label: "イベント" },
];

// キャラ選択肢は lib/character-order.ts に集約（指示書137・並び順は管理画面で変更可能）

// ─── 未取得時のフォールバック（指示書161で「空」に変更） ───
//
// 161の真因はここだった。以前はここに実在の院内文言（お知らせ本文・投稿者名・
// 2026年の経営方針・今日の一言）が書かれていた。
// これらは **クライアントのJSに同梱される**ため、
//   未ログイン → /api/content-store が401 → 取得失敗 → この既定値を表示
// という経路で、APIが正しく401を返していても院内情報が画面に出ていた。
// （院長が見た「投稿日」が常にアクセス時刻だったのがその証拠）
//
// よって、未取得時は **何も出さない**。院内の文言は必ずDB（content_store）に置き、
// 認証を通った人だけがAPI経由で受け取る。ここに実データを書き戻さないこと。
const DEFAULT_NEWS: NewsItem[] = [];

const DEFAULT_TODAY_WORD: TodayWord = {
  text: "",
  author: "",
  updatedAt: "",
};

// ─── カテゴリ別スタイル ───
function dotColor(c: NewsCategory): string {
  switch (c) {
    case "important":
      return "bg-red-500";
    case "drug_info":
      return "bg-green-500";
    case "event":
      return "bg-blue-500";
    case "notice":
    default:
      return "bg-gray-400";
  }
}

function badgeStyle(c: NewsCategory): string {
  switch (c) {
    case "important":
      return "bg-red-50 text-red-700";
    case "drug_info":
      return "bg-green-50 text-green-700";
    case "event":
      return "bg-blue-50 text-blue-700";
    case "notice":
    default:
      return "bg-gray-100 text-gray-600";
  }
}

function categoryLabel(c: NewsCategory): string {
  switch (c) {
    case "important":
      return "重要";
    case "drug_info":
      return "新薬情報";
    case "event":
      return "イベント";
    case "notice":
    default:
      return "お知らせ";
  }
}

function formatDate(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleDateString("ja-JP", {
      month: "numeric",
      day: "numeric",
    });
  } catch {
    return "";
  }
}

// ─── datetime-local（"YYYY-MM-DDTHH:mm"）⇔ ISO 変換（管理画面と同じロジック） ───
function toDatetimeLocal(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(
    d.getDate()
  )}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function datetimeLocalToIso(local: string): string | undefined {
  if (!local) return undefined;
  const d = new Date(local);
  if (Number.isNaN(d.getTime())) return undefined;
  return d.toISOString();
}

// 現在 + days日 を datetime-local 形式で返す（投稿フォームの通知期限の既定値）
function defaultNoticeLocal(days: number): string {
  return toDatetimeLocal(new Date(Date.now() + days * 24 * 60 * 60 * 1000));
}

// ─── クイックアクセス ───
// 166: 項目定義と表示設定（portal_quick_access）は lib/quick-access.ts が正本。
// 未保存のあいだは従来の11項目・従来順のまま。

// 第75便: ホームに残す欄（それ以外は、関係するカテゴリーを開いた中に出す）
const HOME_MAIN_SECTIONS = new Set<HomeSectionKey>(["news", "anniversary", "doc_tasks_alert"]);
// 第111便: カテゴリーを開いた中身は「左のメニューと同じリンク」＋そのまとまりのお知らせだけにそろえる（一貫させる）。
//   ・クイックアクセスは左のメニューと同じリンクの重複なので外した
//   ・ありがとうカードは紙飛行機にまとめた（ホームの部屋の下の「✈️ 紙飛行機」から）。良いこと共有は左のメニューに無い入口だったので外した（データはそのまま）
const SECTION_CATEGORY: Record<string, HomeSectionKey[]> = {
  learn: ["library_news"],
  plaza: ["weekly_question", "monthly_digest"],
  history: ["monthly_slogan", "policy", "gantt_summary", "clinic_metrics"],
};

export default function PortalHome() {
  useUiLook();
  // データ
  const [news, setNews] = useState<NewsItem[]>(DEFAULT_NEWS);
  // キャラ選択肢（表示順は管理画面の character_order・失敗時は既定順のまま）
  const [characterChoices, setCharacterChoices] = useState(CHARACTER_CHOICES);
  useEffect(() => {
    loadCharacterOrderedChoices()
      .then(setCharacterChoices)
      .catch(() => {});
  }, []);
  const [hiyariItems, setHiyariItems] = useState<HiyariItem[]>([]);
  const [thankyouItems, setThankyouItems] = useState<ThankyouItem[]>([]);
  // 161: 未取得のうちは null（カードごと非表示）。既定値に院内文言を持たせない。
  const [activePolicy, setActivePolicy] = useState<PolicyItem | null>(null);
  const [todayWord, setTodayWord] = useState<TodayWord>(DEFAULT_TODAY_WORD);

  // ホーム画面のセクション表示順（管理画面「ポータル管理→レイアウト」で編集）
  const [sectionOrder, setSectionOrder] = useState<HomeSectionKey[]>(
    DEFAULT_HOME_LAYOUT.map((s) => s.key)
  );

  // クイックアクセスの表示項目・並び順（166・管理画面「ポータル管理→レイアウト」で編集）
  // 初期値＝既定の11項目。読み込み失敗時もこのまま（現状どおりの表示）。
  const [quickLinks, setQuickLinks] = useState<QuickLinkDef[]>(() =>
    applyQuickAccessLayout(null)
  );

  // 機能スイッチ（46R。thanksShowcase=ありがとうの常時表示）
  const [features, setFeatures] = useState<PortalFeatures>(
    DEFAULT_PORTAL_FEATURES
  );
  useEffect(() => {
    loadPortalFeatures().then(setFeatures).catch(() => {});
  }, []);

  // タスクの期限切れ・今日件数（バッジ用）
  const [taskAlert, setTaskAlert] = useState<{
    overdue: number;
    today: number;
    /** 第20便: 自分が担当の分 */
    mineOverdue?: number;
    mineToday?: number;
    mineOpen?: number;
  } | null>(null);

  // モーダル状態
  const [selectedNews, setSelectedNews] = useState<NewsItem | null>(null);
  // 第140便: 開いたお知らせは「確認済み」（この端末に覚える）
  useEffect(() => {
    if (selectedNews) markNewsSeen(selectedNews.id);
  }, [selectedNews]);

  // お知らせ投稿フォーム（トップから誰でも投稿・指示書36）
  const [showNewsForm, setShowNewsForm] = useState(false);
  const [noticeDays, setNoticeDays] = useState(
    DEFAULT_CHARACTER_SETTINGS.newsNoticeDays
  );
  const [nfAuthor, setNfAuthor] = useState("");
  const [nfTitle, setNfTitle] = useState("");
  const [nfCategory, setNfCategory] = useState<NewsCategory>("notice");
  const [nfUrgency, setNfUrgency] = useState<Urgency>("normal");
  const [nfContent, setNfContent] = useState("");
  const [nfNoticeUntil, setNfNoticeUntil] = useState("");
  const [nfCharacter, setNfCharacter] = useState<CharacterSvgType | "">("");

  // 🙌 今月の共有（貢献の称賛表示。0件の月は非表示）
  const [monthlyTop, setMonthlyTop] = useState<
    { author: string; count: number }[]
  >([]);

  // お知らせリアクション（👍✅❤️🙏🎉・匿名OK）
  const reactions = useNewsReactions();

  // 新着情報カードの列数（既定2列・1〜4列・localStorage保持）
  const { columns, effectiveCols, changeColumns } = useNewsColumns();

  // 106: hiyari フラグON時、気づきシェアを「✨良いこと共有」専用に縮小
  //（見出し・種別2択・クイックアクセス・投稿typeを連動。OFF時は従来と完全に同一表示）
  const { flags: featureFlags } = useFeatureFlags();
  // 146-D: 当月の季節テーマ（純粋計算・データ取得なし）
  const seasonal = seasonalThemeFor();

  // 146-A: 当月の当番マスコット（フラグOFFなら読み込まない）
  const [dutyMascot, setDutyMascot] = useState<CharacterSvgType | null>(null);
  useEffect(() => {
    if (!featureFlags.mascot_duty) {
      setDutyMascot(null);
      return;
    }
    let cancelled = false;
    loadMascotDuty()
      .then((store) => {
        if (!cancelled) setDutyMascot(mascotForYm(store, currentMascotYm()));
      })
      .catch(() => {
        /* 取得失敗時は非表示のまま（ホームは壊さない） */
      });
    return () => {
      cancelled = true;
    };
  }, [featureFlags.mascot_duty]);

  // 気づきシェア投稿フォーム
  const [showHiyariForm, setShowHiyariForm] = useState(false);
  const [hiyariType, setHiyariType] = useState<HiyariType>("hiyari");
  const [hiyariText, setHiyariText] = useState("");
  const [hiyariRole, setHiyariRole] = useState("マルチタスク医療事務");
  const [isAnonymous, setIsAnonymous] = useState(true);

  // ありがとうカード投稿フォーム（指示書105で ThankyouFormModal に切り出し・挙動は従来と同一）
  const [showThankyouForm, setShowThankyouForm] = useState(false);

  const [submitting, setSubmitting] = useState(false);

  // 新着情報セクションへのスクロール用ref
  const newsSectionRef = useRef<HTMLElement>(null);

  // モーダル表示中は背景スクロールをロックし、Escで閉じる
  useEffect(() => {
    if (!selectedNews) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelectedNews(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [selectedNews]);

  // 投稿フォームモーダルも同様（背景スクロールロック＋Escで閉じる）
  useEffect(() => {
    if (!showNewsForm) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setShowNewsForm(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [showNewsForm]);

  // 発信者名のプリフィル: 前回入力（localStorage）→ ログイン中ならプロフィール名で上書き
  useEffect(() => {
    try {
      const saved = localStorage.getItem(NEWS_AUTHOR_LS_KEY);
      if (saved) setNfAuthor(saved);
    } catch {
      // localStorage不可の環境では空のまま（手入力）
    }
    getCurrentActorName()
      .then((name) => {
        if (name) setNfAuthor(name);
      })
      .catch(() => {});
  }, []);


  useEffect(() => {
    const fetchAll = async () => {
      const [
        newsList,
        newsArchiveList,
        hiyariList,
        tyList,
        policyList,
        word,
        charSettings,
        layout,
        quickAccessLayout,
      ] = await Promise.all([
        loadPortalItems<NewsItem>(PORTAL_KEYS.news, DEFAULT_NEWS),
        loadPortalItems<ArchivedNewsItem>(PORTAL_KEYS.newsArchive, []),
        loadPortalItems<HiyariItem>(PORTAL_KEYS.hiyari, []),
        loadPortalItems<ThankyouItem>(PORTAL_KEYS.thankyou, []),
        loadPortalItems<PolicyItem>(PORTAL_KEYS.policy, []),
        loadTodayWord(DEFAULT_TODAY_WORD),
        loadCharacterSettings(),
        loadPortalItems<HomeSectionConfig>(
          PORTAL_KEYS.homeLayout,
          DEFAULT_HOME_LAYOUT
        ),
        loadPortalItems<QuickAccessConfig>(QUICK_ACCESS_KEY, []),
      ]);

      setSectionOrder(visibleHomeSectionKeys(layout));
      setQuickLinks(applyQuickAccessLayout(quickAccessLayout));

      // 期限切れ（noticeUntil超過 or createdAt+newsNoticeDays超過）は表示しない。
      const days =
        charSettings.newsNoticeDays ?? DEFAULT_CHARACTER_SETTINGS.newsNoticeDays;
      setNoticeDays(days);
      setNews(
        newsList
          .filter((n) => n.isActive && !isNewsExpired(n, days))
          .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))
          .slice(0, 5)
      );
      // 🙌 今月の共有: 掲載中＋アーカイブの全投稿から今月分を集計
      setMonthlyTop(monthlyTopContributors([...newsList, ...newsArchiveList]));
      setHiyariItems(
        [...hiyariList]
          .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))
          .slice(0, 3)
      );
      setThankyouItems(
        // 論理削除済みは表示しない（指示書105。deleted 未定義の既存データはそのまま表示）
        tyList
          .filter((t) => !t.deleted)
          .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))
          .slice(0, 3)
      );
      const active = policyList.find((p) => p.isActive) ?? policyList[0] ?? null;
      setActivePolicy(active);
      setTodayWord(word);
    };
    fetchAll().catch(() => {});
  }, []);

  // タスクの超過/今日件数を算出（クライアント側＝SSR安全）
  useEffect(() => {
    loadTasks()
      .then((tasks) => {
        const now = new Date();
        const c = taskCounts(tasks, now);
        // 第20便: 自分の担当の分も数える（名前が分かるときだけ）
        resolveTaskActor()
          .then((me) => {
            const mine =
              me && me !== "匿名"
                ? taskCounts(tasks.filter((t) => assigneesOf(t).includes(me)), now)
                : null;
            setTaskAlert({
              overdue: c.overdue,
              today: c.today,
              mineOverdue: mine?.overdue ?? 0,
              mineToday: mine?.today ?? 0,
              mineOpen: mine?.open ?? 0,
            });
          })
          .catch(() => setTaskAlert({ overdue: c.overdue, today: c.today }));
      })
      .catch(() => {});
  }, []);

  // お知らせ投稿フォームを開く（通知期限の既定値をセット）
  const openNewsForm = () => {
    setNfNoticeUntil(defaultNoticeLocal(noticeDays));
    setShowNewsForm(true);
  };

  // お知らせ投稿（管理画面の追加と同じデータ形式で portal_news へ保存）
  const handleNewsSubmit = async () => {
    const author = nfAuthor.trim();
    const title = nfTitle.trim();
    if (!author || !title) return;
    setSubmitting(true);
    try {
      const current = await loadPortalItems<NewsItem>(PORTAL_KEYS.news, []);
      const item: NewsItem = {
        id: `news_${Date.now()}`,
        title,
        category: nfCategory,
        urgency: nfUrgency,
        author,
        content: nfContent.trim(),
        createdAt: new Date().toISOString(),
        isActive: true,
        noticeUntil: datetimeLocalToIso(nfNoticeUntil),
        character: nfCharacter || undefined,
      };
      const ok = await savePortalItems(PORTAL_KEYS.news, [item, ...current]);
      if (!ok) {
        alert("保存に失敗しました");
        return;
      }
      // 操作ログ（失敗しても投稿自体は成立させる）
      await appendNewsLog({
        action: "create",
        newsId: item.id,
        newsTitle: item.title,
        actor: author,
        source: "top",
      }).catch(() => {});
      try {
        localStorage.setItem(NEWS_AUTHOR_LS_KEY, author);
      } catch {
        // 記憶できない環境では次回も手入力
      }
      // 画面へ即時反映（新着一覧・通知アニメ・今月の共有）
      setNews((prev) => [item, ...prev].slice(0, 5));
      setMonthlyTop((prev) => {
        const next = prev.map((t) =>
          t.author === author ? { ...t, count: t.count + 1 } : t
        );
        if (!next.some((t) => t.author === author)) {
          next.push({ author, count: 1 });
        }
        return next.sort((a, b) => b.count - a.count).slice(0, 3);
      });
      setNfTitle("");
      setNfContent("");
      setNfCategory("notice");
      setNfUrgency("normal");
      setNfCharacter("");
      setShowNewsForm(false);
    } finally {
      setSubmitting(false);
    }
  };

  // 気づきシェア投稿
  const handleHiyariSubmit = async () => {
    if (!hiyariText.trim()) return;
    setSubmitting(true);
    try {
      const current = await loadPortalItems<HiyariItem>(PORTAL_KEYS.hiyari, []);
      const newItem: HiyariItem = {
        id: `hi_${Date.now()}`,
        // 106: hiyari フラグON時、このフォームは「良いこと共有」専用（ヒヤリは /hiyari-report へ）
        type: featureFlags.hiyari ? "good" : hiyariType,
        text: hiyariText.trim(),
        role: hiyariRole,
        isAnonymous,
        createdAt: new Date().toISOString(),
      };
      const next = [newItem, ...current];
      const ok = await savePortalItems(PORTAL_KEYS.hiyari, next);
      if (!ok) {
        alert("保存に失敗しました");
        return;
      }
      setHiyariItems(next.slice(0, 3));
      setHiyariText("");
      setHiyariType("hiyari");
      setIsAnonymous(true);
      setShowHiyariForm(false);
    } finally {
      setSubmitting(false);
    }
  };

  // 第74便: 今日やること（MascotStage の3列目に置く）
  const todayNode = (
    <>
      {/* 第22便②: 今日やること＝ホームの主役。知らせが無い日は「ありません」と出す（:has で判定・globals.css） */}
      <section data-home-today>
        <div>
          <div className="today-list">
        {/* 第9便→第31便: サーベイ。修正が必要な人には、直し終わるまでいちばん上に出す */}
        <div className="mt-2 empty:hidden">
          <SurveyHomeEntry />
        </div>
        {/* 第155便: 休診日のやること（希望の締切・記録・確定待ち） */}
        <KyushinHomeEntry />
        <DailyHomeEntry />
        <YakuwariHomeEntry />
        <ScheduleReminderBanner />
        <PresurveyAlertBanner />
        {/* 228: お知らせ・イベント（未読・出欠の締切前の未回答） */}
        <NoticesHomeBanner />
        {/* 265: 年間計画の知らせ（手伝います・院長の判断。年間計画を見られる人の自分あてだけ） */}
        <GanttAlerts compact />
        {/* 成功の原則：今週の一歩（本人だけ・期間中だけ） */}
        <WeeklyStepHomeCard />
        {/* 第20便: みんなのタスク（自分の担当を先に。超過・今日・自分の担当が0なら出さない） */}
        {taskAlert &&
          ((taskAlert.mineOpen ?? 0) > 0 || taskAlert.overdue > 0 || taskAlert.today > 0) && (
            <Link
              href={(taskAlert.mineOpen ?? 0) > 0 ? "/tasks?mine=1" : "/tasks"}
              className="mt-2 flex items-center gap-3 p-3 bg-white border border-gray-100 rounded-xl hover:bg-gray-50 active:bg-gray-100 transition-colors"
            >
              <span className="text-xl">📋</span>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-gray-900">みんなのタスク</p>
                <p className="text-xs text-gray-600">
                  {(taskAlert.mineOpen ?? 0) > 0
                    ? `あなたの担当 ${taskAlert.mineOpen}件（押すと自分の分だけ開きます）`
                    : "期限が近いタスクがあります"}
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-end gap-1.5 flex-shrink-0">
                {(taskAlert.mineOverdue ?? 0) > 0 && (
                  <span className="text-xs px-2 py-1 rounded-full font-medium bg-red-50 text-red-700">
                    自分 超過 {taskAlert.mineOverdue}件
                  </span>
                )}
                {(taskAlert.mineToday ?? 0) > 0 && (
                  <span className="text-xs px-2 py-1 rounded-full font-medium bg-yellow-50 text-yellow-700">
                    自分 今日 {taskAlert.mineToday}件
                  </span>
                )}
                {(taskAlert.mineOpen ?? 0) === 0 && taskAlert.overdue > 0 && (
                  <span className="text-xs px-2 py-1 rounded-full font-medium bg-red-50 text-red-700">
                    超過 {taskAlert.overdue}件
                  </span>
                )}
                {(taskAlert.mineOpen ?? 0) === 0 && taskAlert.today > 0 && (
                  <span className="text-xs px-2 py-1 rounded-full font-medium bg-yellow-50 text-yellow-700">
                    今日 {taskAlert.today}件
                  </span>
                )}
              </div>
            </Link>
          )}
        {/* スタッフのポートフォリオ §1: 私のポートフォリオの入口（シートを開ける人だけ） */}
        <div className="mt-2 empty:hidden">
          <MySheetHomeCard />
        </div>
        {/* 第22便⑥: 12〜1月だけ「今年のふりかえり」（書き終えたら消える） */}
        <YearReviewHomeEntry />
        {/* 第11便: 事務長代行（指名された人）の入口 */}
        <div className="mt-2 empty:hidden">
          <DeputyHomeEntry />
        </div>
          </div>
          <p className="today-empty mt-1 text-sm text-gray-600">今日のあなたあての知らせはありません。</p>
        </div>
      </section>
    </>
  );

  // セクション単位のJSX（管理画面「レイアウト」タブの並び順・表示設定に従って描画順を決める）
  const sectionNodes: Record<HomeSectionKey, React.ReactNode> = {
    // 第74便: あいさつ・「本日の診療も、四方よしの精神で。」は見出しに、今日の一言はチワワの吹き出しに一本化（ここでは重ねて出さない）
    today_word: null,
    // 141: 当月未設定なら null（カードごと非表示）
    monthly_slogan: <MonthlySloganSection />,
    // 146-C: 前月分の分かち愛ダイジェスト（投稿0件なら null）
    monthly_digest: featureFlags.monthly_digest ? (
      <MonthlyDigestSection />
    ) : null,
    // 146-E: 記念日当日だけ・本人にのみ（該当なしなら null）
    anniversary: featureFlags.anniversary ? <AnniversarySection /> : null,
    // 154: 書類進捗の滞留アラート。指名された人・滞留ありのときだけ中身が出る
    //（コンポーネント側で probe して判断するのでフラグ連動は不要）
    doc_tasks_alert: <DocTasksHomeAlert />,
    news: (
      <section
        ref={newsSectionRef}
        className="px-4 py-5 border-b border-gray-100 scroll-mt-16"
      >
        <div className="flex items-center justify-between gap-2 mb-3">
          {/* 271: 文字を大きくしても見出しを折り返さない（右のボタンの側で折り返す） */}
          <h2 className="shrink-0 whitespace-nowrap text-xs font-medium text-gray-800 uppercase tracking-wider">
            お知らせ
          </h2>
          {/* 130: 投稿導線の視認性向上（ボタン拡大+最濃階調+影）。flex-wrapは375pxはみ出し防止 */}
          <div className="flex min-w-0 items-center justify-end gap-2 flex-wrap">
            {/* 第15便: 0件のときは件数と列の切り替えを出さない（何の数字か分からないため）。列には見出しを付ける */}
            {news.length > 0 && (
              <>
                <span className="text-xs text-gray-600">{news.length}件</span>
                <span className="text-[11px] text-gray-500">並べる列</span>
                <NewsColumnsSelector columns={columns} onChange={changeColumns} />
              </>
            )}
            <button
              type="button"
              onClick={openNewsForm}
              className="text-sm font-medium px-4 py-2 rounded-full bg-teal-700 text-white shadow-md hover:bg-teal-800 hover:shadow-lg transition-colors"
            >
              ＋ お知らせを共有
            </button>
          </div>
        </div>

        <NewsGrid cols={effectiveCols}>
          {news.map((item) => (
            <div
              key={item.id}
              onClick={() => setSelectedNews(item)}
              className={`p-4 rounded-xl cursor-pointer hover:bg-gray-50 active:bg-gray-100 transition-colors ${
                urgencyCardClass(item) || "bg-white border border-gray-100"
              }`}
            >
              {/* 上段: 未読ドット＋タイトル（2行省略） */}
              <div className="flex items-start gap-2">
                <div
                  className={`w-2 h-2 rounded-full mt-2 flex-shrink-0 ${dotColor(
                    item.category
                  )}`}
                />
                <p className="flex-1 min-w-0 text-base text-gray-900 leading-snug line-clamp-2">
                  {item.title}
                </p>
              </div>
              {/* 中段: 日付・発信者・リアクション */}
              <p className="text-xs text-gray-600 mt-1 pl-4">
                {formatDate(item.createdAt)} · 👤 {item.author}{" "}
                <ReactionSummary map={reactions.map} newsId={item.id} />
              </p>
              {/* 下段: バッジ（折り返し） */}
              <div className="flex flex-wrap gap-1 mt-2 pl-4">
                <span
                  className={`inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full font-medium ${
                    URGENCY_META[urgencyOf(item)].badge
                  }`}
                >
                  {URGENCY_META[urgencyOf(item)].emoji}{" "}
                  {URGENCY_META[urgencyOf(item)].label}
                </span>
                <span
                  className={`text-xs px-2 py-0.5 rounded-full font-medium ${badgeStyle(
                    item.category
                  )}`}
                >
                  {categoryLabel(item.category)}
                </span>
              </div>
            </div>
          ))}
        </NewsGrid>
        {news.length === 0 && (
          <p className="text-xs text-gray-600 py-4 text-center">
            お知らせはありません
          </p>
        )}

        {/* 🙌 今月の共有（称賛表示。競争を煽らず名前と件数のみ・0件の月は非表示） */}
        {monthlyTop.length > 0 && (
          <div className="mt-3 p-3 bg-gray-50 border border-gray-100 rounded-xl">
            <p className="text-xs font-medium text-gray-700 mb-1">
              🙌 今月の共有
            </p>
            <p className="text-xs text-gray-600">
              {monthlyTop
                .map((t) => `${t.author}さん ${t.count}件`)
                .join("・")}
              　ありがとうございます
            </p>
          </div>
        )}
      </section>
    ),
    quick_access: (
      <section className="px-4 py-5 border-b border-gray-100">
        <h2 className="text-xs font-medium text-gray-800 uppercase tracking-wider mb-3">
          クイックアクセス
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-3">
          {(featureFlags.hiyari
            ? // 106: ヒヤリハット報告の分離後は「良いこと共有」のリンクとして表示（OFF時は無変化）
              quickLinks.map((link) =>
                link.key === "hiyari"
                  ? {
                      ...link,
                      icon: "✨",
                      name: "良いこと共有",
                      sub: "今日の小さなGood",
                    }
                  : link
              )
            : quickLinks
          ).map((link) => {
            const cardClass = link.highlight
              ? "p-4 bg-teal-50 border border-teal-200 rounded-xl cursor-pointer hover:bg-teal-100 transition-colors text-center min-h-[100px] flex flex-col justify-center"
              : "p-4 bg-white border border-gray-100 rounded-xl cursor-pointer hover:bg-gray-50 transition-colors text-center min-h-[100px] flex flex-col justify-center";
            const inner = (
              <div className={cardClass}>
                <p className="text-2xl mb-1.5">{link.icon}</p>
                <p className="text-sm font-medium text-gray-800">{link.name}</p>
                <p className="text-xs text-gray-600 mt-1 leading-tight">
                  {link.sub}
                </p>
              </div>
            );
            return link.external ? (
              <a
                key={link.key}
                href={link.href}
                target="_blank"
                rel="noopener noreferrer"
              >
                {inner}
              </a>
            ) : (
              <Link key={link.key} href={link.href}>
                {inner}
              </Link>
            );
          })}
        </div>
      </section>
    ),
    // クリニック目標の要約（指示書77）: 進行中0件のときはコンポーネント側でnullを返す
    gantt_summary: <GanttSummarySection />,
    // クリニックの歩みグラフ（指示書80）: データ0件のときはコンポーネント側でnullを返す
    clinic_metrics: <ClinicMetricsSection />,
    // 資料庫の新着・更新（指示書97-H）: 0件ならコンポーネント側でnullを返す
    library_news: <LibraryNewsSection />,
    // みんなへの質問（指示書46-A/47、75）: 機能スイッチOFF・配信停止時はコンポーネント側でnullを返す
    weekly_question: (
      <WeeklyQuestionSection profileNames={reactions.profileNames} />
    ),
    kizuki: (
      <section id="hiyari" className="px-4 py-5 border-b border-gray-100">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-xs font-medium text-gray-800 uppercase tracking-wider">
            {featureFlags.hiyari ? "✨ 良いこと共有" : "気づきシェア"}
          </h2>
          <button
            type="button"
            onClick={() => setShowHiyariForm(true)}
            className="text-sm px-4 py-2 bg-teal-600 text-white rounded-full hover:bg-teal-700 min-h-[40px]"
          >
            + 投稿する
          </button>
        </div>

        <div className="space-y-2">
          {hiyariItems.map((item) => (
            <div
              key={item.id}
              className="p-3 bg-white border border-gray-100 rounded-xl"
            >
              <div className="flex items-center justify-between mb-2">
                <span
                  className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                    item.type === "hiyari"
                      ? "bg-amber-50 text-amber-800"
                      : "bg-green-50 text-green-800"
                  }`}
                >
                  {item.type === "hiyari" ? "ヒヤリハット" : "良いこと共有"}
                </span>
                <span className="text-xs text-gray-600">
                  {formatDate(item.createdAt)}
                </span>
              </div>
              <p className="text-sm text-gray-800 leading-relaxed">{item.text}</p>
              <p className="text-xs text-gray-600 mt-2">
                {item.role} · {item.isAnonymous ? "匿名" : item.role}
              </p>
            </div>
          ))}
          {hiyariItems.length === 0 && (
            <p className="text-xs text-gray-600 py-4 text-center">
              まだ投稿がありません。最初の気づきを共有しませんか？
            </p>
          )}
        </div>

        {showHiyariForm && (
          <div
            className="fixed inset-0 bg-black/40 z-50 flex items-end justify-center"
            onClick={() => setShowHiyariForm(false)}
          >
            <div
              className="bg-white rounded-t-2xl w-full max-w-lg p-6 pb-8 space-y-4"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between">
                <h3 className="text-base font-medium text-gray-900">
                  気づきを共有する
                </h3>
                <button
                  type="button"
                  onClick={() => setShowHiyariForm(false)}
                  className="text-gray-400 text-xl"
                >
                  ✕
                </button>
              </div>
              {featureFlags.hiyari ? (
                // 106: ヒヤリハットは専用ページへ分離（このフォームは良いこと共有専用）
                <p className="text-xs text-gray-600 bg-amber-50 border border-amber-100 rounded-lg px-3 py-2">
                  ⚡ ヒヤリハットの報告は
                  <Link
                    href="/hiyari-report"
                    className="text-amber-700 underline font-medium mx-1"
                    onClick={() => setShowHiyariForm(false)}
                  >
                    「ヒヤリハット報告」ページ
                  </Link>
                  へ
                </p>
              ) : (
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setHiyariType("hiyari")}
                    className={`flex-1 py-2 rounded-lg text-sm border transition-colors ${
                      hiyariType === "hiyari"
                        ? "bg-amber-50 border-amber-300 text-amber-800"
                        : "border-gray-200 text-gray-600"
                    }`}
                  >
                    ⚡ ヒヤリハット
                  </button>
                  <button
                    type="button"
                    onClick={() => setHiyariType("good")}
                    className={`flex-1 py-2 rounded-lg text-sm border transition-colors ${
                      hiyariType === "good"
                        ? "bg-green-50 border-green-300 text-green-800"
                        : "border-gray-200 text-gray-600"
                    }`}
                  >
                    ✨ 良いこと共有
                  </button>
                </div>
              )}
              <textarea
                value={hiyariText}
                onChange={(e) => setHiyariText(e.target.value)}
                rows={5}
                placeholder={
                  !featureFlags.hiyari && hiyariType === "hiyari"
                    ? "気づいたヒヤリハットを共有してください..."
                    : "良かったこと・嬉しかったことを共有してください..."
                }
                className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm resize-none"
              />
              <div className="flex items-center justify-between">
                <label className="flex items-center gap-2 text-sm text-gray-600 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isAnonymous}
                    onChange={(e) => setIsAnonymous(e.target.checked)}
                    className="rounded"
                  />
                  匿名で投稿する
                </label>
                <select
                  value={hiyariRole}
                  onChange={(e) => setHiyariRole(e.target.value)}
                  className="text-xs border border-gray-200 rounded-lg px-2 py-1.5"
                >
                  <option>マルチタスク医療事務</option>
                  <option>看護師</option>
                  <option>院長・医師</option>
                  <option>その他</option>
                </select>
              </div>
              <button
                type="button"
                onClick={handleHiyariSubmit}
                disabled={!hiyariText.trim() || submitting}
                className="w-full py-3 bg-teal-600 text-white rounded-xl text-base font-medium hover:bg-teal-700 disabled:opacity-50"
              >
                {submitting ? "投稿中..." : "投稿する"}
              </button>
            </div>
          </div>
        )}
      </section>
    ),
    thanks: (
      <section className="px-4 py-5 border-b border-gray-100">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-xs font-medium text-gray-800 uppercase tracking-wider">
            みんなの紙飛行機
          </h2>
          <button
            type="button"
            onClick={() => setShowThankyouForm(true)}
            className="text-sm px-4 py-2 bg-pink-500 text-white rounded-full hover:bg-pink-600 min-h-[40px]"
          >
            + 送る
          </button>
        </div>

        {/* 最新カードの常時表示（46R-B: thanksShowcase OFF時は非表示・投稿は従来どおり） */}
        {features.thanksShowcase && (
          <div className="space-y-2">
            {thankyouItems.map((item) => (
              <div
                key={item.id}
                className="flex items-start gap-3 p-3 bg-white border border-gray-100 rounded-xl"
              >
                <div className="w-8 h-8 rounded-full bg-pink-50 flex items-center justify-center text-xs font-medium text-pink-700 flex-shrink-0">
                  {(thankyouToNames(item)[0] ?? "?").slice(0, 1)}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-gray-800 leading-relaxed">
                    {item.message}
                  </p>
                  <p className="text-xs text-gray-600 mt-1.5">
                    {item.fromName} → {formatThankyouTo(item)} ·{" "}
                    {formatDate(item.createdAt)}
                  </p>
                </div>
                <span className="text-pink-400 flex-shrink-0 text-base">♥</span>
              </div>
            ))}
            {thankyouItems.length === 0 && (
              <p className="text-xs text-gray-600 py-4 text-center">
                まだ投稿がありません。同僚に感謝を伝えましょう。
              </p>
            )}
          </div>
        )}

        <ThankyouFormModal
          open={showThankyouForm}
          onClose={() => setShowThankyouForm(false)}
          onSubmitted={(next) =>
            setThankyouItems(next.filter((t) => !t.deleted).slice(0, 3))
          }
        />
      </section>
    ),
    policy: (
      <section className="px-4 py-5">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-xs font-medium text-gray-800 uppercase tracking-wider">
            経営方針
          </h2>
        </div>

        {activePolicy && (
          <div className="p-4 bg-purple-50 border border-purple-200 rounded-xl">
            <p className="text-xs font-medium text-purple-600 mb-2">
              {activePolicy.year}年度
            </p>
            <p className="text-sm font-medium text-purple-900 leading-snug max-w-prose">
              {activePolicy.purpose}
            </p>
            <div className="grid grid-cols-2 xl:grid-cols-4 gap-2 mt-3">
              {[
                { label: "パーパス", value: activePolicy.purpose },
                { label: "ミッション", value: activePolicy.mission },
                { label: "ビジョン", value: activePolicy.vision },
                { label: "バリュー", value: activePolicy.value },
              ].map((item) => (
                <div
                  key={item.label}
                  className="text-xs text-purple-800 px-2 py-1.5 bg-white rounded-lg opacity-90"
                >
                  <span className="text-purple-500">{item.label}：</span>
                  {item.value}
                </div>
              ))}
            </div>
          </div>
        )}
      </section>
    ),
  };

  return (
    <div className="max-w-[1536px] mx-auto -m-3 md:-m-6 bg-white min-h-screen">
      {/* 146-A/B: 月初の初回アクセス時に1回だけ（行進→今月の意識目標） */}
      <MonthOpeningShow
        mascotEnabled={featureFlags.mascot_duty}
        sloganEnabled={featureFlags.slogan_show}
      />

      {/* キャラクター通知（投稿から一定期間内は毎回再生／クリックで中央モーダル） */}
      <CharacterNotification news={news} onOpenNews={setSelectedNews} />

      {/* ① ヘッダーバー（並び替え対象外・常に先頭固定） */}
      <header className="relative overflow-hidden flex flex-col items-stretch gap-2 px-4 py-2.5 border-b border-gray-100 bg-white sm:flex-row sm:items-start sm:justify-between sm:gap-3">
        {/* 146-D: 季節の装飾。文字に重ならないようヘッダー帯の背面だけに置く */}
        {featureFlags.seasonal_skin && (
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute inset-0 bg-gradient-to-r ${seasonal.bandClass}`}
          >
            {seasonal.marks.slice(0, 4).map((mark, i) => (
              <span
                key={`${mark}-${i}`}
                className="absolute text-base opacity-40 seasonal-sway"
                style={{
                  right: `${8 + i * 22}px`,
                  top: i % 2 === 0 ? "6px" : "26px",
                  animationDelay: `${i * 0.7}s`,
                }}
              >
                {mark}
              </span>
            ))}
          </div>
        )}
        {/* 第72便: 名称・理念・キャッチコピー・日付と時間・あいさつ（ここに一本化） */}
        {/* 第140便: 見出しの下の空いた所に お知らせ（PC・タブレット横）。スマホは下のいつもの場所 */}
        <div className="relative flex min-w-0 flex-1 flex-col gap-2">
          <HomeHeader />
          {sectionOrder.includes("news") && (
            <div className="hidden lg:block">
              <HeaderNotices news={news} onOpen={setSelectedNews} />
            </div>
          )}
        </div>
        {/* 第78便: PCでは天気を見出しの右に（縦の余白を減らす） */}
        {/* 第125便: 右上に「だれの画面か」（名前・役職・キャラクター）。PCでは、その下に天気 */}
        {/* 第139便: 名前・役職は天気とは別のまとまりに（見出しと天気のあいだ）。天気は右端 */}
        {/* スマホでは見出しの上の行・右寄せ（理念の文字を狭くしない） */}
        <div className="relative z-10 order-first flex shrink-0 justify-end self-start sm:order-none lg:pt-1">
          <HomeIdentity />
        </div>
        <div className="relative hidden w-[24rem] max-w-[38%] shrink-0 lg:block">
          <WeatherStrip />
        </div>
      </header>

      {/* 第77便: お知らせはホームのいちばん上に一本化。緊急・準緊急はひと目で分かるように全部出し、通常は件数と一行の要約（押すと一覧） */}
      {sectionOrder.includes("news") && (
        <div data-home-notices className="lg:hidden">
          {news.filter((n) => urgencyOf(n) !== "normal").length > 0 && (
            <div className="space-y-2 px-4 pt-3">
              {news
                .filter((n) => urgencyOf(n) !== "normal")
                .map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSelectedNews(item)}
                    className={`block w-full rounded-xl border-2 p-3 text-left ${urgencyCardClass(item)}`}
                  >
                    <span className={`mr-2 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-bold ${URGENCY_META[urgencyOf(item)].badge}`}>
                      {URGENCY_META[urgencyOf(item)].emoji} {URGENCY_META[urgencyOf(item)].label}
                    </span>
                    <span className="text-base font-semibold text-gray-900">{item.title}</span>
                    {item.content && <span className="mt-1 block line-clamp-2 text-sm text-gray-700">{item.content}</span>}
                    <span className="mt-1 block text-xs text-gray-600">
                      {formatDate(item.createdAt)} · 👤 {item.author}
                    </span>
                  </button>
                ))}
            </div>
          )}
          <CollapsedSection
            title="📢 お知らせ"
            count={news.filter((n) => urgencyOf(n) === "normal").length}
            summary={news.find((n) => urgencyOf(n) === "normal")?.title}
          >
            {sectionNodes.news}
          </CollapsedSection>
        </div>
      )}

      {/* 第34便: みんなのホームの上 — 大きな日付・当院のチワワ（みんなで育てる）・今日の予定・今週の締切 */}
      {/* 第71便: 草津市の天気・警報（警報のときは目立つ帯） */}
      {/* 第74便: 上から 緊急・連絡 → 日付と時間・あいさつ・理念（見出し） → 天気・警報 → 今日の予定／今日やること／締切／チワワ → 探す → 9つのカテゴリー */}
      {/* 第40便: 未読の連絡（あるときだけ） */}
      <MessagesHomeEntry />
      <div className="px-4 pt-3 lg:hidden">
        <WeatherStrip />
      </div>
      {/* 第123便: 部屋の右に「今日やること・予定・締切 → 🔎 探す → 9つのカテゴリー」（押すと、そのカテゴリーの既存の機能が開く） */}
      <MascotStage
        side={<><SecretaryNote /><TodaySummary>{todayNode}</TodaySummary></>}
        below={
          <>
            <HomeLauncher only="search" />
            <HomeCategoryTiles
              embedded
              extras={Object.fromEntries(
                Object.entries(SECTION_CATEGORY).map(([cat, keys]) => [
                  cat,
                  sectionOrder.filter((k) => keys.includes(k)).map((k) => <Fragment key={k}>{sectionNodes[k]}</Fragment>),
                ])
              )}
            />
          </>
        }
        todayWord={todayWord.text ? { text: todayWord.text, author: todayWord.author || undefined } : undefined}
      />
      {/* ⭐ お気に入り（左のメニューが出ない幅だけ） */}
      <HomeLauncher only="favorites" />

      {/* 第75便: ホームに残すのは、お知らせ・記念日・書類の滞留アラートだけ（院長が決めた並びと表示設定のまま）。
          ほかの欄（経営方針・歩み・ありがとう・気づき・資料庫の新着など）は、9つのカテゴリーを開いた中に移した（機能・データ・権限はそのまま） */}
      {sectionOrder
        .filter((key) => HOME_MAIN_SECTIONS.has(key) && key !== "news")
        .map((key) => (
          <Fragment key={key}>{sectionNodes[key]}</Fragment>
        ))}

      {/* ニュース詳細モーダル（画面中央配置） */}
      {selectedNews && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/50"
          onClick={() => setSelectedNews(null)}
        >
          <div
            className={`relative w-full max-w-lg max-h-[85vh] overflow-y-auto rounded-2xl shadow-xl p-6 ${
              urgencyCardClass(selectedNews) || "bg-white"
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between mb-4">
              <div className="flex items-center gap-2 flex-wrap">
                <span
                  className={`inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full font-medium ${
                    URGENCY_META[urgencyOf(selectedNews)].badge
                  }`}
                >
                  {URGENCY_META[urgencyOf(selectedNews)].emoji}{" "}
                  {URGENCY_META[urgencyOf(selectedNews)].label}
                </span>
                <span
                  className={`text-xs px-2 py-0.5 rounded-full font-medium ${badgeStyle(
                    selectedNews.category
                  )}`}
                >
                  {categoryLabel(selectedNews.category)}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSelectedNews(null)}
                className="text-gray-400 text-xl"
              >
                ✕
              </button>
            </div>
            <h3 className="text-base font-medium text-gray-900 mb-2">
              {selectedNews.title}
            </h3>
            <p className="text-xs text-gray-600 mb-4">
              {formatDate(selectedNews.createdAt)} · 👤 {selectedNews.author}
            </p>
            <p className="text-sm text-gray-700 leading-relaxed whitespace-pre-wrap">
              {selectedNews.content}
            </p>
            <ReactionBar newsId={selectedNews.id} controller={reactions} />
          </div>
        </div>
      )}

      {/* お知らせ投稿モーダル（トップから誰でも投稿・画面中央配置） */}
      {showNewsForm && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/50"
          onClick={() => setShowNewsForm(false)}
        >
          <div
            className="relative w-full max-w-lg max-h-[85vh] overflow-y-auto rounded-2xl shadow-xl bg-white p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between mb-4">
              <h3 className="text-base font-medium text-gray-900">
                📢 お知らせを共有
              </h3>
              <button
                type="button"
                onClick={() => setShowNewsForm(false)}
                className="text-gray-400 text-xl"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  発信者名 <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={nfAuthor}
                  onChange={(e) => setNfAuthor(e.target.value)}
                  placeholder="例：山田 花子"
                  className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  タイトル <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={nfTitle}
                  onChange={(e) => setNfTitle(e.target.value)}
                  placeholder="例：新しい物品の置き場所について"
                  className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    カテゴリ
                  </label>
                  <select
                    value={nfCategory}
                    onChange={(e) =>
                      setNfCategory(e.target.value as NewsCategory)
                    }
                    className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg bg-white"
                  >
                    {NEWS_CATEGORY_CHOICES.map((c) => (
                      <option key={c.value} value={c.value}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    緊急度
                  </label>
                  <select
                    value={nfUrgency}
                    onChange={(e) => setNfUrgency(e.target.value as Urgency)}
                    className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg bg-white"
                  >
                    {URGENCY_OPTIONS.map((u) => (
                      <option key={u.value} value={u.value}>
                        {u.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  本文（任意）
                </label>
                <textarea
                  rows={4}
                  value={nfContent}
                  onChange={(e) => setNfContent(e.target.value)}
                  placeholder="詳しい内容があれば記入してください"
                  className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    通知期限
                  </label>
                  {/* 244: 日付はそのまま・時刻は「時」「分（5分刻み）」 */}
                  <DateTimeSelect
                    value={nfNoticeUntil}
                    onChange={setNfNoticeUntil}
                    testId="home-notice-until"
                    ariaLabel="通知期限の"
                    dateClassName="px-3 py-2 text-sm border border-gray-200 rounded-lg bg-white"
                    timeClassName="px-2 py-2 text-sm border border-gray-200 rounded-lg bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    通知キャラクター
                  </label>
                  <select
                    value={nfCharacter}
                    onChange={(e) =>
                      setNfCharacter(e.target.value as CharacterSvgType | "")
                    }
                    className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg bg-white"
                  >
                    <option value="">おまかせ</option>
                    {characterChoices.map((c) => (
                      <option key={c.type} value={c.type}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowNewsForm(false)}
                  className="px-4 py-2 text-sm text-gray-600 border border-gray-200 rounded-lg hover:bg-gray-50"
                >
                  キャンセル
                </button>
                <button
                  type="button"
                  onClick={handleNewsSubmit}
                  disabled={submitting || !nfAuthor.trim() || !nfTitle.trim()}
                  className="px-4 py-2 text-sm bg-teal-600 text-white rounded-lg hover:bg-teal-700 disabled:opacity-50"
                >
                  {submitting ? "共有中..." : "共有する"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
