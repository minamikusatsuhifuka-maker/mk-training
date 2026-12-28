"use client";

// 第11便 → 第120便: 🪪 資格・免許・賞状 — 置き場所はここ1つ（本人の「学び」タブと、その人のページ「研修・学び」で同じ部品）
//   持っている証明（免許証・認定証・賞状）はここ。受けた講座の記録・修了証は「学びの記録」
//   本人が写真を撮って入れる → 「確認待ち」→ 管理者が原本と見比べて承認すると確定（✅ 承認 の画面でも同じ）
//   見られるのは本人と管理者だけ（免許証には本籍・生年月日が載るため）。外部のAIには送らない
import { useCallback, useEffect, useState } from "react";
import { QUAL_KINDS, qualKindLabel, type QualKind, type Qualification } from "@/lib/staff-file";
import { PHOTO_MAX_EDGE, resizeImageToJpeg } from "@/lib/image-resize";
import { postApproval } from "@/lib/learning-approval-client";
import { FormActions } from "@/components/ui/form-actions";

type Draft = { id?: string; kind: QualKind; name: string; acquiredOn: string; expiresOn: string; note: string; nameOnDoc: string };
const EMPTY: Draft = { kind: "license", name: "", acquiredOn: "", expiresOn: "", note: "", nameOnDoc: "" };
const STATUS = {
  pending: { label: "確認待ち", cls: "bg-amber-50 text-amber-800 border-amber-200" },
  approved: { label: "承認済み", cls: "bg-emerald-50 text-emerald-800 border-emerald-200" },
  returned: { label: "差し戻し", cls: "bg-rose-50 text-rose-800 border-rose-200" },
} as const;
const ymdSlash = (s: string) => s.replaceAll("-", "/");

