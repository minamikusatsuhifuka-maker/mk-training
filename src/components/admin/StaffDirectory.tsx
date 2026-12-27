"use client";

// 第100便: スタッフ一覧（一般的な管理画面の形）。表で一覧し、行を押すとその人のページへ。
// 検索・在籍の絞り込み・「対応が必要な人だけ」。スマホでは表をカードに組みかえる。
// 中身（面談の文・点数）は出さない。状態と数だけ。名簿の追加・名前の変更などは「✏️ 名簿の編集」へ（今までの画面）。
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { formatMonthDayW } from "@/lib/one-on-one-schedule";
import { SURVEY_STATE_LABEL, type SurveyInputState } from "@/lib/needs-survey";
import { formatPersonName } from "@/lib/staff-sheet";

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
};
type Filter = "now" | "away" | "left" | "all";
const EMP: Record<string, { label: string; cls: string }> = {
  active: { label: "在職中", cls: "bg-[#E4ECE2] text-[#3F5442]" },
  maternity: { label: "産休・育休", cls: "bg-pink-50 text-pink-800" },
  leave: { label: "休職中", cls: "bg-amber-50 text-amber-800" },
  left: { label: "退職", cls: "bg-[#F1EEE8] text-[#5F6B64]" },
};

export function StaffDirectory() {
  const router = useRouter();
  const [members, setMembers] = useState<Member[] | null>(null);
  const [pending, setPending] = useState<Record<string, number>>({});
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<Filter>("now");
  const [needOnly, setNeedOnly] = useState(false);

  useEffect(() => {
    let alive = true;
    fetch("/api/growth/roster", { cache: "no-store", credentials: "same-origin" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { members?: Member[] } | null) => alive && setMembers(j?.members ?? []))
      .catch(() => alive && setMembers([]));
    fetch("/api/staff-file/hr-events?pending=1", { cache: "no-store", credentials: "same-origin" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { pendingByUser?: Record<string, number> } | null) => alive && setPending(j?.pendingByUser ?? {}))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const todo = (m: Member): string[] => {
    const out: string[] = [];
    if (m.yearReview && m.yearReview.core >= m.yearReview.coreTotal && !m.yearReview.comment) out.push("ふりかえりに返信");
    if (m.next && !m.next.answered) out.push("事前アンケートまだ");
    if (m.survey?.state === "partial") out.push("サーベイ修正待ち");
    if (m.userId && (pending[m.userId] ?? 0) > 0) out.push(`書類 未提出${pending[m.userId]}`);
    if (m.link === "open" && m.hasContact === false) out.push("連絡先 未登録");
    return out;
  };

  const rows = useMemo(() => {
    const list = members ?? [];
    const n = q.trim();
    return list
      .filter((m) => {
        const e = m.employment ?? "active";
        if (filter === "now" && e !== "active") return false;
        if (filter === "away" && e !== "maternity" && e !== "leave") return false;
        if (filter === "left" && e !== "left") return false;
        return true;
      })
      .filter((m) => !n || m.name.includes(n))
      .filter((m) => !needOnly || todo(m).length > 0);
    // todo は pending に依存
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [members, q, filter, needOnly, pending]);

  const count = (f: Filter) =>
    (members ?? []).filter((m) => {
      const e = m.employment ?? "active";
      return f === "all" ? true : f === "now" ? e === "active" : f === "away" ? e === "maternity" || e === "leave" : e === "left";
    }).length;
  const href = (m: Member) => (m.userId ? `/admin/staff-members/${encodeURIComponent(m.userId)}` : null);

  return (
    <section className="space-y-3" data-staff-directory>
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="mr-auto text-2xl font-bold text-[#2F3A34]">スタッフ</h1>
        <Link href="/admin/staff-members?mode=edit" className="inline-flex min-h-[40px] items-center rounded-lg border border-[#DDD6CB] bg-white px-3 text-sm text-[#38443E] hover:bg-[#F4F2EE]">
          ✏️ 名簿の編集
        </Link>
        <Link href="/admin/staff-accounts" className="inline-flex min-h-[40px] items-center rounded-lg bg-[#3F5442] px-3 text-sm font-medium text-white hover:bg-[#34463A]">
          ＋ スタッフを招待
        </Link>
      </div>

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
              ["all", "すべて"],
            ] as const
          ).map(([k, l]) => (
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
        <label className="inline-flex min-h-[40px] items-center gap-1.5 text-sm text-[#38443E]">
          <input type="checkbox" checked={needOnly} onChange={(e) => setNeedOnly(e.target.checked)} className="h-4 w-4 accent-[#3F5442]" />
          対応が必要な人だけ
        </label>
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
                  <th className="px-3 py-2 font-medium">対応すること</th>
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
                        {h ? (
                          <Link href={h} className="font-medium text-[#2F3A34] hover:underline" onClick={(ev) => ev.stopPropagation()}>
                            {formatPersonName(m.name)}
                          </Link>
                        ) : (
                          <span className="text-[#2F3A34]">
                            {formatPersonName(m.name)} <span className="text-[11px] text-amber-700">（アカウント未連携）</span>
                          </span>
                        )}
                        {m.account === "disabled" && <span className="ml-1 text-[11px] text-[#8A938D]">🔒</span>}
                      </td>
                      <td className="px-3 py-2.5">
                        <span className={`rounded-full px-2 py-0.5 text-[11px] ${e.cls}`}>{e.label}</span>
                      </td>
                      <td className="px-3 py-2.5 text-[#38443E]">{m.next ? `${formatMonthDayW(m.next.date)} ${m.next.time}` : <span className="text-[#8A938D]">未定</span>}</td>
                      <td className="px-3 py-2.5 text-[#38443E]">
                        {m.yearReview ? (m.yearReview.core >= m.yearReview.coreTotal ? (m.yearReview.comment ? "✓ 返信済み" : "書けた") : `${m.yearReview.core}/${m.yearReview.coreTotal}`) : "—"}
                      </td>
                      <td className="px-3 py-2.5 text-[#38443E]">{m.survey ? SURVEY_STATE_LABEL[m.survey.state] ?? "—" : "—"}</td>
                      <td className="px-3 py-2.5">
                        {t.length === 0 ? (
                          <span className="text-[#8A938D]">—</span>
                        ) : (
                          <span className="flex flex-wrap gap-1">
                            {t.map((x) => (
                              <span key={x} className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] text-amber-800">
                                {x}
                              </span>
                            ))}
                          </span>
                        )}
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
                    <span className="flex-1 font-medium text-[#2F3A34]">{formatPersonName(m.name)}</span>
                    <span className={`rounded-full px-2 py-0.5 text-[11px] ${e.cls}`}>{e.label}</span>
                    {h && <span className="text-[#8A938D]">›</span>}
                  </div>
                  <p className="mt-1 text-xs text-[#5F6B64]">次の1on1：{m.next ? `${formatMonthDayW(m.next.date)} ${m.next.time}` : "未定"}</p>
                  {t.length > 0 && (
                    <p className="mt-1 flex flex-wrap gap-1">
                      {t.map((x) => (
                        <span key={x} className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] text-amber-800">
                          {x}
                        </span>
                      ))}
                    </p>
                  )}
                </div>
              );
              return <li key={m.name}>{h ? <Link href={h}>{inner}</Link> : inner}</li>;
            })}
          </ul>
        </>
      )}
    </section>
  );
}
