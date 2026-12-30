"use client";

// 第93便: スタッフ一人のまとめ。既存のデータを読むだけで、ここでは書き換えない。
// 各カードの「開く」から、その情報を直す画面（ポートフォリオの各タブ・連絡先・アカウント・担当・委任）へ。
// 面談の記録・ふりかえりの文・サーベイの点数などの中身は出さない（数と状態だけ。中身は各画面の権限で読む）。
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { StaffGrowthDetail } from "@/components/StaffGrowthDetail";
import { StaffAdminTabs } from "@/components/admin/StaffAdminTabs";
import { MemberNotesEditor } from "@/components/MemberNotesEditor";
import { formatMonthDayW } from "@/lib/one-on-one-schedule";
import { SURVEY_STATE_LABEL, type SurveyInputState } from "@/lib/needs-survey";
import { assigneesOf, bucketOf, loadTasks, type StaffTask } from "@/lib/staff-tasks";
import { formatPersonName } from "@/lib/staff-sheet";

type Member = {
  name: string;
  userId?: string;
  link?: string;
  next?: { date: string; time: string; answered: boolean } | null;
  account?: "active" | "disabled";
  joinedOn?: string;
  employment?: "active" | "maternity" | "leave" | "left";
  survey?: { state: SurveyInputState; todo: string[] };
  yearReview?: { core: number; coreTotal: number; comment: boolean };
  hasContact?: boolean;
  hasRole?: boolean;
  qualCount?: number;
  leaveLabel?: string;
};
type Duty = { id: string; name: string; members: { userId: string; name: string; kind: "main" | "sub" }[]; consult: string };
type Deleg = { items: { key: string; label: string; href: string; userIds: string[] }[]; karte: Record<string, string[]>; roster: { userId: string; name: string; isAdmin: boolean }[] };

const EMPLOYMENT: Record<string, string> = { active: "在職中", maternity: "産休・育休中", leave: "休職中", left: "退職" };

