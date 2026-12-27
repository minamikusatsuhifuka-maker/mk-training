"use client";

// 第80便: 🖼 上質世界の壁（チワワの部屋）— 院長だけが変えられる
// 額ごとに「題名・ひとこと（ホームで押したときに出る）・開く画面・出す／出さない」、願望の4つの言葉。
// 写真・手描きの絵の取り込みは次の段階（保存場所を決めてから）。ログイン前の表紙は、いつも既定のイラストと言葉。
import { useEffect, useState } from "react";
import { IndoorScene } from "@/components/home/IndoorScene";
import { WALL_SPOTS } from "@/components/home/QualityWorldWall";
import type { WallConfig, WallItem } from "@/lib/quality-world";

const LINKS: { href: string; label: string }[] = [
  { href: "/philosophy", label: "理念・院長の想い" },
  { href: "/ayumi", label: "当院の歩み" },
  { href: "/members", label: "メンバー紹介" },
  { href: "/gantt", label: "年間計画" },
  { href: "/my-growth", label: "私のポートフォリオ" },
  { href: "/notices", label: "お知らせ・イベント" },
];

export default function AdminQualityWorldPage() {
  const [wall, setWall] = useState<WallConfig | null>(null);
  const [msg, setMsg] = useState("");
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    fetch("/api/quality-world", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { wall?: WallConfig } | null) => j?.wall && setWall(j.wall))
      .catch(() => setMsg("読み込めませんでした"));
  }, []);
  if (!wall) return <p className="p-6 text-sm text-[#4A5650]">{msg || "読み込み中…"}</p>;

  const setItem = (id: string, patch: Partial<WallItem>) => setWall({ ...wall, items: wall.items.map((i) => (i.id === id ? { ...i, ...patch } : i)) });
  const save = async () => {
    setSaving(true);
    setMsg("");
    const r = await fetch("/api/admin/quality-world", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ wall }) }).catch(() => null);
    const j = r ? ((await r.json().catch(() => null)) as { wall?: WallConfig; error?: string } | null) : null;
    setSaving(false);
    if (r?.ok && j?.wall) {
      setWall(j.wall);
      setMsg("保存しました。ホームの部屋に反映されます");
    } else setMsg(j?.error ?? "保存できませんでした");
  };

  return (
    <div className="mx-auto max-w-4xl space-y-5 p-4 md:p-6">
      <div>
        <h1 className="text-lg font-bold text-[#38443E]">🖼 上質世界の壁（チワワの部屋）</h1>
        <p className="mt-1 text-sm text-[#4A5650]">
          壁に飾る額の題名・ひとこと・押したときに開く画面と、願望の言葉を変えられます。ログイン前の表紙は、いつも既定のイラストと言葉です。
        </p>
      </div>

      {/* 見本（いまの入力のまま） */}
      <div className="relative w-full overflow-hidden rounded-2xl border border-[#E3DED6]" style={{ aspectRatio: "400 / 260" }}>
        <IndoorScene phase="day" sky="clear" season="winter" cold={false} wall={{ wishes: wall.wishes, hidden: wall.items.filter((i) => i.hidden).map((i) => i.id) }} />
      </div>

      <section className="rounded-2xl border border-[#E3DED6] bg-white p-4">
        <h2 className="text-sm font-semibold text-[#38443E]">願望の言葉（紙に手書きの4行・12文字まで）</h2>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          {wall.wishes.map((w, i) => (
            <input
              key={i}
              value={w}
              maxLength={12}
              onChange={(e) => setWall({ ...wall, wishes: wall.wishes.map((x, k) => (k === i ? e.target.value : x)) })}
              className="rounded-lg border border-[#DDD6CB] px-3 py-2 text-sm"
              aria-label={`願望 ${i + 1}`}
            />
          ))}
        </div>
      </section>

      <section className="space-y-3">
        {wall.items.map((it) => {
          const spot = WALL_SPOTS.find((s) => s.id === it.id);
          return (
            <div key={it.id} className={`rounded-2xl border border-[#E3DED6] bg-white p-4 ${it.hidden ? "opacity-60" : ""}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-[#5F6B64]">額：{spot?.label}</p>
                <label className="flex items-center gap-1.5 text-sm text-[#38443E]">
                  <input type="checkbox" checked={!it.hidden} onChange={(e) => setItem(it.id, { hidden: !e.target.checked })} />
                  壁に出す
                </label>
              </div>
              <div className="mt-2 grid gap-2 sm:grid-cols-[1fr_12rem]">
                <input value={it.title} maxLength={40} onChange={(e) => setItem(it.id, { title: e.target.value })} className="rounded-lg border border-[#DDD6CB] px-3 py-2 text-sm" aria-label="題名" />
                <select value={it.href} onChange={(e) => setItem(it.id, { href: e.target.value })} className="rounded-lg border border-[#DDD6CB] px-2 py-2 text-sm" aria-label="押したときに開く画面">
                  {LINKS.map((l) => (
                    <option key={l.href} value={l.href}>
                      開く画面：{l.label}
                    </option>
                  ))}
                </select>
              </div>
              <textarea
                value={it.note}
                maxLength={300}
                rows={2}
                onChange={(e) => setItem(it.id, { note: e.target.value })}
                className="mt-2 w-full rounded-lg border border-[#DDD6CB] px-3 py-2 text-sm"
                aria-label="ひとこと（押したときに出る説明）"
                placeholder="ひとこと（ホームで額を押したときに出ます）"
              />
            </div>
          );
        })}
      </section>

      <div className="sticky bottom-0 flex items-center gap-3 border-t border-[#E3DED6] bg-[#FAF8F4]/95 py-3">
        <button type="button" onClick={save} disabled={saving} className="rounded-lg bg-[#56705A] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">
          {saving ? "保存しています…" : "保存する"}
        </button>
        {msg && <p className="text-sm text-[#4A5650]">{msg}</p>}
        <p className="ml-auto text-xs text-[#5F6B64]">写真・手描きの絵の取り込みは準備中です</p>
      </div>
    </div>
  );
}
