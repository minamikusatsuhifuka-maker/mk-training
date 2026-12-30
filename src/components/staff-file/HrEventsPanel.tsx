"use client";

// 第12便: 📑 人事手続き（引っ越し・結婚・産休など）と書類の提出状況 — ポートフォリオ👤基本情報。管理者だけ（404なら出さない）
import { useCallback, useEffect, useState } from "react";
import { HR_EVENT_KINDS, HR_MILESTONES, autoMaternityDates, effectivePeriods, fillMaternityDates, recalcFromBirth, hrEventLabel, hrPeriodNow, pendingDocCount, type HrDoc, type HrEvent, type HrEventKind } from "@/lib/staff-file";

const today = () => new Date(Date.now() + 9 * 3600_000).toISOString().slice(0, 10);

export function HrEventsPanel({ userId }: { userId: string }) {
  const [list, setList] = useState<HrEvent[] | null>(null);
  const [hidden, setHidden] = useState(false);
  const [adding, setAdding] = useState<HrEventKind | "">("");
  const [msg, setMsg] = useState("");

  const load = useCallback(async () => {
    const r = await fetch(`/api/staff-file/hr-events?user=${encodeURIComponent(userId)}`, { cache: "no-store" });
    if (r.status === 404) {
      setHidden(true);
      return;
    }
    const j = (await r.json().catch(() => null)) as { events?: HrEvent[] } | null;
    setList(j?.events ?? []);
  }, [userId]);

  useEffect(() => {
    const t = setTimeout(() => void load(), 0);
    return () => clearTimeout(t);
  }, [load]);

  if (hidden) return null;

  const save = async (ev: Partial<HrEvent> & { kind: HrEventKind }) => {
    setMsg("");
    const r = await fetch("/api/staff-file/hr-events", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId, ...ev }),
    });
    if (!r.ok) {
      const j = (await r.json().catch(() => null)) as { error?: string } | null;
      setMsg(j?.error ?? "保存に失敗しました");
      return false;
    }
    setMsg("✅ 保存しました");
    void load();
    return true;
  };

  const add = async (kind: HrEventKind) => {
    const docs: HrDoc[] = (HR_EVENT_KINDS.find((k) => k.kind === kind)?.docs ?? []).map((name) => ({
      name,
      submitted: false,
      submittedOn: "",
    }));
    if (await save({ kind, date: today(), periods: {}, note: "", docs })) setAdding("");
  };

  const remove = async (e: HrEvent) => {
    if (!confirm(`「${hrEventLabel(e.kind)}」の記録を削除しますか？`)) return;
    const r = await fetch(`/api/staff-file/hr-events?id=${encodeURIComponent(e.id)}`, { method: "DELETE" });
    if (r.ok) void load();
  };

  const pendingTotal = (list ?? []).reduce((n, e) => n + pendingDocCount(e), 0);

  return (
    <section className="rounded-xl border border-gray-200 bg-white p-4 space-y-3" data-hr-events>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-medium text-gray-900">
          📑 人事手続き・書類の提出状況
          {pendingTotal > 0 && (
            <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] text-amber-900">未提出 {pendingTotal}</span>
          )}
        </h2>
        <span className="flex items-center gap-2">
          <select
            value={adding}
            onChange={(e) => setAdding(e.target.value as HrEventKind | "")}
            className="rounded-md border border-gray-300 px-2 text-sm min-h-[40px]"
            aria-label="手続きの種類"
          >
            <option value="">＋ 手続きを追加（種類を選ぶ）</option>
            {HR_EVENT_KINDS.map((k) => (
              <option key={k.kind} value={k.kind}>
                {k.label}
              </option>
            ))}
          </select>
          {adding && (
            <button
              type="button"
              onClick={() => void add(adding)}
              className="rounded-md bg-teal-600 px-3 text-sm text-white hover:bg-teal-700 min-h-[40px]"
            >
              追加
            </button>
          )}
        </span>
      </div>
      <p className="text-[11px] text-gray-500">
        種類を選ぶと、ふつう必要な書類がチェックリストで入ります（足す・消すもできます）。
        入職日・在籍区分などの<strong>日付や状態</strong>は上の「👤 基本情報・連絡先」の「✏️ 編集する」で、ここは<strong>書類の提出状況</strong>を記録します。本人には見えません。
      </p>
      {msg && <p className="text-xs text-teal-800">{msg}</p>}
      {list === null ? (
        <p className="text-xs text-gray-500">読み込み中…</p>
      ) : list.length === 0 ? (
        <p className="text-xs text-gray-500">まだ記録はありません。</p>
      ) : (
        <ul className="space-y-2">
          {list.map((e) => (
            <HrEventItem key={e.id + e.updatedAt} ev={e} onSave={save} onDelete={() => void remove(e)} />
          ))}
        </ul>
      )}
    </section>
  );
}

