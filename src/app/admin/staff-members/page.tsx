"use client";

// 👥 スタッフ管理（第2便・指示書 mk_training_staff_sheet_2）
//
// ここが「スタッフ情報の入口」。名簿（タスクの担当者候補と、ポートフォリオへの入口）に加えて、
// それぞれの情報を**どこで直すか**をこの画面から1タップでたどれるようにする。
// - 氏名（名簿）     : この画面で追加・変更（変更はタスクの担当名も付け替えて、記録との関連を保つ）
// - 在籍（退職）     : 👤 アカウント招待の「無効化」（既存の仕組み。この画面は状態を表示して誘導する）
// - 入職日・連絡先   : 📇 スタッフ連絡先（既存の管理画面）
// - 職種             : 本人のプロフィール（本人が決める情報なので、管理者は書き換えない）
// 実在スタッフの情報をこの画面が推測して作ることはない（出すのは登録済みの情報だけ）。

import { StaffAdminTabs } from "@/components/admin/StaffAdminTabs";
import { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { StaffDirectory } from "@/components/admin/StaffDirectory";
import Link from "next/link";
import { formatMonthDay, formatMonthDayW, presurveyDeadline } from "@/lib/one-on-one-schedule";
import { SURVEY_STATE_LABEL, type SurveyInputState } from "@/lib/needs-survey";
import { SurveyStateChip } from "@/components/SurveyStateChip";
import { DeputyConfigPanel } from "@/components/staff-file/DeputyConfigPanel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  loadStaffMembers,
  addStaffMemberCanonical,
  renameStaffMemberEverywhere,
  saveStaffMembers,
  loadTasks,
  loadTaskArchive,
} from "@/lib/staff-tasks";
import { canonicalRosterName, formatPersonName } from "@/lib/staff-sheet";

type RosterView = {
  /** 第26便: 今年のふりかえり（院長だけ・書けた数） */
  yearReview?: { core: number; coreTotal: number; comment: boolean };
  name: string;
  link: "open" | "unlinked" | "ambiguous" | "none";
  userId?: string;
  next?: { date: string; time: string; answered: boolean; state: string } | null;
  account?: "active" | "disabled";
  joinedOn?: string;
  employment?: "active" | "maternity" | "leave" | "left";
  /** 第6便: サーベイの入力様式の状態（管理者だけ返る・点数は含まれない） */
  survey?: {
    policy: "done" | "pending" | "none";
    image: boolean;
    values: boolean;
    details: number;
    aiParsed: boolean;
    updatedOn: string;
    /** 第9便: 入力状態（本人の画面と同じ判定・表記）と、本人にお願いすること */
    state: SurveyInputState;
    missing: string[];
    todo: string[];
    pdf: boolean;
  };
  /** 第19便: そろっているか一覧用 */
  hasContact?: boolean;
  hasRole?: boolean;
  qualCount?: number;
};

type RosterPayload = {
  members?: RosterView[];
  isAdmin?: boolean;
  rosterManager?: boolean;
  unregisteredAccounts?: { userId: string; name: string; account: "active" | "disabled" }[];
  profilelessAccountCount?: number;
};

