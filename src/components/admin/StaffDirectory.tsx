"use client";

// 第100便: スタッフ一覧（一般的な管理画面の形）。表で一覧し、行を押すとその人のページへ。
// 検索・在籍の絞り込み・「対応が必要な人だけ」。スマホでは表をカードに組みかえる。
// 中身（面談の文・点数）は出さない。状態と数だけ。名簿の追加・名前の変更などは「✏️ 名簿の編集」へ（今までの画面）。
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { formatMonthDay, formatMonthDayW, presurveyDeadline } from "@/lib/one-on-one-schedule";
import { SURVEY_STATE_LABEL, type SurveyInputState } from "@/lib/needs-survey";
import { formatPersonName } from "@/lib/staff-sheet";
import { SAMPLE_MEMBERS } from "@/lib/staff-tasks";
import { RegistryEditor, type RegistryTarget } from "@/components/admin/RegistryEditor";
import type { StaffRegistry } from "@/lib/staff-registry";

type Member = {
  name: string;
  userId?: string;
  link?: string;
  next?: { date: string; time: string; answered: boolean } | null;
  account?: "active" | "disabled";
  joinedOn?: string;
  employment?: "active" | "maternity" | "leave" | "left";
  survey?: { state: SurveyInputState };
  yearReview?: { core: number; coreTotal: number; comment: boolean };
  hasContact?: boolean;
  /** 第106便: 🧪 デモ（検証用）アカウント。人数に数えない */
  testSeed?: boolean;
  /** 第108便: 産休・育休の今の段階（出産予定日から自動） */
  leaveLabel?: string;
  /** 第126便: メンバーの区分（管理者だけ届く） */
  registry?: { key: string; jobType: string; workStyle: "full" | "part"; siteName: string; noAccount: boolean; statusBadge?: string; workTarget?: boolean };
};
type Filter = "now" | "away" | "left" | "demo" | "all";
type Sort = "name" | "next" | "todo";
/** 第101便: 対応すること。「だれが」するのかを分けて、文で出す（以前の名簿の書き方に近づける）。押すとその人のページの該当タブ */
type Todo = { who: "admin" | "self"; text: string; view: string };
const EMP: Record<string, { label: string; cls: string }> = {
  active: { label: "在職中", cls: "bg-[#E4ECE2] text-[#3F5442]" },
  maternity: { label: "🤱 産休・育休中", cls: "bg-pink-50 text-pink-800" },
  leave: { label: "🌿 休職中", cls: "bg-amber-50 text-amber-800" },
  left: { label: "退職", cls: "bg-[#F1EEE8] text-[#5F6B64]" },
};

