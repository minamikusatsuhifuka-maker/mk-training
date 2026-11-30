"use client";

// 第11便: 事務長代行の「入職時面談メモ」「面談資料」— 管理者と、院長が指名した事務長代行だけ（404なら欄ごと出さない）
import { useCallback, useEffect, useState } from "react";
import { DEPUTY_KIND_LABEL, type DeputyKind, type DeputyRecord } from "@/lib/staff-file";

export function DeputyRecordsPanel({ userId, kind, staffName }: { userId: string; kind: DeputyKind; staffName?: string }) {
  const [list, setList] = useState<DeputyRecord[] | null>(null);
  const [me, setMe] = useState("");
  const [isAdmin, setIsAdmin] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState({ title: "", body: "", date: "" });
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  const load = useCallback(async () => {
    const r = await fetch(`/api/staff-file/deputy?user=${encodeURIComponent(userId)}`, { cache: "no-store" });
    if (r.status === 404) return setHidden(true);
    const j = (await r.json().catch(() => null)) as { records?: DeputyRecord[]; me?: string; isAdmin?: boolean } | null;
    setList((j?.records ?? []).filter((d) => d.kind === kind));
    setMe(j?.me ?? "");
    setIsAdmin(j?.isAdmin === true);
  }, [userId, kind]);

  useEffect(() => {
    const t = setTimeout(() => void load(), 0);
    return () => clearTimeout(t);
  }, [load]);

  if (hidden) return null;

  const save = async () => {
    if (!draft.title.trim() && !draft.body.trim() && !file) return setMsg("タイトル・本文・ファイルのどれかを入れてください");
    setBusy(true);
    setMsg("");
    const fd = new FormData();
    fd.set("userId", userId);
    fd.set("kind", kind);
    fd.set("title", draft.title);
    fd.set("body", draft.body);
    fd.set("date", draft.date);
    if (file) fd.set("file", file);
    const r = await fetch("/api/staff-file/deputy", { method: "POST", body: fd });
    setBusy(false);
    if (!r.ok) {
      const j = (await r.json().catch(() => null)) as { error?: string } | null;
      return setMsg(j?.error ?? "保存に失敗しました");
    }
    setDraft({ title: "", body: "", date: "" });
    setFile(null);
    setOpen(false);
    setMsg("✅ 保存しました");
    void load();
  };

  const remove = async (d: DeputyRecord) => {
    if (!confirm(`「${d.title || d.fileName || "この記録"}」を削除しますか？（元に戻せません）`)) return;
    const r = await fetch(`/api/staff-file/deputy?id=${encodeURIComponent(d.id)}`, { method: "DELETE" });
    if (r.ok) void load();
    else {
      const j = (await r.json().catch(() => null)) as { error?: string } | null;
      setMsg(j?.error ?? "削除に失敗しました");
    }
  };

  const label = DEPUTY_KIND_LABEL[kind];
  return (
    <section className="rounded-xl border border-gray-200 bg-white p-4 space-y-3" data-deputy-records={kind}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-medium text-gray-900">
          {kind === "intake_memo" ? "📝" : "🗂"} {label}
          {staffName && <span className="ml-1 text-xs text-gray-500">（{staffName}）</span>}
        </h2>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="rounded-full border border-teal-300 px-3 py-1.5 text-xs text-teal-800 hover:bg-teal-50 min-h-[36px]"
        >
          {open ? "閉じる" : "＋ 追加する"}
        </button>
      </div>
      <p className="text-[11px] text-gray-500">見られるのは院長と事務長代行だけです（本人には出ません）。</p>
      {open && (
        <div className="space-y-2 rounded-lg border border-teal-200 bg-teal-50/30 p-3">
          <div className="grid grid-cols-1 sm:grid-cols-[1fr_10rem] gap-2">
            <input
              value={draft.title}
              onChange={(e) => setDraft((d) => ({ ...d, title: e.target.value }))}
              placeholder="タイトル（例：入職時面談）"
              className="rounded-md border border-gray-300 px-2 text-sm min-h-[40px]"
            />
            <input
              type="date"
              value={draft.date}
              onChange={(e) => setDraft((d) => ({ ...d, date: e.target.value }))}
              className="rounded-md border border-gray-300 px-2 text-sm min-h-[40px]"
              aria-label="面談日"
            />
          </div>
          <textarea
            value={draft.body}
            onChange={(e) => setDraft((d) => ({ ...d, body: e.target.value }))}
            rows={5}
            placeholder="メモ・要点"
            className="w-full rounded-md border border-gray-300 p-2 text-sm"
          />
          <label className="block text-xs text-gray-700">
            ファイル（任意・PDF／画像／Word／Excel、20MBまで）
            <input
              type="file"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              className="mt-1 block w-full text-xs"
            />
          </label>
          <button
            type="button"
            onClick={() => void save()}
            disabled={busy}
            className="rounded-md bg-teal-600 px-4 text-sm text-white hover:bg-teal-700 disabled:opacity-50 min-h-[44px]"
          >
            {busy ? "保存中…" : "💾 保存"}
          </button>
        </div>
      )}
      {msg && <p className="text-xs text-teal-800">{msg}</p>}
      {list === null ? (
        <p className="text-xs text-gray-500">読み込み中…</p>
      ) : list.length === 0 ? (
        <p className="text-xs text-gray-500">まだありません。</p>
      ) : (
        <ul className="space-y-2">
          {list.map((d) => (
            <li key={d.id} className="rounded-lg border border-gray-200 p-3 text-sm space-y-1">
              <div className="flex flex-wrap items-baseline gap-2">
                <span className="font-medium text-gray-900">{d.title || "（タイトルなし）"}</span>
                {d.date && <span className="text-xs text-gray-600">{d.date.replaceAll("-", "/")}</span>}
                <span className="text-[11px] text-gray-500">記入: {d.createdByName || "—"}</span>
                {(isAdmin || d.createdBy === me) && (
                  <button
                    type="button"
                    onClick={() => void remove(d)}
                    className="ml-auto text-xs text-gray-500 hover:text-red-600 min-h-[32px]"
                  >
                    削除
                  </button>
                )}
              </div>
              {d.body && <p className="whitespace-pre-wrap text-xs text-gray-800">{d.body}</p>}
              {d.filePath && (
                d.signedUrl ? (
                  <a href={d.signedUrl} target="_blank" rel="noopener noreferrer" className="text-xs text-teal-700 underline">
                    📎 {d.fileName || "ファイル"}を開く
                  </a>
                ) : (
                  <span className="text-xs text-gray-500">📎 {d.fileName}（いまは開けません）</span>
                )
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
