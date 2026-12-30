"use client";

import { EMPTY_AWAY, allAssigneesAway, isAwayName, loadAway, type AwaySet } from "@/lib/away";
import {
  Fragment,
  Suspense,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import NavPageHeader from "@/components/NavPageHeader";
import { FileImport } from "@/components/tasks/FileImport";
import { loadPortalItems } from "@/lib/portal-store";
import {
  TASKS_PAGE_LAYOUT_KEY,
  DEFAULT_TASKS_LAYOUT,
  visibleTasksSectionKeys,
  type TasksSectionConfig,
  type TasksSectionKey,
} from "@/lib/section-layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DateTimeSelect } from "@/components/TimeSelect";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  loadTasks,
  saveTasks,
  loadStaffMembers,
  saveStaffMembers,
  newTaskId,
  dueColor,
  DUE_BADGE_CLASS,
  formatDue,
  isoToLocalInput,
  localInputToIso,
  compareByDue,
  bucketOf,
  taskCounts,
  DUE_BUCKET_ORDER,
  DUE_BUCKET_LABEL,
  DUE_BUCKET_TEXT,
  DUE_BUCKET_BORDER,
  STATUS_LABELS,
  STATUS_ORDER,
  SAMPLE_MEMBERS,
  buildSampleTasks,
  mergeSampleTasks,
  clearSampleTasks,
  hasSampleTasks,
  mergeMembers,
  isSampleTask,
  assigneesOf,
  isTeamTask,
  formatAssignees,
  loadTaskCategories,
  visibleTaskCategories,
  taskCategoryLabel,
  loadTaskArchive,
  saveTaskArchive,
  splitArchivableTasks,
  ARCHIVE_AFTER_DAYS,
  appendTaskLog,
  buildTaskUpdateDetail,
  cleanTaskRoles,
  roleOf,
  TASK_ROLE_STYLE,
  TASK_ORIGINS,
  normalizeTaskOrigin,
  taskOriginMeta,
  safeTaskLink,
  loadTaskRelatedLinks,
  type TaskOrigin,
  type TaskRelatedLink,
  type TaskMemberRole,
  type ArchivedTask,
  type TaskCategoryDef,
  type StaffTask,
  type TaskStatus,
} from "@/lib/staff-tasks";
import { loadDisabledMemberNames } from "@/lib/staff-profiles";
import { resolveTaskActor } from "@/lib/task-actor";
import { AssigneeNames } from "@/components/tasks/AssigneeNames";
import { GanttMyTasks } from "@/components/gantt/GanttTasks";

type ViewKey = "due" | "assignee" | "status" | "team";

const STATUS_SELECT_CLASS: Record<TaskStatus, string> = {
  todo: "bg-slate-100 text-slate-700 border-slate-200",
  doing: "bg-blue-100 text-blue-700 border-blue-200",
  done: "bg-emerald-100 text-emerald-700 border-emerald-200",
};

export default function TasksPage() {
  // useSearchParams（?mine=1）のため Suspense で包む
  return (
    <Suspense fallback={null}>
      <TasksPageInner />
    </Suspense>
  );
}

