"use client";

// 第122便: 📝 休暇の申請 — 入口はここ1つ。出す → 管理者が承認すると確定（通知が届く）
//   物品の発注は「🔍物品検索」アプリ、立替・経費はLINEから（別のアプリ。ここでは案内だけ）
import { useCallback, useEffect, useState } from "react";
import NavPageHeader from "@/components/NavPageHeader";
import { FormActions } from "@/components/ui/form-actions";
import { LEAVE_KINDS, LEAVE_REASON_MAX, LEAVE_SPANS, LEAVE_STATUS_LABEL, leaveKindLabel, leaveWhen, type LeaveKind, type LeaveRequest, type LeaveSpan } from "@/lib/leave-requests";

type Draft = { id?: string; kind: LeaveKind; span: LeaveSpan; start: string; end: string; reason: string };
const today = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Tokyo" });
const BADGE: Record<string, string> = {
  pending: "bg-amber-50 text-amber-800 border-amber-200",
  approved: "bg-emerald-50 text-emerald-800 border-emerald-200",
  returned: "bg-rose-50 text-rose-800 border-rose-200",
  cancelled: "bg-gray-100 text-gray-600 border-gray-200",
};

export default function RequestsPage() {
  const [list, setList] = useState<LeaveRequest[] | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  const load = useCallback(async () => {
    const r = await fetch("/api/leave-requests", { cache: "no-store" });
    const j = (await r.json().catch(() => null)) as { requests?: LeaveRequest[] } | null;
    setList(j?.requests ?? []);
  }, []);
  useEffect(() => {
    const t = setTimeout(() => void load(), 0);
    return () => clearTimeout(t);
  }, [load]);

  const save = async () => {
    if (!draft?.start) return setErr("休む日を入れてください");
    setBusy(true);
    setErr("");
    const r = await fetch("/api/leave-requests", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(draft) });
    const j = (await r.json().catch(() => null)) as { error?: string } | null;
    setBusy(false);
    if (!r.ok) return setErr(j?.error ?? "出せませんでした");
    setDraft(null);
    setMsg("📝 申請を出しました。管理者が承認すると通知が届きます");
    void load();
  };

  const withdraw = async (l: LeaveRequest) => {
    if (!confirm(`${leaveWhen(l)} の申請を取り下げますか？`)) return;
    const r = await fetch(`/api/leave-requests?id=${encodeURIComponent(l.id)}`, { method: "DELETE" });
    const j = (await r.json().catch(() => null)) as { error?: string } | null;
    if (!r.ok) return setErr(j?.error ?? "取り下げられませんでした");
    setMsg("取り下げました");
    void load();
  };

  const upcoming = (list ?? []).filter((l) => l.status !== "cancelled" && l.end >= today());
  const past = (list ?? []).filter((l) => l.status === "cancelled" || l.end < today());

  return (
    <div className="p-4 md:p-8 max-w-3xl mx-auto space-y-5">
      <NavPageHeader navKey="/requests" title="📝 休暇の申請" description="出すと管理者に届き、承認されると確定します" />
      {msg && <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-900">{msg}</p>}
      {err && <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-900">{err}</p>}

      {draft ? (
        <section className="rounded-xl border border-teal-200 bg-teal-50/40 p-4 space-y-3">
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="休みの種類">
            {LEAVE_KINDS.map((k) => (
              <button key={k.value} type="button" role="radio" aria-checked={draft.kind === k.value} onClick={() => setDraft((d) => d && { ...d, kind: k.value })} className={`min-h-[44px] rounded-full border px-4 text-sm ${draft.kind === k.value ? "border-teal-600 bg-teal-600 text-white" : "border-gray-300 bg-white"}`}>
                {k.icon} {k.label}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="休む長さ">
            {LEAVE_SPANS.map((k) => (
              <button key={k.value} type="button" role="radio" aria-checked={draft.span === k.value} onClick={() => setDraft((d) => d && { ...d, span: k.value })} className={`min-h-[44px] rounded-full border px-4 text-sm ${draft.span === k.value ? "border-teal-600 bg-teal-50 text-teal-900 font-semibold" : "border-gray-300 bg-white"}`}>
                {k.label}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <label className="text-xs text-gray-700">
              {draft.span === "full" ? "休む日（はじめ）" : "休む日"}
              <input type="date" value={draft.start} onChange={(e) => setDraft((d) => d && { ...d, start: e.target.value, end: d.end && d.end >= e.target.value ? d.end : e.target.value })} className="mt-0.5 w-full rounded-md border border-gray-300 bg-white px-2 text-sm min-h-[44px]" />
            </label>
            {draft.span === "full" && (
              <label className="text-xs text-gray-700">
                おわり（1日だけなら同じ日）
                <input type="date" value={draft.end} min={draft.start} onChange={(e) => setDraft((d) => d && { ...d, end: e.target.value })} className="mt-0.5 w-full rounded-md border border-gray-300 bg-white px-2 text-sm min-h-[44px]" />
              </label>
            )}
          </div>
          <label className="block text-xs text-gray-700">
            ひとこと（任意。管理者だけが見ます）
            <input value={draft.reason} maxLength={LEAVE_REASON_MAX} onChange={(e) => setDraft((d) => d && { ...d, reason: e.target.value })} className="mt-0.5 w-full rounded-md border border-gray-300 bg-white px-3 text-sm min-h-[44px]" />
          </label>
          <FormActions onCancel={() => setDraft(null)} onSave={() => void save()} saving={busy} saveLabel={draft.id ? "直して出す" : "申請を出す"} />
        </section>
      ) : (
        <button type="button" onClick={() => setDraft({ kind: "paid", span: "full", start: "", end: "", reason: "" })} className="min-h-[48px] w-full rounded-xl bg-teal-600 px-4 text-base font-semibold text-white hover:bg-teal-700 sm:w-auto">
          ＋ 休暇を申請する
        </button>
      )}

      <section className="space-y-2">
        <h2 className="text-sm font-semibold text-gray-900">これからの休み・申請中</h2>
        {list === null ? (
          <p className="text-sm text-gray-500">読み込み中…</p>
        ) : upcoming.length === 0 ? (
          <p className="text-sm text-gray-500">まだありません。</p>
        ) : (
          <ul className="space-y-2">
            {upcoming.map((l) => (
              <li key={l.id} className="rounded-xl border border-gray-200 bg-white px-3 py-2.5">
                <p className="text-sm font-medium text-gray-900">
                  {leaveWhen(l)} ・ {leaveKindLabel(l.kind)}
                  <span className={`ml-2 rounded-full border px-1.5 py-0.5 text-[10px] ${BADGE[l.status]}`}>{LEAVE_STATUS_LABEL[l.status]}</span>
                </p>
                {l.status === "returned" && <p className="mt-1 text-xs text-rose-800">差し戻し：{l.note}</p>}
                {l.status === "approved" && l.decidedByName && <p className="mt-1 text-[11px] text-emerald-800">✓ {l.decidedByName}さんが承認</p>}
                {l.status !== "approved" && (
                  <div className="mt-2 flex gap-2">
                    <button type="button" onClick={() => setDraft({ id: l.id, kind: l.kind, span: l.span, start: l.start, end: l.end, reason: l.reason })} className="min-h-[44px] rounded-full border border-gray-300 px-4 text-xs">
                      ✏️ 直す
                    </button>
                    <button type="button" onClick={() => void withdraw(l)} className="min-h-[44px] rounded-full border border-gray-300 px-4 text-xs text-gray-600">
                      取り下げる
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      {past.length > 0 && (
        <details className="rounded-xl border border-gray-200 bg-white p-3">
          <summary className="cursor-pointer text-sm text-gray-700 min-h-[36px] flex items-center">これまでの申請（{past.length}件）</summary>
          <ul className="mt-2 space-y-1 text-sm">
            {past.map((l) => (
              <li key={l.id} className="text-gray-700">
                {leaveWhen(l)} ・ {leaveKindLabel(l.kind)} <span className="text-xs text-gray-500">（{LEAVE_STATUS_LABEL[l.status]}）</span>
              </li>
            ))}
          </ul>
        </details>
      )}

      <section className="rounded-xl border border-gray-200 bg-gray-50 p-3 text-xs text-gray-700 space-y-1">
        <p className="font-semibold">ほかの申請は、それぞれのアプリで</p>
        <p>📦 物品の発注 → 「🔍物品検索」アプリ</p>
        <p>🧾 立替・交通費などの経費 → LINEの経費申請</p>
        <p>🤱 産休・育休・結婚・引っ越しなどの手続き → 管理者に伝えてください（人事手続きで扱います）</p>
      </section>
    </div>
  );
}
