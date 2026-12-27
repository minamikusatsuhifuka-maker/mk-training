"use client";

// 第91便: 管理業務の定期化。今の時期に確かめることだけを出す（月初は1〜7日、月末は最後の7日）。
// 済んだら ✓。次の期間になると自動で未済に戻る。「編集」で項目・頻度・担当・開く画面を変えられる。
import { useEffect, useState } from "react";
import Link from "next/link";
import { FREQS, FREQ_LABEL, periodOf, type RoutineData, type RoutineFreq, type RoutineItem } from "@/lib/admin-routines";

export function AdminRoutinesCard() {
  const [data, setData] = useState<RoutineData | null>(null);
  const [editing, setEditing] = useState<RoutineItem[] | null>(null);
  const [err, setErr] = useState("");

  useEffect(() => {
    let alive = true;
    fetch("/api/admin/routines", { cache: "no-store", credentials: "same-origin" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j: RoutineData | null) => alive && j && setData(j))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);
  if (!data) return null;

  const now = new Date();
  const shown = data.items.filter((i) => i.freq !== "anytime" && periodOf(i.freq, now));
  const isDone = (i: RoutineItem) => data.done[i.id] === periodOf(i.freq, now);
  const toggle = async (i: RoutineItem) => {
    const r = await fetch("/api/admin/routines", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: i.id, done: !isDone(i) }),
    });
    if (r.ok) setData(await r.json());
  };
  const save = async () => {
    setErr("");
    const r = await fetch("/api/admin/routines", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ items: editing }) });
    if (!r.ok) return setErr("保存できませんでした");
    setData(await r.json());
    setEditing(null);
  };
  const groups = FREQS.filter((f) => f !== "anytime").map((f) => ({ f, items: shown.filter((i) => i.freq === f) })).filter((g) => g.items.length);
  const left = shown.filter((i) => !isDone(i)).length;

  return (
    <section className="rounded-2xl border border-[#E3DED6] bg-white p-4" data-admin-routines aria-label="定期の確認">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-lg font-bold text-[#2F3A34]">定期の確認</h2>
        <div className="flex items-center gap-3">
          <span className="text-xs text-[#5F6B64]">{left > 0 ? `のこり ${left}件` : "今の時期の分は済みました"}</span>
          {!editing && (
            <button type="button" onClick={() => setEditing(data.items.map((i) => ({ ...i })))} className="rounded-md border border-[#DDD6CB] px-2.5 py-1 text-xs text-[#38443E] hover:bg-[#F4F2EE]">
              ✏️ 編集
            </button>
          )}
        </div>
      </div>

      {editing ? (
        <div className="mt-3 space-y-2">
          {editing.map((it, idx) => (
            <div key={it.id} className="grid grid-cols-[1fr_auto] gap-2 rounded-lg border border-[#EEEAE3] p-2 sm:grid-cols-[1fr_6rem_7rem_9rem_auto]">
              <input value={it.title} onChange={(e) => setEditing(editing.map((x, i) => (i === idx ? { ...x, title: e.target.value } : x)))} aria-label="確かめること" className="rounded-md border border-[#DDD6CB] px-2 py-1.5 text-sm" />
              <select value={it.freq} onChange={(e) => setEditing(editing.map((x, i) => (i === idx ? { ...x, freq: e.target.value as RoutineFreq } : x)))} aria-label="頻度" className="rounded-md border border-[#DDD6CB] px-2 py-1.5 text-sm">
                {FREQS.map((f) => (
                  <option key={f} value={f}>
                    {FREQ_LABEL[f]}
                  </option>
                ))}
              </select>
              <input value={it.owner ?? ""} onChange={(e) => setEditing(editing.map((x, i) => (i === idx ? { ...x, owner: e.target.value } : x)))} placeholder="担当" aria-label="担当" className="rounded-md border border-[#DDD6CB] px-2 py-1.5 text-sm" />
              <input value={it.href ?? ""} onChange={(e) => setEditing(editing.map((x, i) => (i === idx ? { ...x, href: e.target.value } : x)))} placeholder="開く画面（/tasks など）" aria-label="開く画面" className="rounded-md border border-[#DDD6CB] px-2 py-1.5 text-sm" />
              <button type="button" onClick={() => setEditing(editing.filter((_, i) => i !== idx))} className="rounded-md px-2 text-xs text-rose-700 hover:bg-rose-50" aria-label="この項目を外す">
                外す
              </button>
            </div>
          ))}
          <button type="button" onClick={() => setEditing([...editing, { id: `c-${Date.now().toString(36)}`, title: "", freq: "weekly" }])} className="rounded-md border border-dashed border-[#CFC7BA] px-3 py-1.5 text-sm text-[#38443E] hover:bg-[#F4F2EE]">
            ＋ 追加
          </button>
          {err && <p className="text-xs text-rose-700">{err}</p>}
          <div className="flex justify-end gap-2 pt-1">
            <button type="button" onClick={() => setEditing(null)} className="rounded-md border border-[#DDD6CB] px-3 py-1.5 text-sm text-[#38443E]">
              キャンセル
            </button>
            <button type="button" onClick={save} className="rounded-md bg-[#3F5442] px-4 py-1.5 text-sm font-medium text-white hover:bg-[#34463A]">
              保存
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {groups.map((g) => (
            <div key={g.f}>
              <p className="mb-1 text-xs font-semibold text-[#56705A]">{FREQ_LABEL[g.f]}</p>
              <ul className="space-y-1">
                {g.items.map((i) => (
                  <li key={i.id} className="flex items-center gap-2 rounded-md px-1 py-1 hover:bg-[#FAF8F4]">
                    <input type="checkbox" checked={isDone(i)} onChange={() => toggle(i)} aria-label={`${i.title}を済みにする`} className="h-4 w-4 accent-[#3F5442]" />
                    <span className={`min-w-0 flex-1 text-sm ${isDone(i) ? "text-[#8A938D] line-through" : "text-[#2F3A34]"}`}>{i.title}</span>
                    {i.owner && <span className="shrink-0 text-[11px] text-[#5F6B64]">{i.owner}</span>}
                    {i.href && (
                      <Link href={i.href} className="shrink-0 text-xs text-[#56705A]">
                        開く →
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
          {data.items.some((i) => i.freq === "anytime") && (
            <details className="sm:col-span-2">
              <summary className="cursor-pointer text-xs text-[#5F6B64]">随時（{data.items.filter((i) => i.freq === "anytime").length}件）</summary>
              <ul className="mt-1 space-y-1">
                {data.items
                  .filter((i) => i.freq === "anytime")
                  .map((i) => (
                    <li key={i.id} className="flex items-center gap-2 px-1 py-1 text-sm text-[#2F3A34]">
                      <span className="flex-1">{i.title}</span>
                      {i.href && (
                        <Link href={i.href} className="text-xs text-[#56705A]">
                          開く →
                        </Link>
                      )}
                    </li>
                  ))}
              </ul>
            </details>
          )}
        </div>
      )}
    </section>
  );
}