export function StaffOverview({ userId }: { userId: string }) {
  const router = useRouter();
  // 第94便: その人のページの中で「まとめ」と「ポートフォリオ」を切り替える（別の画面へ移らない）
  const VIEWS = ["sum", "basic", "one_on_one", "memo", "goals", "learning", "roles"] as const;
  type View = (typeof VIEWS)[number];
  const q = useSearchParams()?.get("view") ?? "";
  // 旧リンク（?view=pf&tab=…）もそのタブで開く
  const legacyTab = useSearchParams()?.get("tab") ?? "";
  const view: View = (VIEWS as readonly string[]).includes(q) ? (q as View) : q === "pf" ? ((VIEWS as readonly string[]).includes(legacyTab) ? (legacyTab as View) : "goals") : "sum";
  const [members, setMembers] = useState<Member[] | null>(null);
  const [duties, setDuties] = useState<Duty[]>([]);
  const [deleg, setDeleg] = useState<Deleg | null>(null);
  const [pending, setPending] = useState(0);
  const [tasks, setTasks] = useState<StaffTask[]>([]);

  useEffect(() => {
    let alive = true;
    const j = <T,>(u: string) =>
      fetch(u, { cache: "no-store", credentials: "same-origin" })
        .then((r) => (r.ok ? (r.json() as Promise<T>) : null))
        .catch(() => null);
    void j<{ members?: Member[] }>("/api/growth/roster").then((r) => alive && setMembers(r?.members ?? []));
    void j<{ duties?: Duty[] }>("/api/role-board").then((r) => alive && setDuties(r?.duties ?? []));
    void j<Deleg>("/api/admin/delegation").then((r) => alive && r && setDeleg(r));
    void j<{ pendingByUser?: Record<string, number> }>("/api/staff-file/hr-events?pending=1").then((r) => alive && setPending(r?.pendingByUser?.[userId] ?? 0));
    loadTasks()
      .then((t) => alive && setTasks(t))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [userId]);

  const linked = useMemo(() => (members ?? []).filter((m) => m.userId), [members]);
  const m = linked.find((x) => x.userId === userId);
  const nameOf = (id: string) => deleg?.roster.find((r) => r.userId === id)?.name ?? linked.find((x) => x.userId === id)?.name ?? "";
  const myDuties = duties.flatMap((d) => d.members.filter((x) => x.userId === userId).map((x) => ({ ...d, kind: x.kind })));
  const myItems = (deleg?.items ?? []).filter((i) => i.userIds.includes(userId));
  const supports = (deleg?.karte[userId] ?? []).map(nameOf).filter(Boolean);
  const supporters = Object.entries(deleg?.karte ?? {})
    .filter(([, ids]) => ids.includes(userId))
    .map(([mid]) => nameOf(mid))
    .filter(Boolean);
  const isAdminUser = deleg?.roster.find((r) => r.userId === userId)?.isAdmin;
  const now = new Date();
  const myTasks = m ? tasks.filter((t) => t.status !== "done" && assigneesOf(t).includes(m.name)) : [];
  const overdue = myTasks.filter((t) => bucketOf(t, now) === "overdue").length;

  if (members === null) return <p className="text-sm text-[#5F6B64]">読み込み中…</p>;
  // 第99便: 名簿とつながっていない人（名前の食い違いなど）でも、ポートフォリオはそのまま開く
  if (!m)
    return (
      <div className="max-w-5xl space-y-3">
        <StaffAdminTabs />
        <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
          この人は名簿とつながっていないため、まとめは出せません（名簿の名前と本人のプロフィール名をそろえると出ます）。
        </p>
        <div className="rounded-xl border border-[#E3DED6] bg-white">
          <StaffGrowthDetail key={userId} userId={userId} />
        </div>
      </div>
    );

  const idx = linked.findIndex((x) => x.userId === userId);
  const go = (i: number) => {
    const t = linked[(i + linked.length) % linked.length];
    if (t?.userId) router.push(`/admin/staff-members/${encodeURIComponent(t.userId)}${keep}`);
  };
  const base = `/admin/staff-members/${encodeURIComponent(userId)}`;
  const pf = (tab?: string) => `${base}?view=${tab && tab !== "overview" ? tab : "goals"}`;
  const keep = view === "sum" ? "" : `?view=${view}`;
  const emp = m.employment ?? "active";

  const rolesCards = (
    <>
        <Card icon="🧑‍💼" title="担当・役割" href="/admin/role-board" where="みんなの担当・役割">
          {myDuties.length === 0 ? (
            <p className="text-sm text-[#5F6B64]">担当はまだありません</p>
          ) : (
            <ul className="space-y-1 text-sm">
              {myDuties.map((d) => (
                <li key={d.id} className="flex items-center gap-2">
                  <span className={`rounded px-1.5 text-[11px] ${d.kind === "main" ? "bg-[#3F5442] text-white" : "bg-[#E4ECE2] text-[#3F5442]"}`}>{d.kind === "main" ? "主" : "副"}</span>
                  <span className="min-w-0 flex-1 truncate text-[#2F3A34]">{d.name}</span>
                  {d.consult && <span className="shrink-0 text-[11px] text-[#5F6B64]">相談：{d.consult}</span>}
                </li>
              ))}
            </ul>
          )}
        </Card>
        {/* 第153便: 受け持つ関係先と、休診日の立ち会い（休診日の段取り・関係先の名簿から読む） */}
        <KyushinCard name={m.name} userId={userId} />
        <Card icon="🔑" title="任されている機能" href="/admin/delegation" where="任せる機能・育成の担当">
          {deleg === null ? (
            <p className="text-sm text-[#5F6B64]">院長の画面で確かめられます</p>
          ) : myItems.length === 0 ? (
            <p className="text-sm text-[#5F6B64]">任されている機能はありません</p>
          ) : (
            <ul className="space-y-0.5 text-sm text-[#2F3A34]">
              {myItems.map((i) => (
                <li key={i.key} className="truncate">
                  {i.label}
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card icon="🤝" title="育成の担当" href="/admin/delegation" where="任せる機能・育成の担当 › 担当スタッフ">
          <Line k="支えている人">{supporters.length ? supporters.join("・") : "管理者"}</Line>
          {supports.length > 0 && <Line k="この人が支える">{supports.join("・")}</Line>}
        </Card>

    </>
  );

  return (
    <div className="max-w-5xl space-y-4" data-staff-overview>
      <StaffAdminTabs />
      {/* 見出し：名前・在籍・切り替え */}
      <div className="flex flex-wrap items-center gap-3">
        <Link href="/admin/staff-members" className="rounded-md border border-[#DDD6CB] px-2.5 py-1.5 text-sm text-[#38443E] hover:bg-[#F4F2EE]" aria-label="スタッフ管理へ戻る">
          ← 一覧
        </Link>
        <h1 className="text-2xl font-bold text-[#2F3A34]">{formatPersonName(m.name)}さん</h1>
        <span className={`rounded-full border px-2.5 py-0.5 text-xs ${emp === "active" ? "border-[#C9D6C6] bg-[#E4ECE2] text-[#3F5442]" : emp === "left" ? "border-[#E3DED6] bg-[#F1EEE8] text-[#5F6B64]" : "border-amber-200 bg-amber-50 text-amber-800"}`}>
          {EMPLOYMENT[emp]}
        </span>
        {m.leaveLabel && <span className="rounded-full border border-pink-200 bg-pink-50 px-2.5 py-0.5 text-xs text-pink-800">🤱 {m.leaveLabel}</span>}
        {m.account === "disabled" && <span className="rounded-full border border-[#E3DED6] bg-[#F1EEE8] px-2.5 py-0.5 text-xs text-[#5F6B64]">🔒 ログイン停止中</span>}
        <div className="ml-auto flex items-center gap-1">
          <button type="button" onClick={() => go(idx - 1)} className="h-9 w-9 rounded-md border border-[#DDD6CB] text-[#38443E] hover:bg-[#F4F2EE]" aria-label="前のスタッフ">
            ‹
          </button>
          <select
            value={userId}
            onChange={(e) => router.push(`/admin/staff-members/${encodeURIComponent(e.target.value)}${keep}`)}
            aria-label="スタッフを切り替える"
            className="h-9 rounded-md border border-[#DDD6CB] bg-white px-2 text-sm text-[#2F3A34]"
          >
            {linked.map((x) => (
              <option key={x.userId} value={x.userId}>
                {formatPersonName(x.name)}
              </option>
            ))}
          </select>
          <button type="button" onClick={() => go(idx + 1)} className="h-9 w-9 rounded-md border border-[#DDD6CB] text-[#38443E] hover:bg-[#F4F2EE]" aria-label="次のスタッフ">
            ›
          </button>
        </div>
      </div>

      {/* 第95便: この人のことは、このページの中のタブで全部できる（ポートフォリオのタブを上の段に並べた） */}
      <div role="tablist" aria-label="この人のページ" className="-mx-1 flex gap-1 overflow-x-auto border-b border-[#E3DED6] px-1">
        {(
          [
            ["sum", "📋 まとめ"],
            ["basic", "👤 基本情報・連絡先・書類"],
            ["one_on_one", "🗣️ 1on1・面談"],
            ["memo", "🔒 面談メモ"],
            ["goals", "🎯 目標と成長"],
            ["learning", "📚 研修・学び"],
            ["roles", "🧑‍💼 担当・役割"],
          ] as const
        ).map(([k, l]) => (
          <Link
            key={k}
            href={k === "sum" ? base : `${base}?view=${k}`}
            role="tab"
            aria-selected={view === k}
            className={`-mb-px whitespace-nowrap rounded-t-lg border px-3 py-2 text-sm ${view === k ? "border-[#E3DED6] border-b-white bg-white font-semibold text-[#2F3A34]" : "border-transparent text-[#5F6B64] hover:text-[#2F3A34]"}`}
          >
            {l}
          </Link>
        ))}
      </div>
      {/* 第102便: 本人と共有するもの／管理者だけのものを、ひと目で */}
      <p className="-mt-2 text-[11px] text-[#5F6B64]">📄 本人も見られる：基本情報・1on1・目標と成長・研修・学び　／　🔒 管理者だけ：まとめ・面談メモ・担当・役割</p>

      {view === "memo" ? (
        <div className="rounded-xl border border-violet-200 bg-white">
          <MemberNotesEditor key={userId} isAdmin onlyUserId={userId} />
        </div>
      ) : view === "roles" ? (
        <div className="grid gap-3 sm:grid-cols-2">
          {rolesCards}
        </div>
      ) : view !== "sum" ? (
        <div className="rounded-xl border border-[#E3DED6] bg-white">
          <StaffGrowthDetail key={`${userId}-${view}`} userId={userId} embedTab={view} />
          {view === "basic" && (
            <div className="flex flex-wrap gap-2 border-t border-[#E3DED6] p-3 text-xs">
              <Link href="/admin/staff-accounts" className="rounded-md border border-[#DDD6CB] px-2.5 py-1.5 text-[#38443E] hover:bg-[#F4F2EE]">
                🔐 アカウント（ログイン{m.account === "disabled" ? "停止中" : "できる"}）→
              </Link>
            </div>
          )}
        </div>
      ) : (
      <>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <Card icon="👤" title="基本情報・在籍" href={pf("basic")} where="ポートフォリオ › 基本情報">
          <Line k="在籍">{m.leaveLabel ? `${EMPLOYMENT[emp]}（${m.leaveLabel}）` : EMPLOYMENT[emp]}</Line>
          <Line k="入職">{m.joinedOn ? m.joinedOn.replaceAll("-", "/") : "未登録"}</Line>
          <Line k="職種・役職">{m.hasRole ? "登録あり" : "未登録"}</Line>
        </Card>
        <Card icon="📇" title="連絡先" href={pf("basic")} where="基本情報・連絡先・書類">
          <Line k="連絡先">{m.hasContact ? "登録あり" : <Warn>未登録</Warn>}</Line>
        </Card>
        <Card icon="🔐" title="アカウント・権限" href="/admin/staff-accounts" where="アカウント招待">
          <Line k="ログイン">{m.account === "disabled" ? "停止中" : "できる"}</Line>
          <Line k="立場">{isAdminUser ? "管理者" : myItems.length > 0 ? "管理者（任された機能あり）" : "スタッフ"}</Line>
        </Card>

        {rolesCards}

        <Card icon="📄" title="ポートフォリオ" href={pf("overview")} where="ポートフォリオ › 概要">
          <p className="text-sm text-[#38443E]">目標・面談・学びの記録をまとめて見る</p>
        </Card>
        <Card icon="🗣️" title="1on1" href={pf("one_on_one")} where="ポートフォリオ › 面談">
          <Line k="次の1on1">{m.next ? `${formatMonthDayW(m.next.date)} ${m.next.time}` : "未定"}</Line>
          {m.next && <Line k="事前アンケート">{m.next.answered ? "提出済み" : <Warn>まだ</Warn>}</Line>}
        </Card>
        <Card icon="🧭" title="サーベイ" href={pf("goals")} where="ポートフォリオ › 目標と成長">
          <Line k="入力">{m.survey ? SURVEY_STATE_LABEL[m.survey.state] ?? m.survey.state : "未確認"}</Line>
          {m.survey?.todo?.[0] && <p className="text-xs text-[#5F6B64]">本人にお願い：{m.survey.todo[0]}</p>}
        </Card>

        <Card icon="🎯" title="目標・振り返り" href={pf("goals")} where="ポートフォリオ › 目標と成長">
          <Line k="今年のふりかえり">
            {m.yearReview ? (m.yearReview.core >= m.yearReview.coreTotal ? "書けています" : `${m.yearReview.core}/${m.yearReview.coreTotal}`) : "—"}
          </Line>
          {m.yearReview && m.yearReview.core >= m.yearReview.coreTotal && <Line k="ひとこと">{m.yearReview.comment ? "返信済み" : <Warn>返信待ち</Warn>}</Line>}
        </Card>
        <Card icon="📚" title="研修・技術習得" href={pf("learning")} where="ポートフォリオ › 研修・学び">
          <p className="text-sm text-[#38443E]">受けた研修・身につけた技術を見る</p>
        </Card>
        <Card icon="🎓" title="資格" href={pf("basic")} where="ポートフォリオ › 基本情報">
          <Line k="登録">{m.qualCount ? `${m.qualCount}件` : "なし"}</Line>
        </Card>

        <Card icon="📑" title="労務・提出書類" href={pf("basic")} where="ポートフォリオ › 基本情報 › 人事手続き">
          <Line k="未提出">{pending > 0 ? <Warn>{pending}件</Warn> : "なし"}</Line>
        </Card>
        <Card icon="✅" title="タスク" href="/tasks" where="みんなのタスク">
          <Line k="進行中">{myTasks.length}件</Line>
          {overdue > 0 && <Line k="期限切れ">{<Warn>{overdue}件</Warn>}</Line>}
        </Card>
      </div>
      <p className="text-xs text-[#8A938D]">ここは見るだけの画面です。直すときは各カードの「開く」から。</p>
      </>
      )}
    </div>
  );
}

function Card({ icon, title, href, where, children }: { icon: string; title: string; href: string; where: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col rounded-xl border border-[#E3DED6] bg-white p-3">
      <div className="mb-1.5 flex items-center gap-2">
        <span aria-hidden>{icon}</span>
        <h2 className="flex-1 text-sm font-semibold text-[#2F3A34]">{title}</h2>
        <Link href={href} className="shrink-0 text-xs text-[#56705A] underline underline-offset-2" title={`直す場所：${where}`}>
          開く →
        </Link>
      </div>
      <div className="flex-1 space-y-0.5">{children}</div>
    </section>
  );
}
function Line({ k, children }: { k: string; children: React.ReactNode }) {
  return (
    <p className="flex justify-between gap-2 text-sm">
      <span className="text-[#5F6B64]">{k}</span>
      <span className="text-right text-[#2F3A34]">{children}</span>
    </p>
  );
}
function Warn({ children }: { children: React.ReactNode }) {
  return <span className="font-medium text-amber-800">{children}</span>;
}

/** 第153便: その人が院内の担当になっている関係先と、これからの休診日の立ち会い */
function KyushinCard({ name, userId }: { name: string; userId: string }) {
  const [d, setD] = useState<{ contacts: { id: string; org: string; name: string; whatFor: string; staffInCharge: string }[]; events: { id: string; date: string; title: string; assigned: { userId: string }[] }[]; today: string } | null>(null);
  useEffect(() => {
    let alive = true;
    fetch("/api/kyushin", { cache: "no-store", credentials: "same-origin" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => alive && j && setD({ contacts: j.contacts ?? [], events: j.plan?.events ?? [], today: new Date(Date.now() + 9 * 3600_000).toISOString().slice(0, 10) }))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);
  const me = formatPersonName(name);
  const today = d?.today ?? "";
  const mine = (d?.contacts ?? []).filter((c) => c.staffInCharge && formatPersonName(c.staffInCharge) === me);
  const attend = (d?.events ?? []).filter((e) => e.date >= today && e.assigned.some((a) => a.userId === userId));
  return (
    <Card icon="🗓️" title="受け持つ関係先・休診日" href="/kyushin" where="院内アプリ › 休診日の段取り">
      {d === null ? (
        <p className="text-sm text-[#5F6B64]">読み込み中…</p>
      ) : mine.length === 0 && attend.length === 0 ? (
        <p className="text-sm text-[#5F6B64]">受け持つ関係先・立ち会いの予定はありません</p>
      ) : (
        <ul className="space-y-0.5 text-sm text-[#2F3A34]">
          {mine.map((c) => (
            <li key={c.id} className="truncate">📇 {c.org || c.name}{c.whatFor ? `（${c.whatFor}）` : ""}</li>
          ))}
          {attend.map((e) => (
            <li key={e.id} className="truncate">🙋 {Number(e.date.slice(5, 7))}/{Number(e.date.slice(8, 10))} {e.title}</li>
          ))}
        </ul>
      )}
    </Card>
  );
}
