"use client";

// 第11便: 資格（1件ずつ・一覧）— ポートフォリオ👤基本情報タブ。管理者だけ（APIが404なら欄ごと出さない）
import { useCallback, useEffect, useState } from "react";
import type { Qualification } from "@/lib/staff-file";

export function QualificationsPanel({ userId }: { userId: string }) {
  const [list, setList] = useState<Qualification[] | null>(null);
  const [hidden, setHidden] = useState(false);
  const [draft, setDraft] = useState({ name: "", acquiredOn: "", note: "" });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  const load = useCallback(async () => {
    const r = await fetch(`/api/staff-file/qualifications?user=${encodeURIComponent(userId)}`, { cache: "no-store" });
    if (r.status === 404) return setHidden(true);
    const j = (await r.json().catch(() => null)) as { qualifications?: Qualification[]; error?: string } | null;
    setList(j?.qualifications ?? []);
  }, [userId]);

  useEffect(() => {
    const t = setTimeout(() => void load(), 0);
    return () => clearTimeout(t);
  }, [load]);

  if (hidden) return null;

  const add = async () => {
    if (!draft.name.trim()) return setMsg("資格名を入れてください");
    setBusy(true);
    setMsg("");
    const r = await fetch("/api/staff-file/qualifications", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId, ...draft }),
    });
    setBusy(false);
    if (!r.ok) {
      const j = (await r.json().catch(() => null)) as { error?: string } | null;
      return setMsg(j?.error ?? "保存に失敗しました");
    }
    setDraft({ name: "", acquiredOn: "", note: "" });
    setMsg("✅ 保存しました");
    void load();
  };

  const remove = async (q: Qualification) => {
    if (!confirm(`「${q.name}」を削除しますか？`)) return;
    const r = await fetch(`/api/staff-file/qualifications?id=${encodeURIComponent(q.id)}`, { method: "DELETE" });
    if (r.ok) void load();
    else setMsg("削除に失敗しました");
  };

  return (
    <section className="rounded-xl border border-gray-200 bg-white p-4 space-y-3" data-qualifications>
      <h2 className="text-sm font-medium text-gray-900">🎓 資格</h2>
      {list === null ? (
        <p className="text-xs text-gray-500">読み込み中…</p>
      ) : list.length === 0 ? (
        <p className="text-xs text-gray-500">まだ登録されていません（資格証の写しは「🔒 採用・管理者メモ」の採用資料に入れられます）。</p>
      ) : (
        <ul className="divide-y divide-gray-100 text-sm">
          {list.map((q) => (
            <li key={q.id} className="flex flex-wrap items-center gap-2 py-1.5">
              <span className="font-medium text-gray-900">{q.name}</span>
              {q.acquiredOn && <span className="text-xs text-gray-600">取得 {q.acquiredOn.replaceAll("-", "/")}</span>}
              {q.note && <span className="text-xs text-gray-500">{q.note}</span>}
              <button
                type="button"
                onClick={() => void remove(q)}
                className="ml-auto text-xs text-gray-500 hover:text-red-600 min-h-[32px]"
              >
                削除
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-[1fr_9rem_1fr_auto] gap-2 min-w-0">
        <input
          value={draft.name}
          onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))}
          placeholder="資格名（例：看護師免許）"
          className="rounded-md border border-gray-300 px-2 text-sm min-h-[40px]"
        />
        <input
          type="date"
          value={draft.acquiredOn}
          onChange={(e) => setDraft((d) => ({ ...d, acquiredOn: e.target.value }))}
          className="rounded-md border border-gray-300 px-2 text-sm min-h-[40px]"
          aria-label="取得日"
        />
        <input
          value={draft.note}
          onChange={(e) => setDraft((d) => ({ ...d, note: e.target.value }))}
          placeholder="登録番号・メモ（任意）"
          className="rounded-md border border-gray-300 px-2 text-sm min-h-[40px]"
        />
        <button
          type="button"
          onClick={() => void add()}
          disabled={busy}
          className="rounded-md bg-teal-600 px-4 text-sm text-white hover:bg-teal-700 disabled:opacity-50 min-h-[40px]"
        >
          ＋ 追加
        </button>
      </div>
      {msg && <p className="text-xs text-teal-800">{msg}</p>}
    </section>
  );
}
