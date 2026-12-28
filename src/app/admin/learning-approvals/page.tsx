"use client";

// 第119便: ✅ 講座の承認 — スタッフが学びの記録に入れた講座を、管理者が承認・差し戻しする入口（1か所）
// 第120便: 資格・免許・賞状の承認・有効期限の近いものも同じ画面に（承認の入口は1つ）
//   承認すると、講座につないだ成長の道しるべの「①学ぶ」に印が付き、必須の学び（等級のゲート）にも数えられる
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AdminHubTabs } from "@/components/admin/StaffAdminTabs";
import { ApprovalBadge } from "@/components/LearningRecordList";
import { fetchApprovalQueue, postApproval, type ApprovalItem, type ExpiringQual, type LeaveApprovalItem, type QualApprovalItem } from "@/lib/learning-approval-client";
import { formatDates } from "@/lib/staff-growth";

export default function LearningApprovalsPage() {
  const [items, setItems] = useState<ApprovalItem[] | null>(null);
  const [approvedCount, setApprovedCount] = useState(0);
  const [quals, setQuals] = useState<QualApprovalItem[]>([]);
  const [expiring, setExpiring] = useState<ExpiringQual[]>([]);
  const [leaves, setLeaves] = useState<LeaveApprovalItem[]>([]);
  const [upcomingLeaves, setUpcomingLeaves] = useState<LeaveApprovalItem[]>([]);
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [returning, setReturning] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  const load = useCallback(async () => {
    try {
      const j = await fetchApprovalQueue();
      setItems(j.items);
      setApprovedCount(j.approvedCount);
      setQuals(j.quals ?? []);
      setExpiring(j.expiring ?? []);
      setLeaves(j.leaves ?? []);
      setUpcomingLeaves(j.upcomingLeaves ?? []);
      setSel(new Set());
    } catch (e) {
      setErr(e instanceof Error ? e.message : "読み込めませんでした");
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  const run = async (ids: string[], action: "approve" | "return", n = "", kind: "learning" | "qualification" | "leave" = "learning") => {
    setBusy(true);
    setErr("");
    try {
      await postApproval(ids, action, n, kind);
      setMsg(action === "approve" ? `✓ ${ids.length}件を承認しました` : "差し戻しました（本人に届きます）");
      setReturning("");
      setNote("");
      await load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "保存できませんでした");
    } finally {
      setBusy(false);
    }
  };

  const pending = (items ?? []).filter((i) => i.approval.status === "pending");
  const returned = (items ?? []).filter((i) => i.approval.status === "returned");
  const toggle = (id: string) =>
    setSel((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  return (
    <div className="max-w-4xl space-y-4">
      <AdminHubTabs hub="growth" />
      <div>
        <h1 className="text-2xl font-bold text-[#2F3A34]">✅ 承認（休暇・講座・資格）</h1>
        <p className="mt-1 text-sm text-[#5F6B64]">
          スタッフが出した休暇の申請、入れた講座と資格・免許・賞状を確かめます。承認すると確定します。講座は成長の道しるべの「①学ぶ」と必須の学びに反映されます。
          道しるべのどの学びにつなぐかは
          <Link href="/staff-growth/courses" className="mx-1 underline">
            🗂 講座
          </Link>
          で講座ごとに選べます。
        </p>
      </div>
      {msg && <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-900">{msg}</p>}
      {err && <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-900">{err}</p>}
      {items === null ? (
        <p className="text-sm text-gray-500">読み込み中…</p>
      ) : (
        <>
          <section className="space-y-2" data-leave-approvals>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-[#2F3A34]">📝 休暇の申請 確認待ち {leaves.filter((l) => l.status === "pending").length}件</h2>
              {leaves.filter((l) => l.status === "pending").length > 1 && (
                <button type="button" disabled={busy} onClick={() => void run(leaves.filter((l) => l.status === "pending").map((l) => l.id), "approve", "", "leave")} className="min-h-[44px] rounded-full bg-emerald-600 px-4 text-sm font-semibold text-white disabled:opacity-40">
                  ✓ すべて承認
                </button>
              )}
            </div>
            {leaves.length === 0 && <p className="text-sm text-gray-600">確認待ちはありません。</p>}
            <ul className="space-y-2">
              {leaves.map((l) => (
                <li key={l.id} className="rounded-xl border border-[#E3DED6] bg-white p-3 space-y-1">
                  <p className="text-sm font-semibold text-[#2F3A34]">
                    <Link href={`/admin/staff-members/${l.userId}`} className="hover:underline">{l.userName || "（名前なし）"}</Link>
                    さん ・ {l.when} ・ {l.kindLabel}
                    <ApprovalBadge status={l.status === "returned" ? "returned" : "pending"} />
                  </p>
                  {l.reason && <p className="text-xs text-gray-700">ひとこと：{l.reason}</p>}
                  {l.status === "returned" && <p className="text-xs text-rose-800">差し戻し中：{l.note}</p>}
                  {l.status === "pending" &&
                    (returning === l.id ? (
                      <div className="space-y-2 pt-1">
                        <textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} rows={2} placeholder="差し戻す理由（本人に届きます）" className="w-full rounded-lg border border-[#D8D2C8] p-2 text-sm" />
                        <div className="flex justify-end gap-2">
                          <button type="button" onClick={() => setReturning("")} className="min-h-[44px] rounded-full border border-[#D8D2C8] px-4 text-sm">キャンセル</button>
                          <button type="button" disabled={busy || !note.trim()} onClick={() => void run([l.id], "return", note, "leave")} className="min-h-[44px] rounded-full bg-rose-600 px-4 text-sm font-semibold text-white disabled:opacity-40">差し戻す</button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex justify-end gap-2 pt-1">
                        <button type="button" disabled={busy} onClick={() => { setReturning(l.id); setNote(""); }} className="min-h-[44px] rounded-full border border-rose-300 px-4 text-sm text-rose-800">差し戻す</button>
                        <button type="button" disabled={busy} onClick={() => void run([l.id], "approve", "", "leave")} className="min-h-[44px] rounded-full bg-emerald-600 px-4 text-sm font-semibold text-white disabled:opacity-40">✓ 承認する</button>
                      </div>
                    ))}
                </li>
              ))}
            </ul>
            {upcomingLeaves.length > 0 && (
              <details className="rounded-xl border border-[#E3DED6] bg-white p-3">
                <summary className="cursor-pointer text-sm text-[#2F3A34] min-h-[36px] flex items-center">これからの休み（承認済み {upcomingLeaves.length}件）</summary>
                <ul className="mt-2 space-y-1 text-sm">
                  {upcomingLeaves.map((l) => (
                    <li key={l.id}>
                      {l.when} ・ {l.userName}さん（{l.kindLabel}）
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </section>
          <section className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-[#2F3A34]">🎓 講座 確認待ち {pending.length}件</h2>
              {pending.length > 0 && (
                <div className="flex gap-2">
                  <button type="button" onClick={() => setSel(sel.size === pending.length ? new Set() : new Set(pending.map((p) => p.id)))} className="min-h-[44px] rounded-full border border-[#D8D2C8] px-4 text-sm">
                    {sel.size === pending.length ? "選択を外す" : "すべて選ぶ"}
                  </button>
                  <button type="button" disabled={busy || sel.size === 0} onClick={() => void run([...sel], "approve")} className="min-h-[44px] rounded-full bg-emerald-600 px-4 text-sm font-semibold text-white disabled:opacity-40">
                    ✓ 選んだ{sel.size}件を承認
                  </button>
                </div>
              )}
            </div>
            {pending.length === 0 && <p className="text-sm text-gray-600">確認待ちはありません。（承認済み {approvedCount}件）</p>}
            <ul className="space-y-2">
              {pending.map((r) => (
                <li key={r.id} className="rounded-xl border border-[#E3DED6] bg-white p-3">
                  <div className="flex items-start gap-3">
                    <input type="checkbox" checked={sel.has(r.id)} onChange={() => toggle(r.id)} className="mt-1 h-5 w-5 shrink-0" aria-label={`${r.userName}さんの${r.courseName}を選ぶ`} />
                    <div className="min-w-0 flex-1 space-y-1">
                      <p className="text-sm font-semibold text-[#2F3A34]">
                        <Link href={`/admin/staff-members/${r.userId}?view=learning`} className="underline-offset-2 hover:underline">
                          {r.userName || "（名前なし）"}
                        </Link>
                        さん ・ {r.courseName}
                        <ApprovalBadge status={r.approval.status} />
                        {!r.michiLinked && <span className="ml-1 rounded-full bg-gray-100 px-1.5 py-0.5 text-[10px] text-gray-600">道しるべに未接続</span>}
                      </p>
                      <p className="text-xs text-gray-600">📅 {formatDates(r.dates)}{r.venueName ? ` ・ ${r.venueName}` : ""}</p>
                      {r.learned && <p className="whitespace-pre-wrap text-xs text-gray-800 line-clamp-4">{r.learned}</p>}
                      {r.evidence.length > 0 && (
                        <div className="flex flex-wrap gap-2">
                          {r.evidence.map((e) =>
                            e.signedUrl ? (
                              <a key={e.path} href={e.signedUrl} target="_blank" rel="noreferrer">
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img src={e.signedUrl} alt="修了証などの写真" className="h-20 w-20 rounded-lg border object-cover" />
                              </a>
                            ) : null
                          )}
                        </div>
                      )}
                      {returning === r.id ? (
                        <div className="space-y-2 pt-1">
                          <textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} rows={2} placeholder="差し戻す理由（本人に届きます）" className="w-full rounded-lg border border-[#D8D2C8] p-2 text-sm" />
                          <div className="flex justify-end gap-2">
                            <button type="button" onClick={() => setReturning("")} className="min-h-[44px] rounded-full border border-[#D8D2C8] px-4 text-sm">
                              キャンセル
                            </button>
                            <button type="button" disabled={busy || !note.trim()} onClick={() => void run([r.id], "return", note)} className="min-h-[44px] rounded-full bg-rose-600 px-4 text-sm font-semibold text-white disabled:opacity-40">
                              差し戻す
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex justify-end gap-2 pt-1">
                          <button type="button" disabled={busy} onClick={() => { setReturning(r.id); setNote(""); }} className="min-h-[44px] rounded-full border border-rose-300 px-4 text-sm text-rose-800">
                            差し戻す
                          </button>
                          <button type="button" disabled={busy} onClick={() => void run([r.id], "approve")} className="min-h-[44px] rounded-full bg-emerald-600 px-4 text-sm font-semibold text-white disabled:opacity-40">
                            ✓ 承認する
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </section>
          <section className="space-y-2" data-qual-approvals>
            <h2 className="text-base font-semibold text-[#2F3A34]">🪪 資格・免許・賞状 確認待ち {quals.filter((q) => q.approval.status === "pending").length}件</h2>
            {quals.length === 0 && <p className="text-sm text-gray-600">確認待ちはありません。</p>}
            <ul className="space-y-2">
              {quals.map((q) => (
                <li key={q.id} className="rounded-xl border border-[#E3DED6] bg-white p-3 space-y-1">
                  <p className="text-sm font-semibold text-[#2F3A34]">
                    <Link href={`/admin/staff-members/${q.userId}?view=learning`} className="hover:underline">{q.userName || "（名前なし）"}</Link>
                    さん ・ {q.kindLabel}「{q.name}」
                    <ApprovalBadge status={q.approval.status} />
                  </p>
                  <p className="text-xs text-gray-600">
                    {[q.acquiredOn && `取得 ${q.acquiredOn}`, q.expiresOn && `期限 ${q.expiresOn}`, q.nameOnDoc && `名義：${q.nameOnDoc}`, q.note].filter(Boolean).join(" ・ ")}
                  </p>
                  {q.approval.status === "returned" && <p className="text-xs text-rose-800">差し戻し中：{q.approval.note}</p>}
                  <div className="flex flex-wrap gap-2">
                    {q.photos.filter((p) => !p.old).map((p) =>
                      p.signedUrl ? (
                        <a key={p.path} href={p.signedUrl} target="_blank" rel="noreferrer">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={p.signedUrl} alt="資格・免許・賞状の写真" className="h-24 w-24 rounded-lg border object-cover" />
                        </a>
                      ) : null
                    )}
                    {q.photos.length === 0 && <span className="text-xs text-amber-800">写真がまだありません</span>}
                  </div>
                  {q.approval.status === "pending" &&
                    (returning === q.id ? (
                      <div className="space-y-2 pt-1">
                        <textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} rows={2} placeholder="差し戻す理由（本人に届きます）" className="w-full rounded-lg border border-[#D8D2C8] p-2 text-sm" />
                        <div className="flex justify-end gap-2">
                          <button type="button" onClick={() => setReturning("")} className="min-h-[44px] rounded-full border border-[#D8D2C8] px-4 text-sm">キャンセル</button>
                          <button type="button" disabled={busy || !note.trim()} onClick={() => void run([q.id], "return", note, "qualification")} className="min-h-[44px] rounded-full bg-rose-600 px-4 text-sm font-semibold text-white disabled:opacity-40">差し戻す</button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex justify-end gap-2 pt-1">
                        <button type="button" disabled={busy} onClick={() => { setReturning(q.id); setNote(""); }} className="min-h-[44px] rounded-full border border-rose-300 px-4 text-sm text-rose-800">差し戻す</button>
                        <button type="button" disabled={busy} onClick={() => void run([q.id], "approve", "", "qualification")} className="min-h-[44px] rounded-full bg-emerald-600 px-4 text-sm font-semibold text-white disabled:opacity-40">✓ 原本を確かめて承認</button>
                      </div>
                    ))}
                </li>
              ))}
            </ul>
          </section>
          {expiring.length > 0 && (
            <section className="space-y-2">
              <h2 className="text-base font-semibold text-[#2F3A34]">⏳ 有効期限が近い・過ぎた資格 {expiring.length}件</h2>
              <ul className="space-y-1">
                {expiring.map((e) => (
                  <li key={e.id} className="rounded-lg border border-[#E3DED6] bg-white px-3 py-2 text-sm">
                    <Link href={`/admin/staff-members/${e.userId}?view=learning`} className="hover:underline">{e.userName}さん</Link> ・ {e.name}
                    <span className={`ml-2 text-xs ${e.expired ? "text-rose-700" : "text-amber-800"}`}>期限 {e.expiresOn}{e.expired ? "（過ぎています）" : ""}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {returned.length > 0 && (
            <section className="space-y-2">
              <h2 className="text-base font-semibold text-[#2F3A34]">差し戻し中 {returned.length}件（本人が直すと確認待ちに戻ります）</h2>
              <ul className="space-y-1">
                {returned.map((r) => (
                  <li key={r.id} className="rounded-lg border border-[#E3DED6] bg-white px-3 py-2 text-sm">
                    {r.userName}さん ・ {r.courseName} <span className="text-xs text-rose-800">（{r.approval.note}）</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </div>
  );
}
