"use client";

// 第158便: 管理画面「🗓️ 休診日管理」（院長・河村・任された人）
// 一画面で：休診日ごとの 出勤希望（○△×💬）・未回答・確定・午前午後の人数・記録・立ち会い。行を押すと、その日の確定・立ち会いが開く
// 下に：Googleカレンダーから取り込む／休診日を足す・直す／担当とメンバー／データ移行・バックアップ
import { useEffect, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { FeatureUnavailable } from "@/components/FeatureGate";
import { dayLabel, daysUntil, deadlineOf, finalOf, headcount, jstToday, membersOf, nameOf, stageOf, STAGE_LABEL, unknownPeople, type KyushinPlan, type Todo } from "@/lib/kyushin";
import { DayCard } from "./DayCard";
import { DaysEditor, GoogleCandidates, ImportBox, Settings, type Run } from "./KyushinAdmin";
import { kyPost, type KyData } from "./kyushin-client";

export function KyushinManage() {
  const [d, setD] = useState<KyData | null>(null);
  const [err, setErr] = useState("");
  const [hidden, setHidden] = useState(false);
  const [openId, setOpenId] = useState("");
  const [showPast, setShowPast] = useState(false);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    let alive = true;
    fetch("/api/kyushin", { cache: "no-store", credentials: "same-origin" })
      .then(async (r) => ({ ok: r.ok, j: (await r.json().catch(() => null)) as (KyData & { error?: string }) | null }))
      .then(({ ok, j }) => {
        if (!alive) return;
        if (j?.error === "Not Found") setHidden(true);
        else if (!ok || !j?.plan) setErr(j?.error ?? "読み込めませんでした");
        else setD(j);
      })
      .catch(() => alive && setErr("読み込めませんでした"));
    return () => {
      alive = false;
    };
  }, []);
  useEffect(() => {
    const h = typeof window !== "undefined" ? window.location.hash.replace(/^#day-/, "") : "";
    if (h) queueMicrotask(() => setOpenId(h));
  }, []);

  const onSaved = (p: { plan: KyushinPlan; todos: Todo[] }) => setD((x) => (x ? { ...x, ...p } : x));
  const run: Run = async (body, done) => {
    setMsg("");
    const r = await kyPost(body);
    if (!r.ok) {
      setMsg(r.error);
      return false;
    }
    onSaved({ plan: r.plan, todos: r.todos });
    if (done) setMsg(done);
    return true;
  };
  const today = jstToday();
  const rows = useMemo(() => (d?.plan.days ?? []).filter((x) => (showPast ? x.date < today : daysUntil(x.date, today) >= -14)), [d, showPast, today]);

  if (hidden) return <FeatureUnavailable />;
  if (!d) return <div className="p-6 text-sm text-[#5F6B64]">{err || "読み込み中…"}</div>;
  const tanto = d.plan.config.coordinatorIds.map((id) => nameOf(id, d.roster)).join("・");

  return (
    <div className="mx-auto max-w-6xl space-y-4 p-4 md:p-6" data-kyushin-manage>
      <div className="flex flex-wrap items-end gap-2">
        <div className="mr-auto">
          <h1 className="text-xl font-bold text-[#2F3A34]">🗓️ 休診日管理</h1>
          <p className="mt-0.5 text-sm text-[#4F5A54]">
            担当：<b>{tanto || "まだ決まっていません（下の「担当とメンバー」で決めます）"}</b>　／　出勤の希望 → 担当が確定 → 当日の記録・引継ぎ
          </p>
        </div>
        <Link href="/kyushin" className="inline-flex min-h-[44px] items-center rounded-lg border border-[#DDD6CB] bg-white px-3 text-sm">
          スタッフの画面を見る →
        </Link>
      </div>
      {msg && <p className={`rounded-lg px-3 py-2 text-sm ${msg.startsWith("✓") ? "bg-[#EEF3EC] text-[#3F5442]" : "bg-[#FBEDEC] text-[#A9443C]"}`}>{msg}</p>}

      <UnknownPeople data={d} run={run} />

      {/* 一画面で：休診日ごとの状況 */}
      <section className="rounded-xl border border-[#E3DED6] bg-white">
        <div className="flex flex-wrap items-center gap-2 border-b border-[#EFEBE4] px-3 py-2">
          <h2 className="mr-auto text-sm font-semibold text-[#2F3A34]">休診日ごとの状況（行を押すと、確定・立ち会いが開きます）</h2>
          <button type="button" onClick={() => setShowPast((v) => !v)} className="min-h-[40px] rounded-lg border border-[#DDD6CB] px-3 text-xs">
            {showPast ? "これからの休診日を見る" : "すんだ休診日を見る"}
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] text-sm">
            <thead className="bg-[#F7F5F1] text-xs text-[#5F6B64]">
              <tr>
                <th className="px-3 py-2 text-left">休診日</th>
                <th className="px-2 text-left">状態</th>
                <th className="px-2 text-left">締切</th>
                <th className="px-2 text-center" title="出勤する">○</th>
                <th className="px-2 text-center" title="どちらでもよい">△</th>
                <th className="px-2 text-center" title="休む">×</th>
                <th className="px-2 text-center" title="相談したい">💬</th>
                <th className="px-2 text-left">未回答</th>
                <th className="px-2 text-center">午前／午後</th>
                <th className="px-2 text-center">記録</th>
                <th className="px-2 text-center">立ち会い</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 && (
                <tr>
                  <td colSpan={11} className="px-3 py-6 text-center text-[#5F6B64]">
                    {showPast ? "すんだ休診日はありません" : "これからの休診日はありません。下の「Googleカレンダーから取り込む」で入れられます"}
                  </td>
                </tr>
              )}
              {rows.map((x) => {
                const m = membersOf(x, d.roster, d.plan.config);
                const c = { yes: 0, either: 0, no: 0, consult: 0 } as Record<string, number>;
                for (const p of m) if (x.wishes[p.id]) c[x.wishes[p.id].choice]++;
                const none = m.filter((p) => !x.wishes[p.id]);
                const hc = headcount(x, m);
                const work = Object.keys({ ...x.final, ...x.wishes }).filter((id) => finalOf(x, id)?.status === "work");
                const rec = work.filter((id) => x.records[id]).length;
                const st = stageOf(x, today);
                const open = openId === x.id;
                const changes = Object.values(x.wishes).filter((w) => w.change?.status === "open").length;
                return (
                  <FragmentRow key={x.id}>
                    <tr onClick={() => setOpenId(open ? "" : x.id)} className={`cursor-pointer border-t border-[#EFEBE4] hover:bg-[#FAFAF7] ${open ? "bg-[#F7FAF6]" : ""}`}>
                      <td className="px-3 py-2 font-semibold text-[#2F3A34]">
                        {open ? "▼ " : "▶ "}
                        {dayLabel(x.date)}
                        <span className="ml-1 text-xs font-normal text-[#5F6B64]">{x.kind === "work" ? "作業日" : x.reason}</span>
                      </td>
                      <td className="px-2">
                        <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${STAGE_LABEL[st].cls}`}>{STAGE_LABEL[st].text}</span>
                        {changes > 0 && <span className="ml-1 rounded-full bg-[#FDF3E4] px-2 py-0.5 text-xs text-[#8A5A1F]">変更{changes}</span>}
                      </td>
                      <td className="px-2 text-xs text-[#4F5A54]">{dayLabel(deadlineOf(x))}</td>
                      <td className="px-2 text-center font-semibold text-[#3F5442]">{c.yes}</td>
                      <td className="px-2 text-center">{c.either}</td>
                      <td className="px-2 text-center">{c.no}</td>
                      <td className="px-2 text-center">{c.consult}</td>
                      <td className={`px-2 text-xs ${none.length && !x.decided && x.date >= today ? "font-semibold text-[#A9443C]" : "text-[#5F6B64]"}`} title={none.map((p) => p.name).join("・")}>
                        {none.length ? `${none.length}人` : "0"}
                        {none.length > 0 && none.length <= 3 && x.date >= today && `（${none.map((p) => p.name).join("・")}）`}
                      </td>
                      <td className="px-2 text-center">
                        {hc.am}／{hc.pm}
                      </td>
                      <td className="px-2 text-center">{x.date <= today ? `${rec}/${work.length}` : "—"}</td>
                      <td className={`px-2 text-center ${x.jobs.some((j) => !j.leadId && !j.done) ? "font-semibold text-[#A9443C]" : ""}`}>{x.jobs.length ? `${x.jobs.filter((j) => j.leadId).length}/${x.jobs.length}` : "—"}</td>
                    </tr>
                    {open && (
                      <tr>
                        <td colSpan={11} className="bg-[#FBFAF7] px-3 py-3">
                          <DayCard d={x} data={d} onSaved={onSaved} open admin />
                        </td>
                      </tr>
                    )}
                  </FragmentRow>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <details className="rounded-xl border border-[#E3DED6] bg-white p-3">
        <summary className="min-h-[40px] cursor-pointer text-sm font-semibold text-[#2F3A34]">📅 Googleカレンダーから取り込む・休診日を足す／直す</summary>
        <div className="mt-2 space-y-3">
          <GoogleCandidates run={run} />
          <DaysEditor data={d} run={run} />
        </div>
      </details>
      {d.canManage && (
        <details className="rounded-xl border border-[#E3DED6] bg-white p-3">
          <summary className="min-h-[40px] cursor-pointer text-sm font-semibold text-[#2F3A34]">👥 担当とメンバー（勤務曜日・対象外）</summary>
          <div className="mt-2">
            <Settings data={d} run={run} />
          </div>
        </details>
      )}
      {d.canManage && (
        <details className="rounded-xl border border-[#E3DED6] bg-white p-3">
          <summary className="min-h-[40px] cursor-pointer text-sm font-semibold text-[#2F3A34]">📦 データ移行・バックアップ（今の休診日アプリから）</summary>
          <div className="mt-2">
            <ImportBox data={d} onSaved={onSaved} />
          </div>
        </details>
      )}
    </div>
  );
}

function FragmentRow({ children }: { children: ReactNode }) {
  return <>{children}</>;
}

// 第165便→第166便: 取り込みで名前が合わなかった人（名簿外xxxx）を、名簿の本人に付け替える → 本人の記録・ポートフォリオに入る
// 付け替える前に、その人の記録（日付・目的・ふりかえり）を全部見せて、本人のものだと確かめてから押す
function UnknownPeople({ data, run }: { data: KyData; run: Run }) {
  const ids = useMemo(() => unknownPeople(data.plan, new Set(data.roster.map((p) => p.id))), [data]);
  const [pick, setPick] = useState<Record<string, string>>({});
  const [ok, setOk] = useState<Record<string, boolean>>({});
  if (ids.length === 0) return null;
  const daysOf = (id: string) => data.plan.days.filter((d) => d.wishes[id] || d.final[id] || d.records[id] || d.training.includes(id));
  const CH: Record<string, string> = { yes: "○ 出勤したい", maybe: "△ 調整できる", no: "× お休み", note: "💬 相談" };
  return (
    <section className="rounded-xl border border-amber-300 bg-amber-50 p-3 space-y-2" data-kyushin-unknown>
      <p className="text-sm font-semibold text-amber-900">👤 名簿にいない人の記録があります（取り込みで名前が合わなかった人）</p>
      <p className="text-xs text-amber-900">下の記録を読んで、だれのものかを確かめてから付け替えてください。付け替えると、その人の希望・出勤・記録・引継ぎになり、本人のポートフォリオにも出ます。</p>
      {ids.map((id) => {
        const days = daysOf(id);
        const to = data.roster.find((p) => p.id === pick[id]);
        return (
          <div key={id} className="space-y-2 rounded-lg bg-white px-3 py-2">
            <p className="text-sm font-medium text-[#2F3A34]">
              {id.slice(2)} <span className="text-xs font-normal text-[#5F6B64]">（{days.length}日分の記録）</span>
            </p>
            <ul className="max-h-60 space-y-1 overflow-y-auto rounded-md border border-[#EFEBE4] p-2 text-xs text-[#38443E]">
              {days.map((d) => {
                const w = d.wishes[id];
                const f = d.final[id];
                const r = d.records[id];
                return (
                  <li key={d.id} className="border-b border-[#F4F2EE] pb-1 last:border-0">
                    <b>{dayLabel(d.date)}</b> {d.reason}
                    {w && ` ／ 希望：${CH[w.choice] ?? w.choice}${w.purpose ? `「${w.purpose}」` : ""}`}
                    {f && ` ／ 確定：${f.status === "work" ? "出勤" : "お休み"}`}
                    {d.training.includes(id) && " ／ 研修などで不在"}
                    {r && (
                      <span className="block text-[#5F6B64]">
                        記録：{r.purpose && `目的「${r.purpose}」 `}
                        {r.review && `ふりかえり「${r.review.slice(0, 80)}${r.review.length > 80 ? "…" : ""}」`}
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
            <div className="flex flex-wrap items-center gap-2">
              <span aria-hidden="true">→</span>
              <select
                aria-label={`${id.slice(2)} はだれか`}
                className="min-h-[44px] rounded-lg border border-[#DDD6CB] bg-white px-2 text-sm"
                value={pick[id] ?? ""}
                onChange={(e) => {
                  setPick({ ...pick, [id]: e.target.value });
                  setOk({ ...ok, [id]: false });
                }}
              >
                <option value="">だれの記録か選ぶ</option>
                {data.roster.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                    {p.away ? `（${p.away}）` : ""}
                  </option>
                ))}
              </select>
            </div>
            {to && (
              <label className="flex min-h-[44px] items-center gap-2 text-sm text-[#2F3A34]">
                <input type="checkbox" className="h-5 w-5" checked={!!ok[id]} onChange={(e) => setOk({ ...ok, [id]: e.target.checked })} />
                上の{days.length}日分が、すべて{to.name}さんの記録だと確かめました
              </label>
            )}
            <button
              type="button"
              disabled={!to || !ok[id]}
              onClick={() => to && void run({ action: "remapPerson", from: id, to: to.id }, `✓ ${to.name}さんの記録に付け替えました（付け替える前の控えを保存しました）`)}
              className="min-h-[44px] rounded-lg bg-[#3F5442] px-4 text-sm font-semibold text-white disabled:opacity-50"
            >
              付け替える
            </button>
          </div>
        );
      })}
    </section>
  );
}