function HrEventItem({
  ev,
  onSave,
  onDelete,
}: {
  ev: HrEvent;
  onSave: (e: HrEvent) => Promise<boolean>;
  onDelete: () => void;
}) {
  // 第163便: 予定日があって予定が空いているときは、開いた時点で仮の予定を入れて見せる（「💾 仮の日程を登録」で保存）
  const [d, setD] = useState<HrEvent>(() => (ev.kind === "maternity" && ev.periods.dueDate ? { ...ev, periods: fillMaternityDates(ev.periods), date: ev.periods.prenatalStart || ev.date } : ev));
  const [newDoc, setNewDoc] = useState("");
  const dirty = JSON.stringify(d) !== JSON.stringify(ev);
  const pending = pendingDocCount(d);
  const saveLabel = ev.kind === "maternity" && HR_MILESTONES.maternity!.some((m) => !ev.periods[m.plan] && d.periods[m.plan]) ? "💾 仮の日程を登録" : "💾 保存";
  // 第162便→第163便: 保存のとき、空いている予定を埋め、上の「休業の始まり」を産前休業の開始（実績があれば実績）にそろえる
  const save = () => {
    if (d.kind === "maternity") {
      const periods = fillMaternityDates(d.periods);
      void onSave({ ...d, periods, date: effectivePeriods("maternity", periods).prenatalStart || d.date });
    } else if (d.kind === "leave") void onSave({ ...d, date: effectivePeriods("leave", d.periods).start || d.date });
    else void onSave(d);
  };
  return (
    <li className="rounded-lg border border-gray-200 p-3 space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm font-medium text-gray-900">{hrEventLabel(d.kind)}</span>
        {/* 第115便: この日付が何かを書く。産休・育休は「休業の始まり」（産前休業の開始と自動でそろう）、休職は「休職の始まり」 */}
        <span className="text-[11px] text-gray-600">{d.kind === "maternity" ? "休業の始まり" : d.kind === "leave" ? "休職の始まり" : "日付"}</span>
        <input
          type="date"
          value={d.date}
          onChange={(x) => setD({ ...d, date: x.target.value })}
          className="rounded-md border border-gray-300 px-2 text-sm min-h-[36px]"
          aria-label="日付"
        />
        {pending === 0 ? (
          <span className="rounded-full bg-teal-50 px-2 py-0.5 text-[11px] text-teal-800">✅ 書類そろい</span>
        ) : (
          <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] text-amber-900">未提出 {pending}</span>
        )}
        <button type="button" onClick={onDelete} className="ml-auto text-xs text-gray-500 hover:text-red-600 min-h-[32px]">
          削除
        </button>
      </div>
      {/* 第68便: 産休・育休・休職の期間（大手企業の人事台帳と同じ項目） */}
      {/* 第163便: 予定（仮）と実績を分けて入れる。判定は「実績があれば実績、なければ予定」 */}
      {HR_MILESTONES[d.kind] && (
        <div className="rounded-md bg-gray-50 p-2 space-y-2" data-hr-periods>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-gray-700">期間</span>
            {hrPeriodNow(d, today()) && <span className="rounded-full bg-violet-50 px-2 py-0.5 text-[11px] text-violet-900">いま：{hrPeriodNow(d, today())}</span>}
            {d.kind === "maternity" && (
              <span className="ml-auto flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setD({ ...d, periods: fillMaternityDates(d.periods) })}
                  className="rounded-full border border-gray-300 bg-white px-3 text-[11px] text-gray-700 min-h-[36px]"
                >
                  📅 予定日から空いている予定を計算
                </button>
                {d.periods.birthDate && (
                  <button
                    type="button"
                    onClick={() => setD({ ...d, periods: recalcFromBirth(d.periods) })}
                    className="rounded-full border border-pink-300 bg-white px-3 text-[11px] text-pink-800 min-h-[36px]"
                  >
                    🔁 出産日で予定を計算し直す
                  </button>
                )}
              </span>
            )}
          </div>
          <div className="text-xs text-gray-700">
            <div className="hidden sm:grid sm:grid-cols-[8.5rem_1fr_1fr] gap-2 pb-1 text-[11px] text-gray-500">
              <span />
              <span>予定（仮・手で直せます）</span>
              <span>実績（確定したら）</span>
            </div>
            {HR_MILESTONES[d.kind]!.map((m) => (
              <div key={m.plan} className="grid grid-cols-2 sm:grid-cols-[8.5rem_1fr_1fr] items-center gap-x-2 gap-y-1 py-1">
                <span className="col-span-2 sm:col-span-1 font-medium sm:font-normal">{m.label}</span>
                {[m.plan, m.actual].map((key, col) => (
                  <label key={key} className="block min-w-0">
                    <span className="sm:hidden block text-[10px] text-gray-500">{col === 0 ? "予定（仮）" : "実績"}</span>
                    <input
                      type="date"
                      aria-label={`${m.label}（${col === 0 ? "予定" : "実績"}）`}
                      value={d.periods[key] ?? ""}
                      onChange={(x) => {
                        const next = { ...d.periods, [key]: x.target.value };
                        if (!x.target.value) delete next[key];
                        // 予定日を入れる／変えると、ほかの予定が自動で入る（手で直した予定はそのまま）。出産日は「計算し直す」で
                        const periods = d.kind === "maternity" && key === "dueDate" ? autoMaternityDates(d.periods, next) : next;
                        const eff = effectivePeriods(d.kind, periods);
                        // 上の「休業の始まり」も、産前休業の開始（休職は休職の開始）に自動でそろえる
                        const start = d.kind === "maternity" ? eff.prenatalStart : d.kind === "leave" ? eff.start : "";
                        setD({ ...d, periods, date: start || d.date });
                      }}
                      className={`w-full rounded-md border px-2 text-sm min-h-[44px] ${col === 1 && d.periods[key] ? "border-teal-400 bg-teal-50" : "border-gray-300 bg-white"}`}
                    />
                  </label>
                ))}
              </div>
            ))}
          </div>
          {d.kind === "maternity" && <MaternityFlow periods={d.periods} />}
          {dirty && (
            <button type="button" onClick={save} className="rounded-md bg-teal-600 px-4 text-sm text-white hover:bg-teal-700 min-h-[44px]">
              {saveLabel}
            </button>
          )}
          {d.kind === "leave" && (
            <p className="rounded-md border border-pink-100 bg-pink-50 px-2 py-1.5 text-xs text-pink-900">
              休職の期間中は、休診日の出勤希望・日報・朝礼の当番・タスクの担当の候補・お知らせの出欠・1on1の知らせの対象から自動で外れます（未回答・未提出にも数えません）。復職日（実績があれば実績）から対象に戻ります。
            </p>
          )}
          {d.kind === "maternity" && (
            <p className="text-[10px] text-gray-500">出産予定日を入れると、予定（産前休業の開始・産後休業の終わり・育休・復職）が法律の目安で仮に入ります（産前6週・産後8週・子が1歳になる前日まで）。予定は手で直せます。出産日（実績）を入れたら「🔁 出産日で予定を計算し直す」。休み・復職が確定したら実績の欄に入れてください（実績があれば実績で判定します）。実際の日付は、本人の申出と書類で確かめてください。</p>
          )}
        </div>
      )}
      <ul className="space-y-1">
        {d.docs.map((doc, i) => (
          <li key={i} className="flex flex-wrap items-center gap-2 text-sm">
            <label className="flex items-center gap-2 min-h-[36px]">
              <input
                type="checkbox"
                checked={doc.submitted}
                onChange={(x) => {
                  const docs = [...d.docs];
                  docs[i] = {
                    ...doc,
                    submitted: x.target.checked,
                    submittedOn: x.target.checked ? doc.submittedOn || today() : "",
                  };
                  setD({ ...d, docs });
                }}
              />
              <span className={doc.submitted ? "text-gray-500 line-through" : "text-gray-900"}>{doc.name}</span>
            </label>
            {doc.submitted && <span className="text-[11px] text-gray-500">提出 {doc.submittedOn.replaceAll("-", "/")}</span>}
            <button
              type="button"
              onClick={() => setD({ ...d, docs: d.docs.filter((_, j) => j !== i) })}
              className="text-[11px] text-gray-400 hover:text-red-600"
              aria-label={`${doc.name}を外す`}
            >
              ✕
            </button>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-2">
        <input
          value={newDoc}
          onChange={(x) => setNewDoc(x.target.value)}
          placeholder="書類を足す（例：住民票）"
          className="flex-1 min-w-[10rem] rounded-md border border-gray-300 px-2 text-sm min-h-[36px]"
        />
        <button
          type="button"
          onClick={() => {
            if (!newDoc.trim()) return;
            setD({ ...d, docs: [...d.docs, { name: newDoc.trim(), submitted: false, submittedOn: "" }] });
            setNewDoc("");
          }}
          className="rounded-md border border-gray-300 px-3 text-xs min-h-[36px]"
        >
          ＋ 書類
        </button>
      </div>
      <textarea
        value={d.note}
        onChange={(x) => setD({ ...d, note: x.target.value })}
        rows={2}
        placeholder="メモ（新しい住所は📇連絡先で更新してください）"
        className="w-full rounded-md border border-gray-300 p-2 text-sm"
      />
      {dirty && (
        <button
          type="button"
          onClick={save}
          className="rounded-md bg-teal-600 px-4 text-sm text-white hover:bg-teal-700 min-h-[40px]"
        >
          {saveLabel}
        </button>
      )}
    </li>
  );
}

// 第162便: 産休・育休の「これからの流れ」— 空いている日は予定日・出産日から法律の目安で補って見せる（保存すると欄にも入る）
function MaternityFlow({ periods }: { periods: Record<string, string> }) {
  const p = effectivePeriods("maternity", fillMaternityDates(periods));
  if (!p.dueDate && !p.birthDate && !p.prenatalStart) return null;
  const tag = (actualKey: string) => (periods[actualKey] ? "（実績）" : "（予定）");
  const md = (v?: string) => (v ? v.replaceAll("-", "/") : "—");
  const birth = p.birthDate || p.dueDate;
  const t = today();
  const rows: { label: string; from?: string; to?: string; cur: boolean }[] = [
    { label: `🤰 産前休業${tag("prenatalStartActual")}`, from: p.prenatalStart, to: birth, cur: !!p.prenatalStart && p.prenatalStart <= t && t <= (birth || "9999") },
    { label: `👶 産後休業${periods.birthDate ? "（出産日から）" : "（予定日から）"}`, from: birth ? nextDay(birth) : "", to: p.postnatalEnd, cur: !!birth && nextDay(birth) <= t && t <= (p.postnatalEnd || "") },
    { label: `🍼 育児休業${tag("childcareStartActual")}`, from: p.childcareStart, to: p.childcareEnd, cur: !!p.childcareStart && p.childcareStart <= t && t <= (p.childcareEnd || "") },
    { label: `🌱 復職${tag("returnDateActual")}`, from: p.returnDate, cur: !!p.returnDate && t >= p.returnDate },
  ];
  const guessed = ["postnatalEnd", "childcareStart", "childcareEnd", "returnDate"].some((k) => !periods[k] && p[k]);
  return (
    <div className="rounded-md border border-pink-100 bg-pink-50 px-2 py-2 text-xs text-pink-900 space-y-1" data-maternity-flow>
      <p className="font-semibold">これからの流れ（自動で切り替わります）</p>
      <ul className="space-y-0.5">
        {rows.map((r) => (
          <li key={r.label} className={r.cur ? "font-semibold" : ""}>
            {r.label}：{md(r.from)}{r.to !== undefined ? ` 〜 ${md(r.to)}` : " から"}
            {r.cur && " ← いま"}
          </li>
        ))}
      </ul>
      <p>
        産前休業の開始から復職の前日までは、休診日の出勤希望・日報・朝礼の当番・タスクの担当の候補・お知らせの出欠・1on1の知らせの対象から自動で外れます（未回答・未提出にも数えません）。名簿・過去の記録・ポートフォリオはそのままです。
      </p>
      {guessed && <p className="text-pink-800">※ 空いている予定は予定日から計算した目安です。</p>}
    </div>
  );
}

function nextDay(ymd: string): string {
  const d = new Date(`${ymd}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}