function TasksPageInner() {
  const [tasks, setTasks] = useState<StaffTask[]>([]);
  const [members, setMembers] = useState<string[]>([]);
  // 2026-08-07: 無効化されたアカウントの名前（担当者候補から外す。過去タスクの表示名は残す）
  const [disabledNames, setDisabledNames] = useState<string[]>([]);
  // 第161便: 産休・育休・休職中の人（新しい担当の候補と件数の集計から外す。今のタスクの表示はそのまま）
  const [away, setAway] = useState<AwaySet>(EMPTY_AWAY);
  useEffect(() => {
    loadAway().then(setAway);
  }, []);
  const [loaded, setLoaded] = useState(false);
  const [now, setNow] = useState<Date | null>(null);

  const [view, setView] = useState<ViewKey>("due");
  const [filterAssignee, setFilterAssignee] = useState<string>("");
  const [filterCategory, setFilterCategory] = useState<string>("");
  const [hideDone, setHideDone] = useState(false);
  // 第20便: 自分の担当だけ／決まった場所／あわせて使う場所
  const searchParams = useSearchParams();
  const [actorName, setActorName] = useState("");
  const [mineOnly, setMineOnly] = useState(false);
  const [relatedLinks, setRelatedLinks] = useState<TaskRelatedLink[]>([]);
  const [origin, setOrigin] = useState<TaskOrigin>("portal");
  const [originLink, setOriginLink] = useState("");
  // カテゴリ定義（管理画面 /admin/task-categories で編集）
  const [categories, setCategories] = useState<TaskCategoryDef[]>([]);
  // 件数サマリーから切り替える期限フィルタ
  const [dueFilter, setDueFilter] = useState<"none" | "overdue" | "today">(
    "none"
  );

  // 表示列数（端末ごとのUI設定。localStorageに保持）。既定は3列
  const [columns, setColumns] = useState<1 | 2 | 3>(3);
  const [winW, setWinW] = useState(1280);

  // 追加フォーム（担当者はチップ式複数選択・指示書53。役割=リーダー/サブは57）
  const [title, setTitle] = useState("");
  const [assignees, setAssignees] = useState<string[]>([]);
  const [assigneeRoles, setAssigneeRoles] = useState<
    Record<string, "leader" | "sub">
  >({});
  const [assigneeInput, setAssigneeInput] = useState("");
  const [category, setCategory] = useState("");
  const [dueLocal, setDueLocal] = useState("");
  // 期限の「決定」= ピッカーを閉じて確定表示を出す補助（押さなくても入力値は保存される。指示書54）
  const [dueConfirmed, setDueConfirmed] = useState(false);
  const dueInputRef = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState<TaskStatus>("todo");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);

  // 編集ダイアログ
  const [editing, setEditing] = useState<StaffTask | null>(null);

  // 操作ログの操作者名（指示書56。ログイン中=プロフィール名/未ログイン=保存名/匿名）
  const actorRef = useRef("匿名");
  useEffect(() => {
    resolveTaskActor()
      .then((n) => {
        actorRef.current = n;
        if (n && n !== "匿名") setActorName(n);
      })
      .catch(() => {});
  }, []);

  // セクション並び順（content_store: tasks_page_layout。未設定/不正なら既定順）
  const [sectionOrder, setSectionOrder] = useState<TasksSectionKey[]>(() =>
    visibleTasksSectionKeys(null)
  );

  useEffect(() => {
    const current = new Date();
    setNow(current);
    Promise.all([
      loadTasks(),
      loadStaffMembers(),
      loadTaskCategories(),
      loadPortalItems<TasksSectionConfig>(
        TASKS_PAGE_LAYOUT_KEY,
        DEFAULT_TASKS_LAYOUT
      ),
    ])
      .then(async ([t, m, cats, layout]) => {
        setMembers(m);
        loadDisabledMemberNames()
          .then(setDisabledNames)
          .catch(() => {
            /* 取得できないときは除外しない（fail-open） */
          });
        setCategories(cats);
        setSectionOrder(visibleTasksSectionKeys(layout));

        // 完了から一定期間（7日）経過したタスクをアーカイブへ冪等移動（指示書53）。
        // サンプル（sample-）は移動しない。移動保存に失敗したら元のまま表示する。
        const { keep, toArchive } = splitArchivableTasks(t, current);
        if (toArchive.length > 0) {
          try {
            const archive = await loadTaskArchive();
            const archivedAt = current.toISOString();
            const existing = new Set(archive.map((a) => a.id));
            const additions: ArchivedTask[] = toArchive
              .filter((x) => !existing.has(x.id))
              .map((x) => ({ ...x, archivedAt }));
            const okArchive = await saveTaskArchive([...additions, ...archive]);
            if (okArchive) {
              const okTasks = await saveTasks(keep);
              setTasks(okTasks ? keep : t);
              // 操作ログ（失敗しても移動自体は成立させる。指示書56）
              if (okTasks && additions.length > 0) {
                appendTaskLog(
                  additions.map((x) => ({
                    action: "archive" as const,
                    taskId: x.id,
                    taskTitle: x.title,
                    actor: "自動（完了7日超）",
                  }))
                ).catch(() => {});
              }
              return;
            }
          } catch {
            /* 失敗時は移動せず全件表示 */
          }
        }
        setTasks(t);
      })
      .catch(() => {})
      .finally(() => setLoaded(true));
  }, []);

  // 第20便: あわせて使う場所のリンク・「自分の担当だけ」の前回の選択（?mine=1 で開いたら自分の担当だけ）
  useEffect(() => {
    loadTaskRelatedLinks().then(setRelatedLinks).catch(() => {});
    const t = setTimeout(() => {
      let on = searchParams.get("mine") === "1";
      if (!on) {
        try {
          on = localStorage.getItem("tasks_mine_only") === "1";
        } catch {
          /* ignore */
        }
      }
      setMineOnly(on);
    }, 0);
    return () => clearTimeout(t);
  }, [searchParams]);

  const changeMineOnly = (on: boolean) => {
    setMineOnly(on);
    try {
      localStorage.setItem("tasks_mine_only", on ? "1" : "0");
    } catch {
      /* ignore */
    }
  };

  // 列数設定の読み込み＋画面幅の追従（SSRハイドレーション安全：mount後のみ）
  useEffect(() => {
    try {
      const saved = localStorage.getItem("tasks_view_columns");
      if (saved === "1" || saved === "2" || saved === "3") {
        setColumns(Number(saved) as 1 | 2 | 3);
      }
    } catch {
      /* ignore */
    }
    const onResize = () => setWinW(window.innerWidth);
    onResize();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  const changeColumns = (c: 1 | 2 | 3) => {
    setColumns(c);
    try {
      localStorage.setItem("tasks_view_columns", String(c));
    } catch {
      /* ignore */
    }
  };

  // 選択列数は「広い画面での最大列数」。狭い画面では自動で減らす。
  const effectiveCols =
    winW < 768 ? 1 : winW < 1024 ? Math.min(columns, 2) : Math.min(columns, 3);

  // タスク配列を保存して state も更新
  const persist = async (next: StaffTask[]) => {
    setTasks(next);
    await saveTasks(next);
  };

  // 担当者候補（既存タスクの全担当 ∪ staff_members）
  const assigneeOptions = useMemo(() => {
    const set = new Set<string>();
    members.forEach((m) => m && set.add(m));
    tasks.forEach((t) => assigneesOf(t).forEach((a) => set.add(a)));
    // 無効化されたアカウントの人は新規の割り当て候補から外す。
    // すでに割り当て済みのタスクの表示名はそのまま（過去記録を壊さない）。
    const off = new Set(disabledNames);
    return Array.from(set)
      .filter((a) => !off.has(a) && !isAwayName(away, a))
      .sort((a, b) => a.localeCompare(b, "ja"));
  }, [members, tasks, disabledNames, away]);
  // 絞り込みには、お休み中の人の今のタスクも選べるように残す
  const filterAssigneeOptions = useMemo(() => {
    const set = new Set(assigneeOptions);
    tasks.forEach((t) => assigneesOf(t).forEach((a) => isAwayName(away, a) && set.add(a)));
    return Array.from(set).sort((a, b) => a.localeCompare(b, "ja"));
  }, [assigneeOptions, tasks, away]);

  // カテゴリフィルタの選択肢（表示中の定義 ∪ タスクで使用中のカテゴリ）
  const categoryOptions = useMemo(() => {
    const visible = visibleTaskCategories(categories);
    const known = new Set(visible.map((c) => c.id));
    const extra: { id: string; label: string }[] = [];
    tasks.forEach((t) => {
      const v = (t.category ?? "").trim();
      if (v && !known.has(v) && !extra.some((e) => e.id === v)) {
        extra.push({ id: v, label: taskCategoryLabel(categories, v) });
      }
    });
    return [
      ...visible.map((c) => ({ id: c.id, label: c.label })),
      ...extra,
    ];
  }, [categories, tasks]);

  // 担当者・カテゴリフィルタのみ適用した母集団（件数サマリーの集計用＝完了を隠すの影響を受けない）
  // 担当者は assigneesOf に含まれれば一致（チームタスク対応・指示書53）
  const assigneeFilteredTasks = useMemo(() => {
    const mine = mineOnly && actorName ? actorName : "";
    return tasks.filter((t) => {
      if (mine && !assigneesOf(t).includes(mine)) return false;
      if (filterAssignee && !assigneesOf(t).includes(filterAssignee))
        return false;
      if (filterCategory && (t.category ?? "") !== filterCategory) return false;
      return true;
    });
  }, [tasks, filterAssignee, filterCategory, mineOnly, actorName]);

  // 件数サマリー（常に実数）
  const counts = useMemo(
    () => (now ? taskCounts(assigneeFilteredTasks.filter((t) => !allAssigneesAway(away, assigneesOf(t))), now) : null),
    [assigneeFilteredTasks, now, away]
  );

  // 表示対象（担当者＋完了を隠す＋期限サマリーフィルタ）
  const visibleTasks = useMemo(() => {
    return assigneeFilteredTasks.filter((t) => {
      if (hideDone && t.status === "done") return false;
      if (dueFilter !== "none") {
        if (!now) return true;
        if (bucketOf(t, now) !== dueFilter) return false;
      }
      return true;
    });
  }, [assigneeFilteredTasks, hideDone, dueFilter, now]);

  // ─── 追加フォームの担当者チップ操作（49のありがとうカードと同パターン） ───
  const toggleAssignee = (name: string) => {
    const n = name.trim();
    if (!n) return;
    setAssignees((prev) => {
      if (prev.includes(n)) {
        // 担当から外したら役割もクリア（指示書57）
        setAssigneeRoles((r) => {
          if (!(n in r)) return r;
          const next = { ...r };
          delete next[n];
          return next;
        });
        return prev.filter((x) => x !== n);
      }
      return [...prev, n];
    });
  };

  // 役割の循環切替: メンバー → 👑リーダー → ⭐サブ → メンバー。
  // リーダーは最大1名（2人目を👑にしたら前のリーダーはメンバーに戻す）。指示書57
  const cycleRole = (
    roles: Record<string, "leader" | "sub">,
    name: string
  ): Record<string, "leader" | "sub"> => {
    // Recordのインデックスはundefinedを含まない型になるため明示キャスト
    const cur: TaskMemberRole =
      (roles[name] as "leader" | "sub" | undefined) ?? "member";
    const next = { ...roles };
    if (cur === "member") {
      for (const k of Object.keys(next)) {
        if (next[k] === "leader") delete next[k];
      }
      next[name] = "leader";
    } else if (cur === "leader") {
      next[name] = "sub";
    } else {
      delete next[name];
    }
    return next;
  };

  const addAssigneeFromInput = () => {
    const n = assigneeInput.trim();
    if (!n) return;
    setAssignees((prev) => (prev.includes(n) ? prev : [...prev, n]));
    setAssigneeInput("");
  };

  // ─── 操作 ───
  const handleAdd = async () => {
    if (!title.trim()) return;
    setSaving(true);
    const nowIso = new Date().toISOString();
    // 新規保存は assignees 配列。assignee には先頭を入れて旧読み取りとの互換を保つ
    const list = assignees.map((a) => a.trim()).filter(Boolean);
    const task: StaffTask = {
      id: newTaskId(),
      title: title.trim(),
      assignee: list[0] ?? "",
      assignees: list,
      taskRoles: cleanTaskRoles(list, assigneeRoles),
      category: category || undefined,
      due: localInputToIso(dueLocal),
      status,
      note: note.trim() || undefined,
      origin: normalizeTaskOrigin(origin),
      link: origin === "portal" ? undefined : safeTaskLink(originLink),
      createdBy: actorRef.current,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    await persist([task, ...tasks]);
    appendTaskLog({
      action: "create",
      taskId: task.id,
      taskTitle: task.title,
      actor: actorRef.current,
    }).catch(() => {});
    // 担当者を名簿へマージ
    const nextMembers = mergeMembers(members, list);
    if (nextMembers.length !== members.length) {
      setMembers(nextMembers);
      await saveStaffMembers(nextMembers);
    }
    // フォームをリセット
    setTitle("");
    setAssignees([]);
    setAssigneeRoles({});
    setAssigneeInput("");
    setCategory("");
    setDueLocal("");
    setDueConfirmed(false);
    setStatus("todo");
    setNote("");
    setOrigin("portal");
    setOriginLink("");
    setSaving(false);
  };

  // 状態変更ログ（サンプルはノイズ回避のため記録しない）
  const logStatusChange = (target: StaffTask, next: TaskStatus) => {
    if (isSampleTask(target) || target.status === next) return;
    appendTaskLog({
      action: "status",
      taskId: target.id,
      taskTitle: target.title,
      actor: actorRef.current,
      detail: `${STATUS_LABELS[target.status]}→${STATUS_LABELS[next]}`,
    }).catch(() => {});
  };

  const handleStatusChange = (id: string, next: TaskStatus) => {
    const target = tasks.find((t) => t.id === id);
    const updated = tasks.map((t) =>
      t.id === id
        ? { ...t, status: next, updatedAt: new Date().toISOString() }
        : t
    );
    persist(updated);
    if (target) logStatusChange(target, next);
  };

  // ワンタップ完了/解除（未完了→done、done→todo）
  const handleToggleDone = (id: string) => {
    const target = tasks.find((t) => t.id === id);
    const next: TaskStatus = target?.status === "done" ? "todo" : "done";
    const updated = tasks.map((t) =>
      t.id === id
        ? { ...t, status: next, updatedAt: new Date().toISOString() }
        : t
    );
    persist(updated);
    if (target) logStatusChange(target, next);
  };

  const handleDelete = (id: string) => {
    const target = tasks.find((t) => t.id === id);
    if (
      !confirm(
        `このタスクを削除しますか？\n「${target?.title ?? "このタスク"}」\n削除は記録されます。`
      )
    ) {
      return;
    }
    persist(tasks.filter((t) => t.id !== id));
    if (target && !isSampleTask(target)) {
      appendTaskLog({
        action: "delete",
        taskId: target.id,
        taskTitle: target.title,
        actor: actorRef.current,
      }).catch(() => {});
    }
  };

  const handleEditSave = (updated: StaffTask) => {
    const before = tasks.find((t) => t.id === updated.id);
    const next = tasks.map((t) =>
      t.id === updated.id
        ? { ...updated, updatedAt: new Date().toISOString() }
        : t
    );
    persist(next);
    setEditing(null);
    // 変更点があった場合のみ記録（サンプルは記録しない）
    if (before && !isSampleTask(before)) {
      const detail = buildTaskUpdateDetail(before, updated, categories);
      if (detail) {
        appendTaskLog({
          action: "update",
          taskId: updated.id,
          taskTitle: updated.title,
          actor: actorRef.current,
          detail,
        }).catch(() => {});
      }
    }
  };

  // ─── 確認用サンプル ───
  // タスクが0件、または現存タスクが sample- のみのとき投入ボタンを出す
  const canSeed = tasks.length === 0 || tasks.every(isSampleTask);
  const showClear = hasSampleTasks(tasks);

  const handleSeed = async () => {
    const samples = buildSampleTasks(new Date());
    await persist(mergeSampleTasks(tasks, samples));
    const nextMembers = mergeMembers(members, SAMPLE_MEMBERS);
    if (nextMembers.length !== members.length) {
      setMembers(nextMembers);
      await saveStaffMembers(nextMembers);
    }
  };

  const handleClearSamples = async () => {
    await persist(clearSampleTasks(tasks));
  };

  // ファイルAI解析からの取り込み（新規IDで追加・担当者はstaff_membersにマージ）
  const handleImport = async (imported: StaffTask[]) => {
    // 登録者を記録（指示書56）
    const newTasks = imported.map((t) => ({
      ...t,
      createdBy: actorRef.current,
    }));
    await persist([...newTasks, ...tasks]);
    appendTaskLog(
      newTasks.map((t) => ({
        action: "create" as const,
        taskId: t.id,
        taskTitle: t.title,
        actor: actorRef.current,
        detail: "AI取り込み",
      }))
    ).catch(() => {});
    const names = newTasks.flatMap((t) => assigneesOf(t));
    const nextMembers = mergeMembers(members, names);
    if (nextMembers.length !== members.length) {
      setMembers(nextMembers);
      await saveStaffMembers(nextMembers);
    }
  };

  // ─── レンダリング補助 ───
  const tabBtn = (key: ViewKey, label: string) => (
    <button
      type="button"
      onClick={() => setView(key)}
      className={`px-3 py-1.5 text-sm rounded-md transition-colors ${
        view === key
          ? "bg-teal text-teal-foreground font-medium"
          : "text-foreground/70 hover:bg-accent"
      }`}
    >
      {label}
    </button>
  );

  if (!loaded || !now) {
    return (
      <div className="p-4 md:p-8 max-w-[1536px] mx-auto space-y-6">
        <NavPageHeader navKey="/tasks"
          title="📋 みんなのタスク"
          description="クリニック全体のタスクを「誰が・何を・いつまで」で見える化"
        />
        <p className="text-sm text-muted-foreground">読み込み中...</p>
      </div>
    );
  }

  // ─── セクション本体（並び替え可能な単位。中身・機能は従来どおり） ───
  const sectionNodes: Record<TasksSectionKey, ReactNode> = {
    // 追加フォーム
    add_form: (
      <div className="rounded-lg border border-border bg-card p-4 space-y-3">
        <h2 className="text-sm font-semibold">タスクを追加</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="sm:col-span-2 space-y-1">
            <Label htmlFor="t-title">内容 *</Label>
            <Input
              id="t-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="例：在庫の発注、ポスター差し替え など"
            />
          </div>
          <div className="sm:col-span-2 space-y-1">
            <Label htmlFor="t-assignee-input">
              担当者（複数選択可・0名=未割当もOK）
            </Label>
            {/* 選択済みチップ（チーム=2名以上のとき名前クリックで役割を循環。指示書57） */}
            {assignees.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pb-1">
                {assignees.map((a) => {
                  const isTeam = assignees.length >= 2;
                  const role = isTeam ? (assigneeRoles[a] ?? "member") : "member";
                  const s = TASK_ROLE_STYLE[role];
                  return (
                    <span
                      key={a}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs border ${s.chip}`}
                    >
                      {isTeam ? (
                        <button
                          type="button"
                          onClick={() =>
                            setAssigneeRoles((r) => cycleRole(r, a))
                          }
                          title="クリックで役割を切替（メンバー→👑リーダー→⭐サブ）"
                        >
                          {s.icon}
                          {a}
                        </button>
                      ) : (
                        <>{a}</>
                      )}
                      <button
                        type="button"
                        onClick={() => toggleAssignee(a)}
                        className="opacity-60 hover:opacity-100 leading-none"
                        aria-label={`${a} を担当から外す`}
                      >
                        ×
                      </button>
                    </span>
                  );
                })}
              </div>
            )}
            {assignees.length >= 2 && (
              <p className="text-[11px] text-muted-foreground">
                名前をクリックすると リーダー👑 / サブ⭐ を設定できます（×で担当から外す）
              </p>
            )}
            {/* 候補（タップで追加/解除） */}
            {assigneeOptions.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pb-1 max-h-24 overflow-y-auto">
                {assigneeOptions.map((a) => (
                  <button
                    key={a}
                    type="button"
                    onClick={() => toggleAssignee(a)}
                    className={`px-2.5 py-1 rounded-full text-xs border transition-colors ${
                      assignees.includes(a)
                        ? "bg-teal border-teal text-teal-foreground"
                        : "bg-card border-border text-foreground/70 hover:bg-accent"
                    }`}
                  >
                    {a}
                  </button>
                ))}
              </div>
            )}
            {/* 候補に無い名前の自由入力（Enter/追加でチップ化） */}
            <div className="flex gap-2">
              <Input
                id="t-assignee-input"
                value={assigneeInput}
                onChange={(e) => setAssigneeInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    addAssigneeFromInput();
                  }
                }}
                placeholder="候補に無い名前はここに入力してEnter"
              />
              <Button
                type="button"
                variant="outline"
                onClick={addAssigneeFromInput}
                disabled={!assigneeInput.trim()}
              >
                追加
              </Button>
            </div>
          </div>
          <div className="space-y-1">
            <Label htmlFor="t-category">カテゴリ</Label>
            <select
              id="t-category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full h-9 rounded-md border border-input bg-transparent px-3 text-sm"
            >
              <option value="">未分類</option>
              {visibleTaskCategories(categories).map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <Label htmlFor="t-due">期限</Label>
            <div className="flex items-center gap-2">
              {/* 244: 日付はそのまま・時刻は「時」「分（5分刻み）」。「決定」との組み合わせは今までどおり */}
              <DateTimeSelect
                dateRef={dueInputRef}
                id="t-due"
                value={dueLocal}
                onChange={(v) => {
                  setDueLocal(v);
                  setDueConfirmed(false);
                }}
                testId="task-due-new"
                ariaLabel="期限の"
                dateClassName="h-9 rounded-md border border-input bg-transparent px-2.5 text-sm"
                timeClassName="h-9 rounded-md border border-input bg-transparent px-2 text-sm"
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={!dueLocal}
                onClick={() => {
                  dueInputRef.current?.blur();
                  setDueConfirmed(true);
                }}
                title="ピッカーを閉じて期限を確認する"
              >
                決定
              </Button>
              {dueLocal && (
                <button
                  type="button"
                  onClick={() => {
                    setDueLocal("");
                    setDueConfirmed(false);
                  }}
                  className="text-xs text-foreground/50 hover:text-red-600 underline underline-offset-2 shrink-0"
                >
                  クリア
                </button>
              )}
            </div>
            {dueConfirmed && dueLocal ? (
              <p className="text-xs text-emerald-700">
                ✓ {formatDue(localInputToIso(dueLocal))} に設定
              </p>
            ) : (
              <p className="text-[11px] text-muted-foreground">
                決定を押さなくても、入力した期限はそのまま保存されます
              </p>
            )}
          </div>
          <div className="space-y-1">
            <Label htmlFor="t-status">状態</Label>
            <select
              id="t-status"
              value={status}
              onChange={(e) => setStatus(e.target.value as TaskStatus)}
              className="w-full h-9 rounded-md border border-input bg-transparent px-3 text-sm"
            >
              {STATUS_ORDER.map((s) => (
                <option key={s} value={s}>
                  {STATUS_LABELS[s]}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <Label htmlFor="t-note">メモ</Label>
            <Input
              id="t-note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="補足（任意）"
            />
          </div>
          <OriginFields
            idPrefix="t"
            origin={origin}
            link={originLink}
            onOrigin={setOrigin}
            onLink={setOriginLink}
          />
        </div>
        <div className="flex justify-end">
          <Button onClick={handleAdd} disabled={saving || !title.trim()}>
            {saving ? "追加中..." : "追加"}
          </Button>
        </div>
      </div>
    ),

    // ファイルからAIでタスク化
    ai_import: (
      <FileImport
        knownMembers={assigneeOptions}
        categories={visibleTaskCategories(categories)}
        onImport={handleImport}
      />
    ),

    // 件数サマリー
    summary: counts && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <button
            type="button"
            onClick={() =>
              setDueFilter((p) => (p === "overdue" ? "none" : "overdue"))
            }
            className={`rounded-lg border px-3 py-2 text-left transition-colors ${
              dueFilter === "overdue"
                ? "border-red-400 bg-red-50 ring-1 ring-red-300"
                : "border-border bg-card hover:bg-accent"
            }`}
          >
            <p className="text-xs text-muted-foreground">超過</p>
            <p className="text-2xl font-bold text-red-600">{counts.overdue}</p>
          </button>
          <button
            type="button"
            onClick={() =>
              setDueFilter((p) => (p === "today" ? "none" : "today"))
            }
            className={`rounded-lg border px-3 py-2 text-left transition-colors ${
              dueFilter === "today"
                ? "border-yellow-400 bg-yellow-50 ring-1 ring-yellow-300"
                : "border-border bg-card hover:bg-accent"
            }`}
          >
            <p className="text-xs text-muted-foreground">今日</p>
            <p className="text-2xl font-bold text-yellow-600">{counts.today}</p>
          </button>
          <div className="rounded-lg border border-border bg-card px-3 py-2">
            <p className="text-xs text-muted-foreground">未完了</p>
            <p className="text-2xl font-bold text-foreground">{counts.open}</p>
          </div>
          <div className="rounded-lg border border-border bg-card px-3 py-2">
            <p className="text-xs text-muted-foreground">完了</p>
            <p className="text-2xl font-bold text-muted-foreground">
              {counts.done}
            </p>
          </div>
        </div>
    ),

    // ビュー切替ツールバー＋タスク一覧（一体で1セクション扱い）
    task_list: (
      <>
      {/* ビュー切替 + フィルタ */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1 rounded-lg border border-border bg-card p-1">
          {tabBtn("due", "期限順")}
          {tabBtn("assignee", "担当者別")}
          {tabBtn("status", "状態別")}
          {tabBtn("team", "👥 チームタスク")}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {actorName && (
            <button
              type="button"
              onClick={() => changeMineOnly(!mineOnly)}
              aria-pressed={mineOnly}
              className={`h-9 rounded-md border px-3 text-sm font-medium transition-colors ${
                mineOnly
                  ? "border-teal bg-teal text-teal-foreground"
                  : "border-border bg-card text-foreground/80 hover:bg-accent"
              }`}
              title={`担当者に「${actorName}」が入っているタスクだけを表示します`}
            >
              🙋 {mineOnly ? "自分の担当だけ表示中" : "自分の担当だけ"}
            </button>
          )}
          <select
            value={filterAssignee}
            onChange={(e) => setFilterAssignee(e.target.value)}
            className="h-9 rounded-md border border-input bg-transparent px-3 text-sm"
          >
            <option value="">担当者：すべて</option>
            {filterAssigneeOptions.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
          <select
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
            className="h-9 rounded-md border border-input bg-transparent px-3 text-sm"
          >
            <option value="">カテゴリ：すべて</option>
            {categoryOptions.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
          <label className="flex items-center gap-1.5 text-sm cursor-pointer select-none">
            <input
              type="checkbox"
              checked={hideDone}
              onChange={(e) => setHideDone(e.target.checked)}
            />
            完了を隠す
          </label>
          <Link
            href="/tasks/history"
            className="text-xs text-foreground/60 hover:text-foreground underline underline-offset-2"
            title={`完了から${ARCHIVE_AFTER_DAYS}日たったタスクは自動で履歴へ移動します`}
          >
            🗄 タスク履歴
          </Link>
          {/* 列数セレクタ（状態別は元々列構成のため非表示） */}
          {view !== "status" && (
            <div className="flex gap-0.5 rounded-md border border-border bg-card p-0.5">
              {([1, 2, 3] as const).map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => changeColumns(c)}
                  className={`px-2 py-1 text-xs rounded transition-colors ${
                    columns === c
                      ? "bg-teal text-teal-foreground font-medium"
                      : "text-foreground/70 hover:bg-accent"
                  }`}
                  title={`${c}列表示`}
                >
                  {c}列
                </button>
              ))}
            </div>
          )}
          {showClear && (
            <button
              type="button"
              onClick={handleClearSamples}
              className="text-xs text-foreground/50 hover:text-red-600 underline underline-offset-2"
            >
              サンプルを消す
            </button>
          )}
        </div>
      </div>

      {/* 完了を隠すトグルと履歴の関係の説明（指示書53） */}
      <p className="text-[11px] text-muted-foreground">
        完了タスクは直近{ARCHIVE_AFTER_DAYS}
        日ぶんがボードに残り、それより古いものは「🗄
        タスク履歴」へ自動で移動します。
      </p>

      {/* 確認用サンプル投入 */}
      {canSeed && (
        <div className="flex justify-center">
          <button
            type="button"
            onClick={handleSeed}
            className="text-xs text-foreground/60 hover:text-foreground hover:border-foreground/30 border border-dashed border-border rounded-md px-3 py-1.5 transition-colors"
          >
            ✨ サンプルを入れて試す（8件）
          </button>
        </div>
      )}

      {/* 本体 */}
      {view === "team" ? (
        // 👥 チームタスク（担当2名以上のみ・期限順ビューと同じ表示。指示書54）
        visibleTasks.filter(isTeamTask).length === 0 ? (
          <p className="text-sm text-muted-foreground py-8 text-center">
            チームタスクはまだありません。担当者を2名以上選んで登録するとここに表示されます。
          </p>
        ) : (
          <DueView
            tasks={visibleTasks.filter(isTeamTask)}
            cols={effectiveCols}
            now={now}
            categories={categories}
            onStatus={handleStatusChange}
            onToggleDone={handleToggleDone}
            onEdit={setEditing}
            onDelete={handleDelete}
          />
        )
      ) : visibleTasks.length === 0 ? (
        <p className="text-sm text-muted-foreground py-8 text-center">
          表示できるタスクがありません。
        </p>
      ) : view === "due" ? (
        <DueView
          tasks={visibleTasks}
          cols={effectiveCols}
          now={now}
          categories={categories}
          onStatus={handleStatusChange}
          onToggleDone={handleToggleDone}
          onEdit={setEditing}
          onDelete={handleDelete}
        />
      ) : view === "assignee" ? (
        <AssigneeView
          tasks={visibleTasks}
          cols={effectiveCols}
          now={now}
          categories={categories}
          onStatus={handleStatusChange}
          onToggleDone={handleToggleDone}
          onEdit={setEditing}
          onDelete={handleDelete}
        />
      ) : (
        <StatusView
          tasks={visibleTasks}
          now={now}
          categories={categories}
          onStatus={handleStatusChange}
          onToggleDone={handleToggleDone}
          onEdit={setEditing}
          onDelete={handleDelete}
        />
      )}
      </>
    ),
  };

  return (
    <div className="p-4 md:p-8 max-w-[1536px] mx-auto space-y-6">
      <NavPageHeader navKey="/tasks"
        title="📋 みんなのタスク"
        description="クリニック全体のタスクを「誰が・何を・いつまで」で見える化"
        badge={`未完了 ${tasks.filter((t) => t.status !== "done").length} 件`}
      />

      {/* 263: 📊 ガントチャートの計画の中で、自分が担当者になっているタスク（見られない人には何も出さない） */}
      <GanttMyTasks />

      {/* 第20便: このページの使い方（ほかのツールとの分け方）と、あわせて使う場所 */}
      <TasksGuide links={relatedLinks} />

      {/* セクション（管理画面「ポータル管理→レイアウト」の設定順に描画） */}
      {sectionOrder.map((key) => (
        <Fragment key={key}>{sectionNodes[key]}</Fragment>
      ))}

      {/* 編集ダイアログ */}
      {editing && (
        <EditDialog
          task={editing}
          assigneeOptions={assigneeOptions}
          categories={categories}
          onClose={() => setEditing(null)}
          onSave={handleEditSave}
        />
      )}
    </div>
  );
}

// ─── 行コンポーネント ───
type RowHandlers = {
  now: Date;
  categories: TaskCategoryDef[];
  onStatus: (id: string, s: TaskStatus) => void;
  onToggleDone: (id: string) => void;
  onEdit: (t: StaffTask) => void;
  onDelete: (id: string) => void;
};

function TaskCard({
  task,
  now,
  categories,
  onStatus,
  onToggleDone,
  onEdit,
  onDelete,
  showAssignee = true,
  roleFor,
}: RowHandlers & {
  task: StaffTask;
  showAssignee?: boolean;
  /** 担当者別ビューのグループ人物名（その人の役割アイコン👑/⭐を出す。指示書57） */
  roleFor?: string;
}) {
  const kind = dueColor(task.due, task.status, now);
  const bucket = bucketOf(task, now);
  const isDone = task.status === "done";
  const team = isTeamTask(task);
  const categoryLabel = taskCategoryLabel(categories, task.category);
  return (
    <div
      className={`flex h-full flex-col gap-2 rounded-md border border-l-4 border-border bg-card px-3 py-2 ${DUE_BUCKET_BORDER[bucket]}`}
    >
      {/* 上段：丸チェック＋内容＋メモ */}
      <div className="flex items-start gap-2 min-w-0">
        <button
          type="button"
          onClick={() => onToggleDone(task.id)}
          title={isDone ? "未着手に戻す" : "完了にする"}
          aria-label={isDone ? "未着手に戻す" : "完了にする"}
          className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-xs transition-colors ${
            isDone
              ? "border-emerald-500 bg-emerald-500 text-white"
              : "border-foreground/30 text-transparent hover:border-emerald-500 hover:text-emerald-500"
          }`}
        >
          ✓
        </button>
        <div className="min-w-0 flex-1">
          <p
            className={`text-sm font-medium break-words ${
              isDone ? "line-through text-muted-foreground" : ""
            }`}
          >
            {task.title}
          </p>
          {task.note && (
            <p className="text-xs text-muted-foreground mt-0.5 break-words">
              {task.note}
            </p>
          )}
        </div>
      </div>

      {/* 下段：担当者／カテゴリ／期限／状態／操作（狭くても折り返す） */}
      <div className="mt-auto flex flex-wrap items-center gap-2">
        {showAssignee ? (
          // 全員表示（54）: truncateで切らず折り返す。役割色付き（57）
          <span className="text-xs text-foreground/70 min-w-0 break-words whitespace-normal">
            {team && <span title="チームタスク">👥 </span>}
            <AssigneeNames task={task} />
          </span>
        ) : (
          // 担当者別ビューでもチームタスクは👥マークで分かるようにする（指示書53）。
          // グループ人物の役割（リーダー👑/サブ⭐）も添える（57）
          team && (
            <span
              className="text-xs"
              title={`チームタスク: ${formatAssignees(task)}`}
            >
              👥
              {roleFor && roleOf(task, roleFor) === "leader" && "👑"}
              {roleFor && roleOf(task, roleFor) === "sub" && "⭐"}
            </span>
          )
        )}

        {categoryLabel && (
          <span className="text-[11px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-500 whitespace-nowrap">
            {categoryLabel}
          </span>
        )}

        {/* 第20便: どこで決まったか・元のやり取りを開く */}
        {task.origin && task.origin !== "portal" && (
          <span
            className="text-[11px] px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 whitespace-nowrap"
            title="このタスクが決まった場所"
          >
            {taskOriginMeta(task.origin).icon} {taskOriginMeta(task.origin).label}
          </span>
        )}
        {task.link && (
          <a
            href={task.link}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[11px] px-1.5 py-0.5 rounded border border-indigo-200 text-indigo-700 hover:bg-indigo-50 whitespace-nowrap"
          >
            🔗 元を開く
          </a>
        )}

        <span
          className={`text-xs px-2 py-0.5 rounded-full whitespace-nowrap ${DUE_BADGE_CLASS[kind]}`}
        >
          {formatDue(task.due)}
        </span>

        <select
          value={task.status}
          onChange={(e) => onStatus(task.id, e.target.value as TaskStatus)}
          className={`h-8 rounded-md border px-2 text-xs ${STATUS_SELECT_CLASS[task.status]}`}
        >
          {STATUS_ORDER.map((s) => (
            <option key={s} value={s}>
              {STATUS_LABELS[s]}
            </option>
          ))}
        </select>

        <div className="ml-auto flex items-center">
          <button
            type="button"
            onClick={() => onEdit(task)}
            className="text-xs text-foreground/60 hover:text-foreground px-1.5 py-1"
            title="編集"
          >
            ✏️
          </button>
          <button
            type="button"
            onClick={() => onDelete(task.id)}
            className="text-xs text-foreground/60 hover:text-red-600 px-1.5 py-1"
            title="削除"
          >
            🗑️
          </button>
        </div>
      </div>
    </div>
  );
}

// 列数に応じたグリッドコンテナ
function TaskGrid({
  cols,
  children,
}: {
  cols: number;
  children: ReactNode;
}) {
  return (
    <div
      className="grid gap-2"
      style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
    >
      {children}
    </div>
  );
}

// ─── 期限順ビュー（期限グループ見出し付き） ───
function DueView({
  tasks,
  cols,
  ...h
}: RowHandlers & { tasks: StaffTask[]; cols: number }) {
  // バケットごとに振り分け
  const groups = new Map<string, StaffTask[]>();
  tasks.forEach((t) => {
    const b = bucketOf(t, h.now);
    if (!groups.has(b)) groups.set(b, []);
    groups.get(b)!.push(t);
  });

  return (
    <div className="space-y-5">
      {DUE_BUCKET_ORDER.map((bucket) => {
        const list = groups.get(bucket);
        if (!list || list.length === 0) return null; // 0件グループは出さない
        const sorted = [...list].sort(compareByDue);
        return (
          <div key={bucket} className="space-y-2">
            <h3
              className={`text-sm font-semibold flex items-center gap-2 ${DUE_BUCKET_TEXT[bucket]}`}
            >
              {DUE_BUCKET_LABEL[bucket]}
              <span className="text-xs font-normal text-muted-foreground">
                {list.length} 件
              </span>
            </h3>
            <TaskGrid cols={cols}>
              {sorted.map((t) => (
                <TaskCard key={t.id} task={t} {...h} />
              ))}
            </TaskGrid>
          </div>
        );
      })}
    </div>
  );
}

// ─── 担当者別ビュー ───
// 複数担当のタスクは担当者それぞれのグループに表示する（未完了件数も各担当者に計上）。指示書53
function AssigneeView({
  tasks,
  cols,
  ...h
}: RowHandlers & { tasks: StaffTask[]; cols: number }) {
  const groups = new Map<string, StaffTask[]>();
  tasks.forEach((t) => {
    const names = assigneesOf(t);
    const keys = names.length > 0 ? names : ["（未割当）"];
    for (const key of keys) {
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key)!.push(t);
    }
  });
  const entries = Array.from(groups.entries()).sort((a, b) =>
    a[0].localeCompare(b[0], "ja")
  );
  return (
    <div className="space-y-5">
      {entries.map(([name, list]) => {
        const open = list.filter((t) => t.status !== "done").length;
        const sorted = [...list].sort(compareByDue);
        return (
          <div key={name} className="space-y-2">
            <h3 className="text-sm font-semibold flex items-center gap-2">
              {name}
              <span className="text-xs font-normal text-muted-foreground">
                未完了 {open} 件 / 全 {list.length} 件
              </span>
            </h3>
            <TaskGrid cols={cols}>
              {sorted.map((t) => (
                <TaskCard
                  key={t.id}
                  task={t}
                  {...h}
                  showAssignee={false}
                  roleFor={name}
                />
              ))}
            </TaskGrid>
          </div>
        );
      })}
    </div>
  );
}

// ─── 状態別ビュー ───
function StatusView({
  tasks,
  ...h
}: RowHandlers & { tasks: StaffTask[] }) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      {STATUS_ORDER.map((s) => {
        const list = [...tasks]
          .filter((t) => t.status === s)
          .sort(compareByDue);
        return (
          <div key={s} className="space-y-2">
            <h3 className="text-sm font-semibold flex items-center gap-2">
              {STATUS_LABELS[s]}
              <span className="text-xs font-normal text-muted-foreground">
                {list.length} 件
              </span>
            </h3>
            {list.length === 0 ? (
              <p className="text-xs text-muted-foreground py-2">なし</p>
            ) : (
              <div className="space-y-2">
                {list.map((t) => (
                  <TaskCard key={t.id} task={t} {...h} />
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

// ─── 編集ダイアログ（担当者チップ・カテゴリ対応。指示書53） ───
function EditDialog({
  task,
  assigneeOptions,
  categories,
  onClose,
  onSave,
}: {
  task: StaffTask;
  assigneeOptions: string[];
  categories: TaskCategoryDef[];
  onClose: () => void;
  onSave: (t: StaffTask) => void;
}) {
  const [title, setTitle] = useState(task.title);
  const [assignees, setAssignees] = useState<string[]>(assigneesOf(task));
  const [roles, setRoles] = useState<Record<string, "leader" | "sub">>(
    task.taskRoles ?? {}
  );
  const [assigneeInput, setAssigneeInput] = useState("");
  const [category, setCategory] = useState(task.category ?? "");
  const [dueLocal, setDueLocal] = useState(isoToLocalInput(task.due));
  // 期限の「決定」（追加フォームと同じ補助。押さなくても入力値は保存される）
  const [dueConfirmed, setDueConfirmed] = useState(false);
  const dueInputRef = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState<TaskStatus>(task.status);
  const [note, setNote] = useState(task.note ?? "");
  const [origin, setOrigin] = useState<TaskOrigin>(task.origin ?? "portal");
  const [originLink, setOriginLink] = useState(task.link ?? "");

  const toggle = (name: string) => {
    const n = name.trim();
    if (!n) return;
    setAssignees((prev) => {
      if (prev.includes(n)) {
        // 担当から外したら役割もクリア（指示書57）
        setRoles((r) => {
          if (!(n in r)) return r;
          const next = { ...r };
          delete next[n];
          return next;
        });
        return prev.filter((x) => x !== n);
      }
      return [...prev, n];
    });
  };

  // 役割の循環切替（メンバー→👑リーダー→⭐サブ→メンバー。リーダーは最大1名）
  const cycleRoleOf = (name: string) =>
    setRoles((prev) => {
      // Recordのインデックスはundefinedを含まない型になるため明示キャスト
      const cur: TaskMemberRole =
        (prev[name] as "leader" | "sub" | undefined) ?? "member";
      const next = { ...prev };
      if (cur === "member") {
        for (const k of Object.keys(next)) {
          if (next[k] === "leader") delete next[k];
        }
        next[name] = "leader";
      } else if (cur === "leader") {
        next[name] = "sub";
      } else {
        delete next[name];
      }
      return next;
    });

  const addFromInput = () => {
    const n = assigneeInput.trim();
    if (!n) return;
    setAssignees((prev) => (prev.includes(n) ? prev : [...prev, n]));
    setAssigneeInput("");
  };

  // 現在のカテゴリが非表示/未知でも選択肢に残す（値のサイレント消失防止）
  const catOptions = visibleTaskCategories(categories);
  const extraCat =
    category && !catOptions.some((c) => c.id === category)
      ? { id: category, label: taskCategoryLabel(categories, category) }
      : null;

  const save = () => {
    if (!title.trim()) return;
    const list = assignees.map((a) => a.trim()).filter(Boolean);
    onSave({
      ...task,
      title: title.trim(),
      assignee: list[0] ?? "",
      assignees: list,
      taskRoles: cleanTaskRoles(list, roles),
      category: category || undefined,
      due: localInputToIso(dueLocal),
      status,
      note: note.trim() || undefined,
      origin: normalizeTaskOrigin(origin),
      link: origin === "portal" ? undefined : safeTaskLink(originLink),
    });
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>タスクを編集</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1">
            <Label htmlFor="e-title">内容 *</Label>
            <Input
              id="e-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="e-assignee-input">担当者（複数選択可）</Label>
            {assignees.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pb-1">
                {assignees.map((a) => {
                  const isTeam = assignees.length >= 2;
                  const role = isTeam ? (roles[a] ?? "member") : "member";
                  const s = TASK_ROLE_STYLE[role];
                  return (
                    <span
                      key={a}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs border ${s.chip}`}
                    >
                      {isTeam ? (
                        <button
                          type="button"
                          onClick={() => cycleRoleOf(a)}
                          title="クリックで役割を切替（メンバー→👑リーダー→⭐サブ）"
                        >
                          {s.icon}
                          {a}
                        </button>
                      ) : (
                        <>{a}</>
                      )}
                      <button
                        type="button"
                        onClick={() => toggle(a)}
                        className="opacity-60 hover:opacity-100 leading-none"
                        aria-label={`${a} を担当から外す`}
                      >
                        ×
                      </button>
                    </span>
                  );
                })}
              </div>
            )}
            {assignees.length >= 2 && (
              <p className="text-[11px] text-muted-foreground">
                名前をクリックすると リーダー👑 / サブ⭐ を設定できます（×で担当から外す）
              </p>
            )}
            {assigneeOptions.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pb-1 max-h-24 overflow-y-auto">
                {assigneeOptions.map((a) => (
                  <button
                    key={a}
                    type="button"
                    onClick={() => toggle(a)}
                    className={`px-2.5 py-1 rounded-full text-xs border transition-colors ${
                      assignees.includes(a)
                        ? "bg-teal border-teal text-teal-foreground"
                        : "bg-card border-border text-foreground/70 hover:bg-accent"
                    }`}
                  >
                    {a}
                  </button>
                ))}
              </div>
            )}
            <div className="flex gap-2">
              <Input
                id="e-assignee-input"
                value={assigneeInput}
                onChange={(e) => setAssigneeInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    addFromInput();
                  }
                }}
                placeholder="候補に無い名前はここに入力してEnter"
              />
              <Button
                type="button"
                variant="outline"
                onClick={addFromInput}
                disabled={!assigneeInput.trim()}
              >
                追加
              </Button>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label htmlFor="e-category">カテゴリ</Label>
              <select
                id="e-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full h-9 rounded-md border border-input bg-transparent px-3 text-sm"
              >
                <option value="">未分類</option>
                {catOptions.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
                {extraCat && (
                  <option value={extraCat.id}>{extraCat.label}</option>
                )}
              </select>
            </div>
            <div className="space-y-1">
              <Label htmlFor="e-status">状態</Label>
              <select
                id="e-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as TaskStatus)}
                className="w-full h-9 rounded-md border border-input bg-transparent px-3 text-sm"
              >
                {STATUS_ORDER.map((s) => (
                  <option key={s} value={s}>
                    {STATUS_LABELS[s]}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="space-y-1">
            <Label htmlFor="e-due">期限</Label>
            <div className="flex items-center gap-2">
              {/* 244: 日付はそのまま・時刻は「時」「分（5分刻み）」。「決定」との組み合わせは今までどおり */}
              <DateTimeSelect
                dateRef={dueInputRef}
                id="e-due"
                value={dueLocal}
                onChange={(v) => {
                  setDueLocal(v);
                  setDueConfirmed(false);
                }}
                testId="task-due-edit"
                ariaLabel="期限の"
                dateClassName="h-9 rounded-md border border-input bg-transparent px-2.5 text-sm"
                timeClassName="h-9 rounded-md border border-input bg-transparent px-2 text-sm"
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={!dueLocal}
                onClick={() => {
                  dueInputRef.current?.blur();
                  setDueConfirmed(true);
                }}
                title="ピッカーを閉じて期限を確認する"
              >
                決定
              </Button>
              {dueLocal && (
                <button
                  type="button"
                  onClick={() => {
                    setDueLocal("");
                    setDueConfirmed(false);
                  }}
                  className="text-xs text-foreground/50 hover:text-red-600 underline underline-offset-2 shrink-0"
                >
                  クリア
                </button>
              )}
            </div>
            {dueConfirmed && dueLocal ? (
              <p className="text-xs text-emerald-700">
                ✓ {formatDue(localInputToIso(dueLocal))} に設定
              </p>
            ) : (
              <p className="text-[11px] text-muted-foreground">
                決定を押さなくても、入力した期限はそのまま保存されます
              </p>
            )}
          </div>
          <div className="space-y-1">
            <Label htmlFor="e-note">メモ</Label>
            <Textarea
              id="e-note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={3}
            />
          </div>
          <OriginFields
            idPrefix="e"
            origin={origin}
            link={originLink}
            onOrigin={setOrigin}
            onLink={setOriginLink}
          />
          {/* 登録者・登録日時（指示書56。既存タスクは登録者未記録=「—」） */}
          <p className="text-[11px] text-muted-foreground">
            登録: {task.createdBy || "—"} ・{" "}
            {new Date(task.createdAt).toLocaleString("ja-JP", {
              year: "numeric",
              month: "2-digit",
              day: "2-digit",
              hour: "2-digit",
              minute: "2-digit",
            })}
          </p>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            キャンセル
          </Button>
          <Button onClick={save} disabled={!title.trim()}>
            保存
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ─── 第20便: どこで決まったか（追加・編集の共通欄） ───
function OriginFields({
  idPrefix,
  origin,
  link,
  onOrigin,
  onLink,
}: {
  idPrefix: string;
  origin: TaskOrigin;
  link: string;
  onOrigin: (v: TaskOrigin) => void;
  onLink: (v: string) => void;
}) {
  const linkBad = origin !== "portal" && link.trim() !== "" && !safeTaskLink(link);
  return (
    <>
      <div className="space-y-1">
        <Label htmlFor={`${idPrefix}-origin`}>どこで決まった？</Label>
        <select
          id={`${idPrefix}-origin`}
          value={origin}
          onChange={(e) => onOrigin(e.target.value as TaskOrigin)}
          className="w-full h-9 rounded-md border border-input bg-transparent px-3 text-sm"
        >
          {TASK_ORIGINS.map((o) => (
            <option key={o.id} value={o.id}>
              {o.icon} {o.label}
            </option>
          ))}
        </select>
      </div>
      {origin !== "portal" && (
        <div className="space-y-1">
          <Label htmlFor={`${idPrefix}-link`}>元のやり取りのリンク（任意）</Label>
          <Input
            id={`${idPrefix}-link`}
            value={link}
            onChange={(e) => onLink(e.target.value)}
            placeholder="例：チャットワークのメッセージのリンク"
            inputMode="url"
          />
          {linkBad ? (
            <p className="text-[11px] text-red-600">
              https:// から始まるリンクを貼ってください（このままでは保存されません）
            </p>
          ) : (
            <p className="text-[11px] text-muted-foreground">
              チャットワークはメッセージの「…」→「リンクをコピー」で取れます
            </p>
          )}
        </div>
      )}
    </>
  );
}

// ─── 第20便: このページの使い方（ほかのツールとの分け方）＋あわせて使う場所 ───
function TasksGuide({ links }: { links: TaskRelatedLink[] }) {
  return (
    <div className="rounded-lg border border-teal-200 bg-teal-50/60 p-3 space-y-2">
      <details className="group">
        <summary className="cursor-pointer select-none text-sm font-semibold text-teal-900">
          🧭 タスクはここに1つにまとめます（使い分けを見る）
        </summary>
        <ul className="mt-2 space-y-1 text-xs text-foreground/80 leading-relaxed">
          <li>
            <b>📋 みんなのタスク（ここ）</b>：「誰が・何を・いつまで」が決まったことは、すべてここに入れます。
          </li>
          <li>
            <b>💬 チャットワーク</b>：連絡・相談はこれまでどおり。担当と期限が決まったら、その日のうちにここへ登録します（「どこで決まった？」で💬を選び、メッセージのリンクを貼ると元をすぐ開けます）。
          </li>
          <li>
            <b>📊 スプレッドシート・院内アプリ</b>：表や専用の記録はそのまま使います。やることになった分だけ、ここへ登録します。
          </li>
          <li>
            <b>🙋 自分の担当だけ</b>を押すと、自分のタスクだけになります（次に開いたときも覚えています）。
          </li>
        </ul>
      </details>
      {links.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-teal-900">🔗 あわせて使う場所：</span>
          {links.map((l) => (
            <a
              key={l.id}
              href={l.url}
              target="_blank"
              rel="noopener noreferrer"
              title={l.note ?? l.label}
              className="text-xs px-2.5 py-1 rounded-full border border-teal-300 bg-white text-teal-800 hover:bg-teal-100"
            >
              {l.label} ↗
            </a>
          ))}
        </div>
      )}
    </div>
  );
}