export function QualificationsPanel({ userId, self = false }: { userId?: string; self?: boolean }) {
  const [list, setList] = useState<Qualification[] | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [open, setOpen] = useState("");

  const load = useCallback(async () => {
    const q = self || !userId ? "" : `?user=${encodeURIComponent(userId)}`;
    const r = await fetch(`/api/staff-file/qualifications${q}`, { cache: "no-store" });
    if (r.status === 404) return setHidden(true);
    const j = (await r.json().catch(() => null)) as { qualifications?: Qualification[]; isAdmin?: boolean } | null;
    setList(j?.qualifications ?? []);
    setIsAdmin(!self && !!j?.isAdmin);
  }, [self, userId]);

  useEffect(() => {
    const t = setTimeout(() => void load(), 0);
    return () => clearTimeout(t);
  }, [load]);

  if (hidden) return null;

  const replaceOne = (q: Qualification) => setList((l) => (l ?? []).map((x) => (x.id === q.id ? q : x)));

  const save = async () => {
    if (!draft || !draft.name.trim()) return setMsg("名前を入れてください");
    setBusy(true);
    setMsg("");
    const r = await fetch("/api/staff-file/qualifications", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...draft, ...(self ? {} : { userId }) }),
    });
    const j = (await r.json().catch(() => null)) as { qualification?: Qualification; error?: string } | null;
    setBusy(false);
    if (!r.ok || !j?.qualification) return setMsg(j?.error ?? "保存に失敗しました");
    setDraft(null);
    setOpen(j.qualification.id);
    setMsg(draft.id ? "💾 保存しました" : "💾 登録しました。続けて写真を入れてください");
    void load();
  };

  const uploadPhotos = async (q: Qualification, files: FileList | null, replace: boolean) => {
    if (!files || files.length === 0) return;
    setBusy(true);
    setMsg("");
    try {
      const fd = new FormData();
      fd.append("id", q.id);
      if (replace) fd.append("replace", "1");
      for (const f of Array.from(files)) {
        const blob = await resizeImageToJpeg(f, PHOTO_MAX_EDGE).catch(() => f);
        fd.append("files", blob, f.name.replace(/\.\w+$/, "") + ".jpg");
      }
      const r = await fetch("/api/staff-file/qualifications/photo", { method: "POST", body: fd });
      const j = (await r.json().catch(() => null)) as { qualification?: Qualification; error?: string } | null;
      if (!r.ok || !j?.qualification) throw new Error(j?.error ?? "写真を保存できませんでした");
      replaceOne(j.qualification);
      setMsg(self ? "📷 写真を入れました（管理者が確かめると確定します）" : "📷 写真を入れました");
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "写真を保存できませんでした");
    } finally {
      setBusy(false);
    }
  };

  const removePhoto = async (q: Qualification, path: string) => {
    if (!confirm("この写真を消しますか？")) return;
    setBusy(true);
    const r = await fetch("/api/staff-file/qualifications/photo", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: q.id, path }) });
    const j = (await r.json().catch(() => null)) as { qualification?: Qualification; error?: string } | null;
    setBusy(false);
    if (r.ok && j?.qualification) replaceOne(j.qualification);
    else setMsg(j?.error ?? "消せませんでした");
  };

  const remove = async (q: Qualification) => {
    if (!confirm(`「${q.name}」を消しますか？（写真も消えます）`)) return;
    const r = await fetch(`/api/staff-file/qualifications?id=${encodeURIComponent(q.id)}`, { method: "DELETE" });
    const j = (await r.json().catch(() => null)) as { error?: string } | null;
    if (r.ok) void load();
    else setMsg(j?.error ?? "消せませんでした");
  };

  const approve = async (q: Qualification, action: "approve" | "return" | "revoke") => {
    let note = "";
    if (action === "return") {
      note = (prompt("差し戻す理由をひとこと（本人に届きます）") ?? "").trim();
      if (!note) return;
    }
    setBusy(true);
    try {
      await postApproval([q.id], action, note, "qualification");
      setMsg(action === "approve" ? "✓ 承認しました（確定）" : action === "return" ? "差し戻しました" : "承認を取り消しました");
      await load();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "保存できませんでした");
    } finally {
      setBusy(false);
    }
  };

  const canEdit = (q: Qualification) => isAdmin || q.approval.status !== "approved";

  return (
    <section className="rounded-xl border border-gray-200 bg-white p-4 space-y-3" data-qualifications>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-gray-900">🪪 資格・免許・賞状</h2>
        {!draft && (
          <button type="button" onClick={() => setDraft({ ...EMPTY })} className="min-h-[44px] rounded-full bg-teal-600 px-4 text-sm text-white hover:bg-teal-700">
            ＋ 追加
          </button>
        )}
      </div>
      <p className="text-[11px] text-gray-600">
        免許証・認定証・賞状など「持っている証明」はここに。講座の修了証は「学びの記録」に入れます。
        {self ? "写真を入れると管理者が原本と見比べて承認し、確定します。" : ""}見られるのは本人と管理者だけです。
      </p>

      {draft && (
        <div className="rounded-xl border border-teal-200 bg-teal-50/40 p-3 space-y-2">
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="種類">
            {QUAL_KINDS.map((k) => (
              <button
                key={k.value}
                type="button"
                role="radio"
                aria-checked={draft.kind === k.value}
                onClick={() => setDraft((d) => d && { ...d, kind: k.value })}
                className={`min-h-[44px] rounded-full border px-4 text-sm ${draft.kind === k.value ? "border-teal-600 bg-teal-600 text-white" : "border-gray-300 bg-white text-gray-800"}`}
              >
                {k.icon} {k.label}
              </button>
            ))}
          </div>
          <input
            value={draft.name}
            onChange={(e) => setDraft((d) => d && { ...d, name: e.target.value })}
            placeholder={draft.kind === "license" ? "例：看護師免許" : draft.kind === "award" ? "例：永年勤続表彰" : "例：BLSプロバイダー"}
            className="w-full rounded-md border border-gray-300 bg-white px-3 text-sm min-h-[44px]"
            aria-label="名前"
          />
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <label className="text-[11px] text-gray-700">
              取得日
              <input type="date" value={draft.acquiredOn} onChange={(e) => setDraft((d) => d && { ...d, acquiredOn: e.target.value })} className="mt-0.5 w-full rounded-md border border-gray-300 bg-white px-2 text-sm min-h-[44px]" />
            </label>
            <label className="text-[11px] text-gray-700">
              有効期限（あるものだけ）
              <input type="date" value={draft.expiresOn} onChange={(e) => setDraft((d) => d && { ...d, expiresOn: e.target.value })} className="mt-0.5 w-full rounded-md border border-gray-300 bg-white px-2 text-sm min-h-[44px]" />
            </label>
            <label className="text-[11px] text-gray-700">
              書類の名義（改姓前の書類は旧姓のまま）
              <input value={draft.nameOnDoc} onChange={(e) => setDraft((d) => d && { ...d, nameOnDoc: e.target.value })} placeholder="空なら今の名前" className="mt-0.5 w-full rounded-md border border-gray-300 bg-white px-3 text-sm min-h-[44px]" />
            </label>
            <label className="text-[11px] text-gray-700">
              登録番号・メモ（任意）
              <input value={draft.note} onChange={(e) => setDraft((d) => d && { ...d, note: e.target.value })} className="mt-0.5 w-full rounded-md border border-gray-300 bg-white px-3 text-sm min-h-[44px]" />
            </label>
          </div>
          <FormActions onCancel={() => setDraft(null)} onSave={() => void save()} saving={busy} saveLabel={draft.id ? "保存" : "登録して写真へ"} />
        </div>
      )}

      {list === null ? (
        <p className="text-xs text-gray-500">読み込み中…</p>
      ) : list.length === 0 ? (
        <p className="text-xs text-gray-500">まだありません。「＋ 追加」から、免許証や賞状を写真で入れられます。</p>
      ) : (
        <ul className="space-y-2">
          {list.map((q) => {
            const st = STATUS[q.approval.status];
            const isOpen = open === q.id;
            const current = q.photos.filter((p) => !p.old);
            const old = q.photos.filter((p) => p.old);
            return (
              <li key={q.id} className="rounded-xl border border-gray-200">
                <button type="button" onClick={() => setOpen(isOpen ? "" : q.id)} className="flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left min-h-[52px]">
                  <span className="min-w-0">
                    <span className="block text-sm font-medium text-gray-900">
                      {QUAL_KINDS.find((k) => k.value === q.kind)?.icon} {q.name}
                      <span className={`ml-1 rounded-full border px-1.5 py-0.5 text-[10px] ${st.cls}`}>{st.label}</span>
                    </span>
                    <span className="block text-[11px] text-gray-600">
                      {[qualKindLabel(q.kind), q.acquiredOn && `取得 ${ymdSlash(q.acquiredOn)}`, q.expiresOn && `期限 ${ymdSlash(q.expiresOn)}`, q.nameOnDoc && `名義：${q.nameOnDoc}`, `写真${current.length}枚`]
                        .filter(Boolean)
                        .join(" ・ ")}
                    </span>
                  </span>
                  <span className="text-xs text-gray-400">{isOpen ? "▲" : "▼"}</span>
                </button>
                {isOpen && (
                  <div className="space-y-2 border-t border-gray-100 px-3 pb-3 pt-2 text-[12px]">
                    {q.approval.status === "returned" && <p className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-2 text-rose-900">差し戻し：{q.approval.note}（直して保存すると確認待ちに戻ります）</p>}
                    {q.approval.status === "approved" && q.approval.byName && <p className="text-[11px] text-emerald-800">✓ {q.approval.byName}さんが承認（{q.approval.at.slice(0, 10)}）</p>}
                    {q.note && <p className="text-gray-700">メモ：{q.note}</p>}
                    <Photos photos={current} canDelete={canEdit(q)} onDelete={(p) => void removePhoto(q, p)} />
                    {old.length > 0 && (
                      <details>
                        <summary className="cursor-pointer text-[11px] text-gray-600 min-h-[32px] flex items-center">書き換え前の写真（{old.length}枚）</summary>
                        <Photos photos={old} canDelete={isAdmin} onDelete={(p) => void removePhoto(q, p)} />
                      </details>
                    )}
                    {canEdit(q) && (
                      <div className="flex flex-wrap gap-2">
                        <label className="inline-flex min-h-[44px] cursor-pointer items-center rounded-full border border-teal-300 px-4 text-xs text-teal-800 hover:bg-teal-50">
                          📷 写真を入れる
                          <input type="file" accept="image/*" multiple className="sr-only" disabled={busy} onChange={(e) => void uploadPhotos(q, e.target.files, false).then(() => (e.target.value = ""))} />
                        </label>
                        {current.length > 0 && (
                          <label className="inline-flex min-h-[44px] cursor-pointer items-center rounded-full border border-gray-300 px-4 text-xs text-gray-700 hover:bg-gray-50">
                            🔄 書き換えた（改姓など）
                            <input type="file" accept="image/*" multiple className="sr-only" disabled={busy} onChange={(e) => void uploadPhotos(q, e.target.files, true).then(() => (e.target.value = ""))} />
                          </label>
                        )}
                        <button type="button" disabled={busy} onClick={() => setDraft({ id: q.id, kind: q.kind, name: q.name, acquiredOn: q.acquiredOn, expiresOn: q.expiresOn, note: q.note, nameOnDoc: q.nameOnDoc })} className="min-h-[44px] rounded-full border border-gray-300 px-4 text-xs text-gray-700">
                          ✏️ 直す
                        </button>
                        <button type="button" disabled={busy} onClick={() => void remove(q)} className="min-h-[44px] rounded-full border border-red-200 px-4 text-xs text-red-700">
                          削除
                        </button>
                      </div>
                    )}
                    {isAdmin && (
                      <div className="flex flex-wrap gap-2 border-t border-gray-100 pt-2">
                        {q.approval.status !== "approved" && (
                          <button type="button" disabled={busy} onClick={() => void approve(q, "approve")} className="min-h-[44px] rounded-full bg-emerald-600 px-4 text-xs font-semibold text-white">
                            ✓ 承認する（確定）
                          </button>
                        )}
                        {q.approval.status === "pending" && (
                          <button type="button" disabled={busy} onClick={() => void approve(q, "return")} className="min-h-[44px] rounded-full border border-rose-300 px-4 text-xs text-rose-800">
                            差し戻す
                          </button>
                        )}
                        {q.approval.status === "approved" && (
                          <button type="button" disabled={busy} onClick={() => void approve(q, "revoke")} className="min-h-[44px] rounded-full border border-gray-300 px-4 text-xs text-gray-700">
                            承認を取り消す
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {msg && <p className="text-xs text-teal-800">{msg}</p>}
    </section>
  );
}

function Photos({ photos, canDelete, onDelete }: { photos: Qualification["photos"]; canDelete: boolean; onDelete: (path: string) => void }) {
  if (photos.length === 0) return <p className="text-[11px] text-gray-500">写真はまだありません。</p>;
  return (
    <div className="flex flex-wrap gap-2">
      {photos.map((p) => (
        <div key={p.path} className="relative">
          {p.signedUrl ? (
            <a href={p.signedUrl} target="_blank" rel="noreferrer">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.signedUrl} alt="資格・免許・賞状の写真" className="h-24 w-24 rounded-lg border object-cover" />
            </a>
          ) : (
            <span className="flex h-24 w-24 items-center justify-center rounded-lg border text-[10px] text-gray-500">表示できません</span>
          )}
          {canDelete && (
            <button type="button" onClick={() => onDelete(p.path)} aria-label="写真を消す" className="absolute -right-2 -top-2 h-8 w-8 rounded-full border bg-white text-xs text-gray-600 shadow">
              ×
            </button>
          )}
        </div>
      ))}
    </div>
  );
}
