"use client";

// 第12便: 📑 人事手続き（引っ越し・結婚・産休など）と書類の提出状況 — ポートフォリオ👤基本情報。管理者だけ（404なら出さない）
import { useCallback, useEffect, useState } from "react";
import { HR_EVENT_KINDS, HR_PERIOD_FIELDS, autoMaternityDates, fillMaternityDates, hrEventLabel, hrPeriodNow, pendingDocCount, type HrDoc, type HrEvent, type HrEventKind } from "@/lib/staff-file";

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
  const [d, setD] = useState<HrEvent>(ev);
  const [newDoc, setNewDoc] = useState("");
  const dirty = JSON.stringify(d) !== JSON.stringify(ev);
  const pending = pendingDocCount(d);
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
      {HR_PERIOD_FIELDS[d.kind] && (
        <div className="rounded-md bg-gray-50 p-2 space-y-2" data-hr-periods>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-gray-700">期間</span>
            {hrPeriodNow(d, today()) && <span className="rounded-full bg-violet-50 px-2 py-0.5 text-[11px] text-violet-900">いま：{hrPeriodNow(d, today())}</span>}
            {d.kind === "maternity" && (
              <button
                type="button"
                onClick={() => setD({ ...d, periods: fillMaternityDates(d.periods) })}
                className="ml-auto rounded-full border border-gray-300 bg-white px-3 text-[11px] text-gray-700 min-h-[32px]"
              >
                📅 予定日・出産日から空いている日を計算
              </button>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {HR_PERIOD_FIELDS[d.kind]!.map((f) => (
              <label key={f.key} className="flex items-center justify-between gap-2 text-xs text-gray-700">
                {f.label}
                <input
                  type="date"
                  value={d.periods[f.key] ?? ""}
                  onChange={(x) => {
                    const next = { ...d.periods, [f.key]: x.target.value };
                    // 第114便: 予定日・出産日を入れる／変えると、産前・産後・育休・復職の日が自動で入る（手で直した日はそのまま）
                    const periods = d.kind === "maternity" && (f.key === "dueDate" || f.key === "birthDate") ? autoMaternityDates(d.periods, next) : next;
                    // 第115便: 上の「休業の始まり」も、産前休業の開始（休職は休職の開始）に自動でそろえる
                    const start = d.kind === "maternity" ? periods.prenatalStart : d.kind === "leave" ? periods.start : "";
                    setD({ ...d, periods, date: start || d.date });
                  }}
                  className="rounded-md border border-gray-300 bg-white px-2 text-sm min-h-[36px]"
                />
              </label>
            ))}
          </div>
          {d.kind === "maternity" && <MaternityFlow periods={d.periods} />}
          {d.kind === "leave" && (
            <p className="rounded-md border border-pink-100 bg-pink-50 px-2 py-1.5 text-xs text-pink-900">
              休職の期間中は、休診日の出勤希望・日報・朝礼の当番・タスクの担当の候補・お知らせの出欠・1on1の知らせの対象から自動で外れます（未回答・未提出にも数えません）。復職日を入れると、その日から対象に戻ります。
            </p>
          )}
          {d.kind === "maternity" && (
            <p className="text-[10px] text-gray-500">出産予定日を入れると、出産日以外の日（産前休業の開始・産後休業の終わり・育休・復職）が予定日で仮に入ります。出産日を入れると、出産日で計算し直します（手で直した日はそのまま）。産前休業の開始日になると、スタッフ一覧などの在籍が自動で「産休・育休中」に変わります。計算は法律の目安です（産前6週・産後8週・子が1歳になる前日まで）。実際の日付は、本人の申出と書類で確かめてください。</p>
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
          onClick={() => {
            // 第162便: 保存のとき、空いている日（産後・育休・復職）を予定日・出産日から埋め、上の「休業の始まり」を産前休業の開始にそろえる
            if (d.kind === "maternity") {
              const periods = fillMaternityDates(d.periods);
              void onSave({ ...d, periods, date: periods.prenatalStart || d.date });
            } else if (d.kind === "leave") void onSave({ ...d, date: d.periods.start || d.date });
            else void onSave(d);
          }}
          className="rounded-md bg-teal-600 px-4 text-sm text-white hover:bg-teal-700 min-h-[40px]"
        >
          💾 保存
        </button>
      )}
    </li>
  );
}

// 第162便: 産休・育休の「これからの流れ」— 空いている日は予定日・出産日から法律の目安で補って見せる（保存すると欄にも入る）
function MaternityFlow({ periods }: { periods: Record<string, string> }) {
  const p = fillMaternityDates(periods);
  if (!p.dueDate && !p.birthDate && !p.prenatalStart) return null;
  const md = (v?: string) => (v ? v.replaceAll("-", "/") : "—");
  const birth = p.birthDate || p.dueDate;
  const t = today();
  const rows: { label: string; from?: string; to?: string; cur: boolean }[] = [
    { label: "🤰 産前休業", from: p.prenatalStart, to: birth, cur: !!p.prenatalStart && p.prenatalStart <= t && t <= (birth || "9999") },
    { label: "👶 産後休業", from: birth ? nextDay(birth) : "", to: p.postnatalEnd, cur: !!birth && nextDay(birth) <= t && t <= (p.postnatalEnd || "") },
    { label: "🍼 育児休業", from: p.childcareStart, to: p.childcareEnd, cur: !!p.childcareStart && p.childcareStart <= t && t <= (p.childcareEnd || "") },
    { label: "🌱 復職", from: p.returnDate, cur: !!p.returnDate && t >= p.returnDate },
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
      {guessed && <p className="text-pink-800">※ 空いている日は予定日から計算した目安です。「💾 保存」で欄にも入ります。出産日・育休の終わりが決まったら直してください。</p>}
    </div>
  );
}

function nextDay(ymd: string): string {
  const d = new Date(`${ymd}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}
