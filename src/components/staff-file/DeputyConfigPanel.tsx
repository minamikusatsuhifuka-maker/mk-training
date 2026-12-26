"use client";

// 第11便: 事務長代行の指名（院長だけ・404なら出さない）
import { useEffect, useState } from "react";
import { loadProfilesIndex, type StaffProfileIndexEntry } from "@/lib/staff-profiles";
import { formatPersonName } from "@/lib/staff-sheet";

export function DeputyConfigPanel() {
  const [ids, setIds] = useState<string[] | null>(null);
  const [people, setPeople] = useState<StaffProfileIndexEntry[]>([]);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    let alive = true;
    Promise.all([
      fetch("/api/staff-file/deputy/config", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)),
      loadProfilesIndex().catch(() => [] as StaffProfileIndexEntry[]),
    ]).then(([cfg, list]) => {
      if (!alive) return;
      if (cfg) setIds((cfg as { deputyUserIds: string[] }).deputyUserIds ?? []);
      setPeople(list.filter((p) => p.name));
    });
    return () => {
      alive = false;
    };
  }, []);

  if (ids === null) return null;

  const save = async () => {
    const r = await fetch("/api/staff-file/deputy/config", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ deputyUserIds: ids }),
    });
    setMsg(r.ok ? "✅ 保存しました" : "保存に失敗しました");
  };

  return (
    <details className="rounded-2xl border border-slate-200 bg-white p-4" data-deputy-config>
      <summary className="cursor-pointer text-sm font-medium text-slate-800">
        🗂 事務長代行を指名する（{ids.length}人）
      </summary>
      <p className="mt-2 text-xs text-slate-600">
        指名した人は「入職時面談の事務長代行メモ」「事務長代行との面談資料」だけを書く・見ることができます（/deputy-notes。ホームに入口が出ます）。
        ポートフォリオのほかの中身は見えません。
      </p>
      <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-1.5">
        {people.map((p) => (
          <label key={p.userId} className="flex items-center gap-2 rounded-lg border border-slate-200 p-2 text-sm min-h-[44px]">
            <input
              type="checkbox"
              checked={ids.includes(p.userId)}
              onChange={(e) =>
                setIds((cur) => (cur ?? []).filter((x) => x !== p.userId).concat(e.target.checked ? [p.userId] : []))
              }
            />
            {formatPersonName(p.name)}
          </label>
        ))}
      </div>
      <button
        type="button"
        onClick={() => void save()}
        className="mt-3 rounded-full bg-teal-600 px-4 py-2 text-sm text-white hover:bg-teal-700 min-h-[44px]"
      >
        💾 保存
      </button>
      {msg && <span className="ml-2 text-xs text-teal-800">{msg}</span>}
    </details>
  );
}