export function StaffDirectory() {
  const router = useRouter();
  const [members, setMembers] = useState<Member[] | null>(null);
  const [pending, setPending] = useState<Record<string, number>>({});
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<Filter>("now");
  const [needOnly, setNeedOnly] = useState<"" | "admin" | "self">("");
  const [sort, setSort] = useState<Sort>("todo");
  // 第126便: 区分（職種・勤務形態・拠点）。管理者だけ読める（読めなければ出さない）
  const [registry, setRegistry] = useState<StaffRegistry | null>(null);
  const [editing, setEditing] = useState<RegistryTarget | null>(null);
  const [workFilter, setWorkFilter] = useState<"" | "full" | "part">("");
  const [siteFilter, setSiteFilter] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let alive = true;
    fetch("/api/admin/staff-registry", { cache: "no-store", credentials: "same-origin" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j: StaffRegistry | null) => alive && setRegistry(j))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [reloadKey]);

  useEffect(() => {
    let alive = true;
    fetch("/api/growth/roster", { cache: "no-store", credentials: "same-origin" })
      .then((r) => (r.ok ? r.json() : null))
      // 第107便: タスクの確認用サンプルの名前（山本・鈴木など・アカウントなし）もデモとして扱う
      .then((j: { members?: Member[] } | null) =>
        alive && setMembers((j?.members ?? []).map((m) => (!m.userId && (SAMPLE_MEMBERS as readonly string[]).includes(m.name.replace(/\s/g, "")) ? { ...m, testSeed: true } : m)))
      )
      .catch(() => alive && setMembers([]));
    fetch("/api/staff-file/hr-events?pending=1", { cache: "no-store", credentials: "same-origin" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { pendingByUser?: Record<string, number> } | null) => alive && setPending(j?.pendingByUser ?? {}))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [reloadKey]);

  const todo = (m: Member): Todo[] => {
    const out: Todo[] = [];
    // 第128便: 産休・育休・休職・退職中の人は、サーベイ・1on1・提出物などの「対応すること」の対象外（未提出として数えない）
    if ((m.employment && m.employment !== "active") || m.registry?.workTarget === false) return out;
    if (m.yearReview && m.yearReview.core >= m.yearReview.coreTotal && !m.yearReview.comment) out.push({ who: "admin", text: "ふりかえりを読んで、ひとこと返信する", view: "one_on_one" });
    if (m.link === "open" && m.hasContact === false) out.push({ who: "admin", text: "連絡先を登録する", view: "basic" });
    if (m.next && !m.next.answered)
      out.push({ who: "self", text: `1on1の事前アンケート（締切 ${formatMonthDay(presurveyDeadline(m.next))}）`, view: "one_on_one" });
    if (m.survey?.state === "partial") out.push({ who: "self", text: "サーベイの入力を直す", view: "goals" });
    if (m.userId && (pending[m.userId] ?? 0) > 0) out.push({ who: "self", text: `人事手続きの書類を出す（${pending[m.userId]}件）`, view: "basic" });
    return out;
  };

  const rows = useMemo(() => {
    const list = members ?? [];
    const n = q.trim();
    return list
      .filter((m) => {
        const e = m.employment ?? "active";
        if (filter === "demo") return !!m.testSeed;
        if (filter !== "all" && m.testSeed) return false; // デモはふだん出さない（人数にも数えない）
        if (filter === "now" && e !== "active") return false;
        if (filter === "away" && e !== "maternity" && e !== "leave") return false;
        if (filter === "left" && e !== "left") return false;
        return true;
      })
      .filter((m) => !n || m.name.includes(n))
      .filter((m) => !workFilter || (m.registry?.workStyle ?? "full") === workFilter)
      .filter((m) => !siteFilter || m.registry?.siteName === siteFilter)
      .filter((m) => !needOnly || todo(m).some((t) => t.who === needOnly))
      .sort((a, b) => {
        if (sort === "next") return (a.next ? a.next.date + a.next.time : "9999").localeCompare(b.next ? b.next.date + b.next.time : "9999");
        if (sort === "todo") return todo(b).length - todo(a).length || a.name.localeCompare(b.name, "ja");
        return a.name.localeCompare(b.name, "ja");
      });
    // todo は pending に依存
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [members, q, filter, needOnly, pending, sort, workFilter, siteFilter]);

  const count = (f: Filter) =>
    (members ?? []).filter((m) => {
      if (f === "demo") return !!m.testSeed;
      if (f === "all") return true;
      if (m.testSeed) return false;
      const e = m.employment ?? "active";
      return f === "now" ? e === "active" : f === "away" ? e === "maternity" || e === "leave" : e === "left";
    }).length;
  const href = (m: Member) => (m.userId ? `/admin/staff-members/${encodeURIComponent(m.userId)}` : null);

  return (
    <section className="space-y-3" data-staff-directory>
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="mr-auto text-2xl font-bold text-[#2F3A34]">スタッフ</h1>
        {registry && (
          <button type="button" onClick={() => setEditing("new")} className="inline-flex min-h-[40px] items-center rounded-lg border border-[#3F5442] bg-white px-3 text-sm font-medium text-[#3F5442] hover:bg-[#F3F6F2]">
            ＋ アカウントのない人を追加（医師・休業中など）
          </button>
        )}
        <Link href="/admin/staff-members?mode=edit" className="inline-flex min-h-[40px] items-center rounded-lg border border-[#DDD6CB] bg-white px-3 text-sm text-[#38443E] hover:bg-[#F4F2EE]">
          ✏️ 名簿の編集
        </Link>
        <Link href="/admin/staff-accounts" className="inline-flex min-h-[40px] items-center rounded-lg bg-[#3F5442] px-3 text-sm font-medium text-white hover:bg-[#34463A]">
          ＋ スタッフを招待
        </Link>
      </div>

      {/* 第101便: いまの状況が一目で分かるカード（押すと絞り込み） */}
      {members && (
        <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
          {(
            [
              { k: "now", icon: "👥", label: `在職中${count("away") ? `（ほか休業中 ${count("away")}人）` : ""}`, n: count("now"), on: filter === "now" && !needOnly, act: () => { setFilter("now"); setNeedOnly(""); } },
              { k: "week", icon: "🗓", label: "7日以内の1on1", n: (members ?? []).filter((m) => !m.testSeed && m.next && daysTo(m.next.date) >= 0 && daysTo(m.next.date) <= 7).length, on: sort === "next", act: () => { setSort("next"); setNeedOnly(""); } },
              { k: "admin", icon: "✍️", label: "管理者がすること", n: (members ?? []).filter((m) => !m.testSeed && todo(m).some((t) => t.who === "admin")).length, on: needOnly === "admin", act: () => setNeedOnly(needOnly === "admin" ? "" : "admin") },
              { k: "self", icon: "⏳", label: "本人にお願い中", n: (members ?? []).filter((m) => !m.testSeed && todo(m).some((t) => t.who === "self")).length, on: needOnly === "self", act: () => setNeedOnly(needOnly === "self" ? "" : "self") },
            ] as const
          ).map((c) => (
            <button
              key={c.k}
              type="button"
              onClick={c.act}
              aria-pressed={c.on}
              className={`flex min-h-[64px] items-center gap-3 rounded-xl border p-3 text-left transition-colors ${c.on ? "border-[#789480] bg-[#F3F6F2]" : "border-[#E3DED6] bg-white hover:bg-[#FAF8F4]"}`}
            >
              <span className="text-2xl" aria-hidden>
                {c.icon}
              </span>
              <span className="min-w-0">
                <span className="block text-xs text-[#5F6B64]">{c.label}</span>
                <span className="block text-xl font-bold text-[#2F3A34]">{c.n}<span className="ml-0.5 text-xs font-normal text-[#5F6B64]">人</span></span>
              </span>
            </button>
          ))}
        </div>
      )}

      {/* 検索・絞り込み */}
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="🔎 名前で探す"
          aria-label="名前で探す"
          className="min-h-[40px] w-full rounded-lg border border-[#DDD6CB] bg-white px-3 text-sm sm:w-56"
        />
        <div role="tablist" aria-label="在籍で絞り込む" className="flex gap-1 rounded-lg bg-[#ECE8E1] p-1">
          {(
            [
              ["now", "在職中"],
              ["away", "産休・育休・休職"],
              ["left", "退職"],
              ["demo", "🧪 デモ"],
              ["all", "すべて"],
            ] as const
          ).filter(([k]) => k !== "demo" || count("demo") > 0).map(([k, l]) => (
            <button
              key={k}
              type="button"
              role="tab"
              aria-selected={filter === k}
              onClick={() => setFilter(k)}
              className={`min-h-[34px] rounded-md px-2.5 text-xs ${filter === k ? "bg-white font-semibold text-[#2F3A34] shadow-sm" : "text-[#5F6B64]"}`}
            >
              {l} {members && <span className="text-[#8A938D]">{count(k)}</span>}
            </button>
          ))}
        </div>
        <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} aria-label="並べ替え" className="min-h-[40px] rounded-lg border border-[#DDD6CB] bg-white px-2 text-sm text-[#38443E] sm:ml-auto">
          <option value="todo">対応が多い順</option>
          <option value="next">1on1が近い順</option>
          <option value="name">名前順</option>
        </select>
        {registry && (
          <select value={workFilter} onChange={(e) => setWorkFilter(e.target.value as "" | "full" | "part")} aria-label="勤務形態で絞り込む" className="min-h-[40px] rounded-lg border border-[#DDD6CB] bg-white px-2 text-sm text-[#38443E]">
            <option value="">常勤・非常勤</option>
            <option value="full">常勤</option>
            <option value="part">非常勤</option>
          </select>
        )}
        {registry && registry.sites.length > 1 && (
          <select value={siteFilter} onChange={(e) => setSiteFilter(e.target.value)} aria-label="拠点で絞り込む" className="min-h-[40px] rounded-lg border border-[#DDD6CB] bg-white px-2 text-sm text-[#38443E]">
            <option value="">すべての拠点</option>
            {registry.sites.map((x) => (
              <option key={x.id} value={x.name}>{x.name}</option>
            ))}
          </select>
        )}
        {needOnly && (
          <button type="button" onClick={() => setNeedOnly("")} className="min-h-[40px] rounded-lg px-2 text-xs text-[#56705A] underline">
            絞り込みを解除
          </button>
        )}
      </div>

      {members === null ? (
        <p className="text-sm text-[#5F6B64]">読み込み中…</p>
      ) : rows.length === 0 ? (
        <p className="rounded-xl border border-[#E3DED6] bg-white p-4 text-sm text-[#5F6B64]">当てはまるスタッフはいません。</p>
      ) : (
        <>
          {/* PC・タブレット横：表 */}
          <div className="hidden overflow-hidden rounded-xl border border-[#E3DED6] bg-white md:block">
            <table className="w-full text-sm">
              <thead className="bg-[#F4F2EE] text-left text-xs text-[#5F6B64]">
                <tr>
                  <th className="px-3 py-2 font-medium">名前</th>
                  <th className="px-3 py-2 font-medium">在籍</th>
                  <th className="px-3 py-2 font-medium">次の1on1</th>
                  <th className="px-3 py-2 font-medium">ふりかえり</th>
                  <th className="px-3 py-2 font-medium">サーベイ</th>
                  <th className="px-3 py-2 font-medium">対応すること（押すとその画面へ）</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1EEE8]">
                {rows.map((m) => {
                  const h = href(m);
                  const e = EMP[m.employment ?? "active"];
                  const t = todo(m);
                  return (
                    <tr
                      key={m.name}
                      onClick={() => h && router.push(h)}
                      className={h ? "cursor-pointer hover:bg-[#FAF8F4]" : ""}
                      data-staff-row
                    >
                      <td className="px-3 py-2.5">
                        <span className="flex items-center gap-2.5">
                        <Avatar name={m.name} />
                        {h ? (
                          <Link href={h} className="font-medium text-[#2F3A34] hover:underline" onClick={(ev) => ev.stopPropagation()}>
                            {formatPersonName(m.name)}
                          </Link>
                        ) : (
                          <span className="text-[#2F3A34]">
                            {formatPersonName(m.name)}{" "}
                            <span className="text-[11px] text-amber-700">{m.registry?.noAccount ? "（アカウントなし）" : "（アカウント未連携）"}</span>
                          </span>
                        )}
                        <RegistryChips m={m} multiSite={(registry?.sites.length ?? 1) > 1} />
                        {registry && m.registry && (
                          <button
                            type="button"
                            onClick={(ev) => {
                              ev.stopPropagation();
                              setEditing({ key: m.registry!.key, name: m.name, noAccount: m.registry!.noAccount });
                            }}
                            className="ml-auto min-h-[32px] rounded-md border border-[#DDD6CB] bg-white px-2 text-[11px] text-[#38443E] hover:bg-[#F4F2EE] pointer-coarse:min-h-11"
                            title="職種・勤務形態・拠点（アカウントのない人は在籍も）"
                          >
                            区分
                          </button>
                        )}
                        {m.testSeed && <span className="ml-1 rounded-full bg-violet-100 px-1.5 text-[10px] text-violet-900">🧪 デモ</span>}
                        {m.account === "disabled" && <span className="ml-1 text-[11px] text-[#8A938D]">🔒</span>}
                        </span>
                      </td>
                      <td className="px-3 py-2.5">
                        <span className={`rounded-full px-2 py-0.5 text-[11px] ${e.cls}`}>{e.label}</span>
                        {m.leaveLabel && <span className="mt-0.5 block text-[11px] text-pink-800">{m.leaveLabel}</span>}
                      </td>
                      <td className="px-3 py-2.5 text-[#38443E]">{m.next ? `${formatMonthDayW(m.next.date)} ${m.next.time}` : <span className="text-[#8A938D]">未定</span>}</td>
                      <td className="px-3 py-2.5 text-[#38443E]">
                        {m.yearReview ? (m.yearReview.core >= m.yearReview.coreTotal ? (m.yearReview.comment ? "✓ 返信済み" : "書けた") : `${m.yearReview.core}/${m.yearReview.coreTotal}`) : "—"}
                      </td>
                      <td className="px-3 py-2.5 text-[#38443E]">{m.survey ? SURVEY_STATE_LABEL[m.survey.state] ?? "—" : "—"}</td>
                      <td className="px-3 py-2.5">
                        <TodoList todos={t} base={h} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* スマホ・タブレット縦：カード */}
          <ul className="space-y-2 md:hidden">
            {rows.map((m) => {
              const h = href(m);
              const e = EMP[m.employment ?? "active"];
              const t = todo(m);
              const inner = (
                <div className="rounded-xl border border-[#E3DED6] bg-white p-3">
                  <div className="flex items-center gap-2">
                    <Avatar name={m.name} />
                    <span className="flex-1 font-medium text-[#2F3A34]">
                      {formatPersonName(m.name)}
                      {m.testSeed && <span className="ml-1 rounded-full bg-violet-100 px-1.5 text-[10px] text-violet-900">🧪 デモ</span>}
                      <RegistryChips m={m} multiSite={(registry?.sites.length ?? 1) > 1} />
                    </span>
                    <span className={`rounded-full px-2 py-0.5 text-[11px] ${e.cls}`}>{e.label}</span>
                    {h && <span className="text-[#8A938D]">›</span>}
                  </div>
                  {m.leaveLabel && <p className="mt-1 text-xs text-pink-800">🤱 {m.leaveLabel}</p>}
                  <p className="mt-1 text-xs text-[#5F6B64]">次の1on1：{m.next ? `${formatMonthDayW(m.next.date)} ${m.next.time}` : "未定"}</p>
                  {t.length > 0 && <div className="mt-1.5"><TodoList todos={t} base={null} /></div>}
                  {registry && m.registry && (
                    <button
                      type="button"
                      onClick={(ev) => {
                        ev.preventDefault();
                        ev.stopPropagation();
                        setEditing({ key: m.registry!.key, name: m.name, noAccount: m.registry!.noAccount });
                      }}
                      className="mt-2 min-h-[44px] rounded-lg border border-[#DDD6CB] bg-white px-3 text-xs text-[#38443E]"
                    >
                      区分（職種・勤務形態・拠点）
                    </button>
                  )}
                </div>
              );
              return <li key={m.name}>{h ? <Link href={h}>{inner}</Link> : inner}</li>;
            })}
          </ul>
        </>
      )}
      {editing && registry && (
        <RegistryEditor
          target={editing}
          registry={registry}
          onClose={() => setEditing(null)}
          onSaved={(reg) => {
            setRegistry(reg);
            setEditing(null);
            setReloadKey((k) => k + 1);
          }}
        />
      )}
    </section>
  );
}

/** 第126便: 職種（アカウントのない人）・非常勤・拠点（拠点が2つ以上のとき）を小さく出す */
function RegistryChips({ m, multiSite }: { m: Member; multiSite: boolean }) {
  const r = m.registry;
  if (!r) return null;
  const chips: string[] = [];
  if (r.noAccount && r.jobType) chips.push(r.jobType);
  if (r.workStyle === "part") chips.push("非常勤");
  if (multiSite) chips.push(r.siteName);
  if (r.workTarget === false) chips.push("業務の対象外");
  if (chips.length === 0) return null;
  return (
    <span className="ml-1 inline-flex flex-wrap gap-1 align-middle">
      {chips.map((c) => (
        <span key={c} className="rounded-full bg-[#EEF2F5] px-1.5 text-[10px] text-[#3A4C5B]">{c}</span>
      ))}
    </span>
  );
}


function daysTo(ymd: string): number {
  const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Tokyo" });
  return Math.round((new Date(`${ymd}T00:00:00+09:00`).getTime() - new Date(`${today}T00:00:00+09:00`).getTime()) / 86400000);
}

const AVATAR_COLORS = ["#E4ECE2", "#F3E6E1", "#E6E9F2", "#F2EDDF", "#EAE4F0", "#E1EEEE"];
function Avatar({ name }: { name: string }) {
  const n = formatPersonName(name);
  let h = 0;
  for (const c of n) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return (
    <span aria-hidden className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold text-[#38443E]" style={{ background: AVATAR_COLORS[h % AVATAR_COLORS.length] }}>
      {n.slice(0, 1)}
    </span>
  );
}

/** 第101便: 対応することを「管理者がすること」「本人にお願いしていること」に分けて、文で出す */
function TodoList({ todos, base }: { todos: Todo[]; base: string | null }) {
  if (todos.length === 0) return <span className="text-xs text-[#8A938D]">ありません</span>;
  const groups = (["admin", "self"] as const).map((w) => ({ w, list: todos.filter((t) => t.who === w) })).filter((g) => g.list.length);
  return (
    <div className="space-y-1">
      {groups.map((g) => (
        <div key={g.w} className="flex items-start gap-1.5">
          <span className={`mt-0.5 shrink-0 rounded px-1.5 text-[10px] font-semibold ${g.w === "admin" ? "bg-amber-100 text-amber-900" : "bg-[#E6E9F2] text-[#3E4A5E]"}`}>
            {g.w === "admin" ? "管理者" : "本人"}
          </span>
          <span className="flex flex-col text-xs leading-relaxed text-[#2F3A34]">
            {g.list.map((t) =>
              base ? (
                <Link key={t.text} href={`${base}?view=${t.view}`} onClick={(e) => e.stopPropagation()} className="hover:underline">
                  {t.text}
                </Link>
              ) : (
                <span key={t.text}>{t.text}</span>
              )
            )}
          </span>
        </div>
      ))}
    </div>
  );
}