function StaffMembersAdminPage() {
  const [roster, setRoster] = useState<Map<string, RosterView>>(new Map());
  const [extra, setExtra] = useState<Omit<RosterPayload, "members">>({});
  const [members, setMembers] = useState<string[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [input, setInput] = useState("");
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [editValue, setEditValue] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [noAccess, setNoAccess] = useState(false);
  /** 第9便: サーベイの入力状態で絞り込む */
  const [surveyFilter, setSurveyFilter] = useState<SurveyFilter>("all");
  /** 第19便: 名簿／そろっているか一覧 の切り替え */
  const [viewMode, setViewMode] = useState<"list" | "check">("list");

  const reloadRoster = useCallback(() => {
    // 404（名簿の管理だけを任された人など）のときはリンク・状態を出さない（従来どおり）
    fetch("/api/growth/roster", { cache: "no-store", credentials: "same-origin" })
      .then((r) => (r.ok ? (r.json() as Promise<RosterPayload>) : ({ members: [], noAccess: true } as RosterPayload & { noAccess?: boolean })))
      .then((j) => {
        setRoster(new Map((j.members ?? []).map((m) => [m.name, m])));
        setExtra({
          isAdmin: j.isAdmin,
          rosterManager: j.rosterManager,
          unregisteredAccounts: j.unregisteredAccounts,
          profilelessAccountCount: j.profilelessAccountCount,
        });
        setNoAccess((j as { noAccess?: boolean }).noAccess === true);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    reloadRoster();
  }, [members, reloadRoster]);

  useEffect(() => {
    loadStaffMembers()
      .then(setMembers)
      .catch(() => {})
      .finally(() => setLoaded(true));
  }, []);

  const add = async (name?: string) => {
    const raw = (name ?? input).trim();
    if (!raw) return;
    setSaving(true);
    const r = await addStaffMemberCanonical(raw);
    setSaving(false);
    if (!r.ok) {
      setMessage(`追加できません：${r.reason}`);
      return;
    }
    setMessage(r.canonical !== raw ? `「${r.canonical}」の形にそろえて追加しました` : null);
    setMembers((prev) => [...prev, r.canonical]);
    setInput("");
  };

  // 第4便: 削除の前に、この名前が担当になっているタスクが無いかを数えて見せる
  // （テスト名の整理で「関連がなければ削除・あれば内容を示す」を1回の操作でできるように）
  const remove = async (name: string) => {
    setSaving(true);
    let related = 0;
    let checked = true;
    try {
      const [tasks, archive] = await Promise.all([loadTasks(), loadTaskArchive()]);
      const hit = (t: { assignee: string; assignees?: string[]; roles?: Record<string, "leader" | "sub"> }) =>
        t.assignee === name || (t.assignees ?? []).includes(name) || (!!t.roles && Object.prototype.hasOwnProperty.call(t.roles, name));
      related = tasks.filter(hit).length + archive.filter(hit).length;
    } catch {
      checked = false;
    }
    setSaving(false);
    const shown = formatPersonName(name);
    const msg = !checked
      ? `「${shown}」を名簿から外しますか？\n（タスクの確認に失敗しました。過去の記録は消えません）`
      : related === 0
        ? `「${shown}」を名簿から外しますか？\n\nこの名前が担当のタスクはありません（アーカイブ含め0件）。シートや記録には影響しません。`
        : `「${shown}」が担当のタスクが ${related} 件あります（アーカイブ含む）。\n名簿から外しても記録は消えず、タスクの担当名もそのまま残ります。\n\n※実在スタッフの名前の直しなら、削除ではなく ✏️変更 を使ってください（記録ごと新しい名前に付け替わります）。\n\n名簿から外しますか？`;
    if (!window.confirm(msg)) return;
    const next = members.filter((m) => m !== name);
    setMembers(next);
    setSaving(true);
    await saveStaffMembers(next);
    setSaving(false);
    setMessage(checked && related > 0 ? `「${shown}」を名簿から外しました（担当タスク${related}件の記録はそのまま残っています）` : `「${shown}」を名簿から外しました`);
  };

  const startEdit = (name: string) => {
    setEditing(name);
    setEditValue(name);
    setMessage(null);
  };

  const commitEdit = async () => {
    if (!editing) return;
    const oldName = editing;
    const newName = editValue.trim();
    if (!newName || newName === oldName) {
      setEditing(null);
      return;
    }
    setSaving(true);
    const r = await renameStaffMemberEverywhere(oldName, newName);
    setSaving(false);
    if (!r.ok) {
      setMessage(`変更できません：${r.reason}`);
      return;
    }
    setEditing(null);
    setMembers((prev) => prev.map((m) => (m === oldName ? r.canonical : m)));
    const moved = r.tasksChanged + r.archiveChanged;
    setMessage(
      moved > 0
        ? `「${r.canonical}」に変更し、タスク${moved}件の担当名も付け替えました（1on1・学びの記録はアカウントで結ばれているため、そのままつながっています）`
        : `「${r.canonical}」に変更しました`
    );
  };

  // 表示の形（スペースなし）とちがう保存名の検出 → そろえるボタン（タスクの付け替え込み）
  const unaligned = members.filter((m) => canonicalRosterName(m) !== m);
  const alignAll = async () => {
    if (!window.confirm(`${unaligned.length}件の名前を、スペースを入れない形にそろえますか？\n（タスクの担当名も同じ名前に付け替えます）`)) return;
    setSaving(true);
    let moved = 0;
    for (const m of unaligned) {
      const r = await renameStaffMemberEverywhere(m, canonicalRosterName(m));
      if (r.ok) {
        moved += r.tasksChanged + r.archiveChanged;
        setMembers((prev) => prev.map((x) => (x === m ? r.canonical : x)));
      } else {
        setMessage(`「${m}」はそろえられませんでした：${r.reason}`);
        setSaving(false);
        return;
      }
    }
    setSaving(false);
    setMessage(`表記をそろえました（タスク${moved}件の担当名も付け替え済み）`);
  };

  const isAdmin = extra.isAdmin === true || extra.rosterManager === true;
  /** 第9便: 👤アカウント招待は管理者専用（委任できない項目）。任された人にはリンクを出さず「院長が行います」と書く（押して404にしない） */
  const realAdmin = extra.isAdmin === true;
  /** 第9便: サーベイの入力状態を見られるか（管理者・スタッフ管理を任された人。APIが返したときだけ） */
  const showSurvey = [...roster.values()].some((v) => !!v.survey);
  /** 第12便: 人事手続きの書類が未提出の数（院長だけ・APIが404なら空） */
  const [pendingDocs, setPendingDocs] = useState<Record<string, number>>({});
  useEffect(() => {
    if (!realAdmin) return;
    let alive = true;
    fetch("/api/staff-file/hr-events?pending=1", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { pendingByUser?: Record<string, number> } | null) => {
        if (alive && j?.pendingByUser) setPendingDocs(j.pendingByUser);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [realAdmin]);
  const accountsLink = (cls: string) =>
    realAdmin ? (
      <Link href="/admin/staff-accounts" className={cls}>👤 アカウント招待</Link>
    ) : (
      <span className="text-slate-600">👤 アカウント招待（院長が行います）</span>
    );
  const unregistered = extra.unregisteredAccounts ?? [];

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <StaffAdminTabs />
      <div>
        <h1 className="text-2xl font-bold text-slate-800">👥 スタッフ管理</h1>
        <p className="text-sm text-slate-600 mt-1">
          スタッフの名簿（タスクの担当者候補・ポートフォリオへの入口）です。名前を押すと、その人のスタッフのポートフォリオが開きます（見られる人の名前だけ）。
        </p>
        <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
          スタッフの一覧と各シートを開くのは
          <Link href="/staff-growth" className="text-teal-700 underline underline-offset-2 mx-0.5">📄 スタッフのポートフォリオ</Link>。
          氏名の追加・変更はここで。住所・電話・緊急連絡先・入職日は
          <Link href="/staff-contacts" className="text-teal-700 underline underline-offset-2 mx-0.5">📇 スタッフ連絡先</Link>、
          アカウントの招待・無効化（退職）は
          {accountsLink("text-teal-700 underline underline-offset-2 mx-0.5")}、
          職種は本人のプロフィールか、ポートフォリオの👤基本情報（管理者）で設定します。
          📇 スタッフ連絡先を開けるのは院長と指名された人だけです（それ以外の人には404が出ます。指名は連絡先画面の「⚙ 設定」から）。
          各行の「📇 連絡先」を押すと、その人の連絡先をすぐ開けます（まだ無ければ氏名入りの登録フォームが開きます）。
          名前の横の ⬜未入力／🟡一部入力済み／✅入力済み は🧭サーベイの入力状態です（本人の画面と同じ表記）。下の「🧭 お願い」がそのまま本人に頼むことです。点数や回答の中身はこの画面に出ません。
        </p>
        {/* 第8便①: バッジの凡例（折りたたみ・いつでも確認できる） */}
        <details className="text-xs">
          <summary className="cursor-pointer select-none text-slate-600 hover:text-slate-900">
            ❓ 名前の横のバッジ・下線の意味（押すと開きます）
          </summary>
          <ul className="mt-2 space-y-1 rounded-lg border border-slate-200 bg-slate-50 p-3 text-slate-700">
            <li><strong>名前に下線</strong> … 押すとその人の📄ポートフォリオが開く（開けるのは管理者だけ。下線が無くても連携切れではない）</li>
            <li><strong>未連携</strong> … 同じ氏名のプロフィールが見つからない（本人がプロフィール未登録か、表記ゆれ。✏️変更でそろえると消える）</li>
            <li><strong>同名あり</strong> … 同じ読みの氏名が2人以上いて自動で結び付けない（別人の統合はしない決まり）</li>
            <li><strong>🤱 産休・育休／🌿 休職／退職</strong> … 📇連絡先の「在籍区分」。ログインの可否とは別</li>
            <li><strong>🔒 ログイン停止中</strong> … アカウントの無効化（👤アカウント招待で変更）</li>
            <li><strong>⬜ 未入力／🟡 一部入力済み／✅ 入力済み</strong> … 🧭サーベイの入力状態（入力済み＝結果PDF・5つの欲求の点数・詳細15項目・共有方法の確認の4つがそろった状態）。❔未確認＝アカウント未連携で確認できない。「🧭 お願い」に本人に頼むことが出ます</li>
            <li><strong>次の1on1 …</strong> … 🗓1on1の日程に登録された直近の予定と、事前アンケートの提出状況</li>
          </ul>
        </details>
      </div>

      {/* 第11便: 事務長代行の指名（院長だけ・APIが404なら出ない） */}
      {realAdmin && <DeputyConfigPanel />}

      {/* 第7便: どこを押すか迷わないための「やることナビ」（順番つき・この画面が入口） */}
      {isAdmin && (
        <div className="bg-teal-50/60 border border-teal-200 rounded-2xl p-4 space-y-2" data-staff-nav-guide>
          <p className="text-sm font-bold text-slate-800">📌 新しいスタッフを迎えるとき（上から順に）</p>
          <ol className="space-y-1.5 text-xs text-slate-700">
            <li>
              ①{" "}
              {accountsLink("text-teal-700 underline underline-offset-2 font-medium")}{" "}
              でメールアドレスを招待する（ログインできるようにする）
            </li>
            <li>② 本人が初回ログインで氏名・職種を登録する → この画面の「🔗 名簿に未登録のアカウント」に名前が出る</li>
            <li>③ その枠の［名簿に追加］を押す（タスクの担当候補・ポートフォリオの入口になる）</li>
            <li>④ 下の一覧でその人の行の「📇 連絡先」→ ✏️編集 →「住所・電話・緊急連絡先・入職日・在籍区分」を入れて 💾保存</li>
            <li>⑤ サーベイ・写真は本人がスマホで登録 → 進み具合はこの一覧の 🧭 に出る</li>
          </ol>
          <p className="text-[11px] text-slate-600">
            アカウントより先に名前だけ載せたいときは、下の入力欄に氏名を入れて「追加」。
            氏名の直しは行の「✏️ 変更」（過去のタスク担当名も自動で付け替え）。ログイン停止（退職）は 👤 アカウント招待で。
          </p>
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
        <div className="flex gap-2">
          <Input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                void add();
              }
            }}
            placeholder="スタッフ名を入力してEnter / 追加"
          />
          <Button onClick={() => void add()} disabled={!input.trim() || saving}>
            追加
          </Button>
        </div>

        {/* 第7便: 「名前が押せない＝連携していない」と見えないように、リンクが出る条件を明示 */}
        {extra.rosterManager === true && extra.isAdmin !== true && (
          <p className="text-xs rounded-md bg-slate-50 border border-slate-200 text-slate-600 px-3 py-2">
            この画面では名簿の管理（追加・✏️変更・削除・📇連絡先・未登録アカウント）ができます。
            名前を押してポートフォリオを開けるのは、ポートフォリオを見られる人（管理者）だけ、
            🧭サーベイの入力状態は表示されます（点数は出ません。リンクが無くても連携が切れているわけではありません）。
          </p>
        )}
        {noAccess && (
          <p className="text-xs rounded-md bg-slate-50 border border-slate-200 text-slate-600 px-3 py-2">
            連携状態・在籍区分・入職日・「名簿に未登録のアカウント」は、院長と「スタッフ管理」を任された人にだけ表示されます（シートへのリンクは、ポートフォリオを見られる人だけ）。
          </p>
        )}
        {message && (
          <p className="text-xs rounded-md bg-amber-50 border border-amber-200 text-amber-900 px-3 py-2">{message}</p>
        )}

        {unaligned.length > 0 && (
          <div className="flex items-center justify-between rounded-md bg-sky-50 border border-sky-200 px-3 py-2">
            <span className="text-xs text-sky-900">
              スペース入りの名前が {unaligned.length} 件あります（表示は自動でそろえています）
            </span>
            <Button size="sm" variant="outline" onClick={() => void alignAll()} disabled={saving}>
              保存名もそろえる
            </Button>
          </div>
        )}

        {!loaded ? (
          <p className="text-sm text-slate-600">読み込み中...</p>
        ) : members.length === 0 ? (
          <p className="text-sm text-slate-600">
            まだ登録がありません。タスクの担当者欄は自由入力でも使えます。
          </p>
        ) : (
          <>
          {showSurvey && (
            <div className="flex flex-wrap gap-1.5" data-view-toggle>
              <button
                type="button"
                onClick={() => setViewMode("list")}
                className={`rounded-full border px-3 py-1.5 text-xs min-h-[36px] ${viewMode === "list" ? "border-slate-800 bg-slate-800 text-white" : "border-slate-300 bg-white text-slate-700"}`}
              >
                👥 名簿（追加・変更）
              </button>
              <button
                type="button"
                onClick={() => setViewMode("check")}
                className={`rounded-full border px-3 py-1.5 text-xs min-h-[36px] ${viewMode === "check" ? "border-slate-800 bg-slate-800 text-white" : "border-slate-300 bg-white text-slate-700"}`}
              >
                📋 そろっているか一覧
              </button>
            </div>
          )}
          {showSurvey && viewMode === "check" && (
            <CompletenessTable members={members} roster={roster} pendingDocs={pendingDocs} realAdmin={realAdmin} />
          )}
          {showSurvey && viewMode === "list" && (
            <SurveyFilterBar
              value={surveyFilter}
              onChange={setSurveyFilter}
              counts={surveyCounts(members.map((m) => roster.get(m)))}
            />
          )}
          {viewMode === "list" && (
          <ul className="space-y-1.5">
            {members.filter((m) => !showSurvey || matchSurveyFilter(roster.get(m), surveyFilter)).map((m) => (
              <li
                key={m}
                className="flex items-center justify-between gap-2 rounded-md border border-slate-100 bg-slate-50 px-3 py-2"
              >
                {editing === m ? (
                  <span className="flex flex-1 items-center gap-2">
                    <Input
                      value={editValue}
                      onChange={(e) => setEditValue(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          void commitEdit();
                        }
                        if (e.key === "Escape") setEditing(null);
                      }}
                      autoFocus
                      className="h-8"
                    />
                    <Button size="sm" onClick={() => void commitEdit()} disabled={saving}>
                      保存
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => setEditing(null)}>
                      やめる
                    </Button>
                  </span>
                ) : (
                  <>
                    <RosterName
                      name={m}
                      view={roster.get(m)}
                      isAdmin={isAdmin}
                      showSurvey={showSurvey}
                      pendingDocs={roster.get(m)?.userId ? pendingDocs[roster.get(m)!.userId!] ?? 0 : 0}
                    />
                    <span className="flex shrink-0 items-center gap-2">
                      {isAdmin && (
                        <Link
                          href={`/staff-contacts?q=${encodeURIComponent(formatPersonName(m))}`}
                          className="text-xs text-slate-500 hover:text-teal-700 min-h-[32px] inline-flex items-center"
                          title="住所・電話・緊急連絡先・入職日・在籍区分の登録・編集（📇 スタッフ連絡先で、この人を開きます。開けるのは院長と指名された人だけ）"
                        >
                          📇 連絡先
                        </Link>
                      )}
                      <button
                        type="button"
                        onClick={() => startEdit(m)}
                        className="text-xs text-slate-500 hover:text-teal-700 min-h-[32px]"
                        title="氏名を変更（タスクの担当名も付け替えます）"
                      >
                        ✏️ 変更
                      </button>
                      <button
                        type="button"
                        onClick={() => void remove(m)}
                        className="text-xs text-slate-400 hover:text-red-600 min-h-[32px]"
                      >
                        削除
                      </button>
                    </span>
                  </>
                )}
              </li>
            ))}
          </ul>
          )}
          </>
        )}

        {saving && <p className="text-xs text-slate-600">保存中...</p>}
      </div>

      {isAdmin && unregistered.length > 0 && (
        <div className="bg-white border border-amber-200 rounded-2xl p-5 space-y-3">
          <h2 className="text-sm font-bold text-slate-800">🔗 名簿に未登録のアカウント</h2>
          <p className="text-xs text-slate-600">
            アカウント（プロフィール）はあるのに名簿に載っていない人です。一覧に出ないスタッフは、まずここをご確認ください。
            ［名簿に追加］は登録済みの表示名をそのまま使います（推測はしません）。
          </p>
          <ul className="space-y-1.5">
            {unregistered.map((u) => (
              <li key={u.userId} className="flex items-center justify-between rounded-md border border-slate-100 bg-amber-50/50 px-3 py-2">
                <span className="text-sm text-slate-800">
                  {formatPersonName(u.name)}
                  {u.account === "disabled" && (
                    <span className="ml-2 rounded bg-slate-200 px-1.5 py-0.5 text-[10px] text-slate-600">退職（無効化済み）</span>
                  )}
                </span>
                {u.account !== "disabled" && (
                  <Button size="sm" variant="outline" onClick={() => void add(u.name)} disabled={saving}>
                    名簿に追加
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      {isAdmin && (extra.profilelessAccountCount ?? 0) > 0 && (
        <p className="text-xs text-slate-500 px-1">
          このほかに、アカウントはあるがプロフィール（表示名）が未登録の人が {extra.profilelessAccountCount} 人います。
          名前が分からないためここには出せません。
          {accountsLink("text-teal-700 underline underline-offset-2 ml-1")}
          のメールアドレス一覧でご確認ください。
        </p>
      )}
    </div>
  );
}

function RosterName({
  name,
  view,
  isAdmin,
  showSurvey = false,
  pendingDocs = 0,
}: {
  name: string;
  view: RosterView | undefined;
  isAdmin: boolean;
  showSurvey?: boolean;
  /** 第12便: 人事手続きの書類の未提出数 */
  pendingDocs?: number;
}) {
  const shown = formatPersonName(name);
  const badges = (
    <>
      {/* 第9便: サーベイの入力状態（本人の画面と同じ表記） */}
      {view?.survey ? (
        <SurveyStateChip state={view.survey.state} />
      ) : null}
      {/* 第26便: 今年のふりかえり（まず3問）の書けた数・院長のひとこと */}
      {view?.yearReview && (
        <span
          className={`rounded-full px-2 py-0.5 text-[11px] whitespace-nowrap ${
            view.yearReview.core >= view.yearReview.coreTotal
              ? "bg-emerald-50 text-emerald-800"
              : view.yearReview.core > 0
                ? "bg-amber-50 text-amber-900"
                : "bg-gray-100 text-gray-600"
          }`}
          title="今年のふりかえり（まず3問）。ポートフォリオの「🤝 面談」タブで読めます"
        >
          ふりかえり {view.yearReview.core >= view.yearReview.coreTotal ? "✓" : `${view.yearReview.core}/${view.yearReview.coreTotal}`}
          {view.yearReview.comment ? "・ひとこと済" : ""}
        </span>
      )}
      {pendingDocs > 0 && (
        <span
          className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] text-amber-900 whitespace-nowrap"
          title="ポートフォリオの👤基本情報「📑 人事手続き」に未提出の書類があります"
        >
          📑 未提出 {pendingDocs}
        </span>
      )}
      {view?.survey ? null : showSurvey ? (
        <span
          className="rounded-full border border-dashed border-slate-300 px-2 py-0.5 text-[11px] text-slate-500 whitespace-nowrap"
          title="アカウントと名簿がつながっていない（または本人がプロフィール未登録）ため確認できません"
        >
          ❔ 未確認
        </span>
      ) : null}
      {/* 第5便: 在籍区分（📇スタッフ連絡先で編集）とログインの可否（👤アカウント招待の無効化）は別々に表示 */}
      {isAdmin && view?.employment === "maternity" && (
        <span className="rounded bg-pink-100 px-1.5 py-0.5 text-[10px] text-pink-800" title="在籍のまま。📇 スタッフ連絡先の「在籍区分」で変更できます">
          🤱 産休・育休
        </span>
      )}
      {isAdmin && view?.employment === "leave" && (
        <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] text-emerald-800" title="在籍のまま。📇 スタッフ連絡先の「在籍区分」で変更できます">
          🌿 休職
        </span>
      )}
      {isAdmin && view?.employment === "left" && (
        <span className="rounded bg-slate-200 px-1.5 py-0.5 text-[10px] text-slate-600" title="📇 スタッフ連絡先の「在籍区分」より">
          退職
        </span>
      )}
      {isAdmin && view?.account === "disabled" && (
        <span className="rounded bg-slate-100 border border-slate-300 px-1.5 py-0.5 text-[10px] text-slate-600" title="ログインできない状態です（在籍区分とは別）。戻すときは 👤 アカウント招待から">
          🔒 ログイン停止中
        </span>
      )}
      {view?.link === "unlinked" && (
        <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] text-amber-800" title="同じ名前のアカウント（プロフィール表示名）が見つかりません。本人のプロフィール名とこの名簿名をそろえると、シートにつながります">
          未連携
        </span>
      )}
      {view?.link === "ambiguous" && (
        <span className="rounded bg-rose-100 px-1.5 py-0.5 text-[10px] text-rose-800" title="同じ名前の人が2人以上います。自動では結び付けません（別人の統合はしない決まり）">
          同名あり
        </span>
      )}
    </>
  );

  if (view?.link === "open" && view.userId) {
    const n = view.next;
    return (
      <span className="flex min-w-0 flex-col">
        <span className="flex items-center gap-2 min-w-0">
          {/* 第94便: 名前を押すと、その人のページ（まとめ・ポートフォリオを同じ画面のタブで）。管理者以外はこれまでどおりポートフォリオ */}
          <Link
            href={isAdmin ? `/admin/staff-members/${encodeURIComponent(view.userId)}` : `/staff-growth/${encodeURIComponent(view.userId)}`}
            className="text-sm font-medium text-teal-800 underline underline-offset-2 min-h-[32px] inline-flex items-center truncate"
            data-roster-open
          >
            {shown}
          </Link>
          {badges}
        </span>
        <span className="text-[11px] text-slate-600">
          {n ? (
            <>
              次の1on1 {formatMonthDayW(n.date)}
              {n.time && ` ${n.time}`}
              {" ・ "}
              事前アンケート{" "}
              {n.answered ? "提出済み" : n.state === "overdue" ? "未回答（締切後）" : `未回答（締切 ${formatMonthDay(presurveyDeadline(n))}）`}
            </>
          ) : (
            "次の1on1 未定"
          )}
          {isAdmin && view.joinedOn && <>{" ・ "}入職 {view.joinedOn.replaceAll("-", "/")}</>}
        </span>
        {view.survey && <SurveyCheck s={view.survey} />}
      </span>
    );
  }

  return (
    <span className="flex min-w-0 flex-col">
      <span className="flex items-center gap-2 min-w-0">
        <span className="text-sm text-slate-800 min-h-[32px] inline-flex items-center truncate">{shown}</span>
        {badges}
      </span>
      {view?.survey && <SurveyCheck s={view.survey} />}
    </span>
  );
}

/** 第9便: 本人にお願いすること（点数は出さない）。第10便: 本人の画面の「次にすること」と同じ文を出す */
function SurveyCheck({ s }: { s: NonNullable<RosterView["survey"]> }) {
  return (
    <span className="text-[11px]" data-survey-check={s.state}>
      {s.state === "done" ? (
        <span className="text-teal-700">🧭 そろっています（結果PDF・5つの欲求の点数・詳細15項目・共有方法の確認）</span>
      ) : (
        <span className="text-amber-800">
          🧭 {s.missing.length > 0 ? `${s.missing.join("・")}。` : ""}お願い: {s.todo.join("／")}
        </span>
      )}
      {s.updatedOn && s.state !== "none" && (
        <span className="text-slate-500">・最終更新 {s.updatedOn.replaceAll("-", "/")}</span>
      )}
    </span>
  );
}

/** 第9便: サーベイの入力状態で絞り込む */
type SurveyFilter = "all" | SurveyInputState | "nopdf" | "policy" | "unknown";

function matchSurveyFilter(v: RosterView | undefined, f: SurveyFilter): boolean {
  if (f === "all") return true;
  if (f === "unknown") return !v?.survey;
  if (!v?.survey) return false;
  if (f === "policy") return v.survey.state !== "none" && v.survey.policy === "pending";
  if (f === "nopdf") return v.survey.state !== "none" && !v.survey.pdf;
  return v.survey.state === f;
}

function surveyCounts(views: (RosterView | undefined)[]): Record<SurveyFilter, number> {
  const keys: SurveyFilter[] = ["all", "none", "partial", "done", "nopdf", "policy", "unknown"];
  return Object.fromEntries(keys.map((k) => [k, views.filter((v) => matchSurveyFilter(v, k)).length])) as Record<
    SurveyFilter,
    number
  >;
}

function SurveyFilterBar({
  value,
  onChange,
  counts,
}: {
  value: SurveyFilter;
  onChange: (f: SurveyFilter) => void;
  counts: Record<SurveyFilter, number>;
}) {
  const items: { key: SurveyFilter; label: string }[] = [
    { key: "all", label: "すべて" },
    { key: "none", label: SURVEY_STATE_LABEL.none },
    { key: "partial", label: SURVEY_STATE_LABEL.partial },
    { key: "done", label: SURVEY_STATE_LABEL.done },
    { key: "nopdf", label: "結果PDF未登録" },
    { key: "policy", label: "共有方法の確認待ち" },
    { key: "unknown", label: "未確認" },
  ];
  return (
    <div className="space-y-1" data-survey-filter>
      <p className="text-xs font-medium text-slate-700">🧭 サーベイの入力状態で絞り込む</p>
      <div className="flex flex-wrap gap-1.5">
        {items.map((it) => (
          <button
            key={it.key}
            type="button"
            onClick={() => onChange(it.key)}
            className={`rounded-full border px-3 py-1.5 text-xs min-h-[36px] ${
              value === it.key
                ? "border-teal-600 bg-teal-600 text-white"
                : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
            }`}
            aria-pressed={value === it.key}
          >
            {it.label}（{counts[it.key]}）
          </button>
        ))}
      </div>
    </div>
  );
}

/** 第19便: スタッフ×（職種・サーベイ・連絡先・入職日・書類・資格）がそろっているか — 1画面で確認 */
function CompletenessTable({
  members,
  roster,
  pendingDocs,
  realAdmin,
}: {
  members: string[];
  roster: Map<string, RosterView>;
  pendingDocs: Record<string, number>;
  realAdmin: boolean;
}) {
  const cell = (ok: boolean | undefined, okText = "✅", ngText = "⬜") =>
    ok === undefined ? <span className="text-slate-400">—</span> : ok ? okText : <span className="text-amber-700">{ngText}</span>;
  return (
    <div className="overflow-x-auto" data-completeness>
      <table className="w-full min-w-[560px] text-xs">
        <thead>
          <tr className="border-b border-slate-200 text-left text-slate-500">
            <th className="py-1.5 pr-2 font-medium">氏名</th>
            <th className="px-1 font-medium">職種</th>
            <th className="px-1 font-medium">サーベイ</th>
            <th className="px-1 font-medium">連絡先</th>
            <th className="px-1 font-medium">入職日</th>
            {realAdmin && <th className="px-1 font-medium">書類</th>}
            {realAdmin && <th className="px-1 font-medium">資格</th>}
          </tr>
        </thead>
        <tbody>
          {members.map((m) => {
            const v = roster.get(m);
            const linked = !!v?.survey;
            return (
              <tr key={m} className="border-b border-slate-100">
                <td className="py-1.5 pr-2">
                  {v?.userId ? (
                    <Link href={`/staff-growth/${v.userId}`} className="text-teal-800 underline underline-offset-2">
                      {formatPersonName(m)}
                    </Link>
                  ) : (
                    formatPersonName(m)
                  )}
                </td>
                <td className="px-1">{linked ? cell(v?.hasRole) : <span className="text-slate-400">未連携</span>}</td>
                <td className="px-1">
                  {v?.survey ? (
                    v.survey.state === "done" ? "✅" : v.survey.state === "partial" ? <span className="text-amber-700">🟡</span> : <span className="text-amber-700">⬜</span>
                  ) : (
                    <span className="text-slate-400">—</span>
                  )}
                </td>
                <td className="px-1">{cell(v?.hasContact)}</td>
                <td className="px-1">{v?.joinedOn ? v.joinedOn.replaceAll("-", "/") : <span className="text-amber-700">⬜</span>}</td>
                {realAdmin && (
                  <td className="px-1">
                    {v?.userId && (pendingDocs[v.userId] ?? 0) > 0 ? (
                      <span className="text-amber-700">未提出 {pendingDocs[v.userId]}</span>
                    ) : (
                      "✅"
                    )}
                  </td>
                )}
                {realAdmin && <td className="px-1">{linked ? (v?.qualCount ? `${v.qualCount}件` : <span className="text-amber-700">⬜</span>) : "—"}</td>}
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="mt-1.5 text-[11px] text-slate-500">
        ✅ そろっている／⬜ まだ／🟡 一部だけ。名前を押すとポートフォリオが開きます（直すのはシートの「👤 基本情報」から）。
      </p>
    </div>
  );
}


// 第100便: 一般的な管理画面の形に。ふだんは「スタッフ一覧」（表・検索・絞り込み・行を押すとその人のページ）。
// 名簿の追加・名前の変更・管理者代行の指名・そろっているか一覧などは「✏️ 名簿の編集」（?mode=edit・今までの画面のまま）。
function StaffMembersRouter() {
  const mode = useSearchParams()?.get("mode");
  if (mode === "edit") {
    return (
      <div>
        <Link href="/admin/staff-members" className="mb-3 inline-flex min-h-[40px] items-center rounded-lg border border-[#DDD6CB] px-3 text-sm text-[#38443E] hover:bg-[#F4F2EE]">
          ← スタッフ一覧へ
        </Link>
        <StaffMembersAdminPage />
      </div>
    );
  }
  return (
    <div className="max-w-6xl">
      <StaffAdminTabs />
      <StaffDirectory />
    </div>
  );
}

export default function StaffMembersPage() {
  return (
    <Suspense fallback={<p className="text-sm text-[#5F6B64]">読み込み中…</p>}>
      <StaffMembersRouter />
    </Suspense>
  );
}
