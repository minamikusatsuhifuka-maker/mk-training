"use client";

// 第11便: 事務長代行の画面（スタッフを選ぶ → 入職時面談メモ／面談資料）
import { useEffect, useMemo, useState } from "react";
import { loadProfilesIndex, type StaffProfileIndexEntry } from "@/lib/staff-profiles";
import { formatPersonName } from "@/lib/staff-sheet";
import { DeputyRecordsPanel } from "@/components/staff-file/DeputyRecordsPanel";

export function DeputyNotesBoard() {
  const [people, setPeople] = useState<StaffProfileIndexEntry[]>([]);
  const [q, setQ] = useState("");
  const [sel, setSel] = useState<StaffProfileIndexEntry | null>(null);

  useEffect(() => {
    loadProfilesIndex()
      .then((list) => setPeople(list.filter((p) => p.name)))
      .catch(() => setPeople([]));
  }, []);

  const shown = useMemo(
    () => people.filter((p) => !q.trim() || formatPersonName(p.name).includes(formatPersonName(q))),
    [people, q]
  );

  return (
    <div className="p-4 md:p-8 max-w-3xl mx-auto space-y-4">
      <div>
        <h1 className="text-lg font-bold text-gray-900">🗂 事務長代行の面談メモ・資料</h1>
        <p className="text-xs text-gray-600 mt-1">
          スタッフを選んで、入職時面談のメモや面談資料を残します。見られるのは院長と事務長代行だけです（本人には出ません）。
        </p>
      </div>
      <div className="space-y-2">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="名前で探す"
          className="w-full rounded-md border border-gray-300 px-3 text-sm min-h-[44px]"
        />
        <div className="flex flex-wrap gap-1.5">
          {shown.map((p) => (
            <button
              key={p.userId}
              type="button"
              onClick={() => setSel(p)}
              className={`rounded-full border px-3 py-1.5 text-sm min-h-[40px] ${
                sel?.userId === p.userId ? "border-teal-600 bg-teal-600 text-white" : "border-gray-300 bg-white text-gray-800"
              }`}
            >
              {formatPersonName(p.name)}
            </button>
          ))}
        </div>
      </div>
      {sel && (
        <div className="space-y-3" key={sel.userId}>
          <DeputyRecordsPanel userId={sel.userId} kind="intake_memo" staffName={formatPersonName(sel.name)} />
          <DeputyRecordsPanel userId={sel.userId} kind="material" staffName={formatPersonName(sel.name)} />
        </div>
      )}
    </div>
  );
}
