"use client";

// 第104便: 📋 任せていること一覧 — だれに何を任せているかを、この1か所で見る（読むだけ）。
// 人ごとのカードに、担当業務・任せた機能・育成の担当・見られる記録をアイコンと短い文で並べる。
// 「機能ごと」に切り替えると、その機能をだれに任せているかが分かる。変更は各行の「変更 →」から。
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AdminHubTabs } from "@/components/admin/StaffAdminTabs";

type Grant = { kind: "duty" | "item" | "karte" | "access"; icon: string; label: string; detail?: string; href: string };
type Person = { userId: string; name: string; grants: Grant[] };

const KIND: Record<Grant["kind"], { title: string; cls: string }> = {
  duty: { title: "担当業務", cls: "bg-[#E4ECE2] text-[#3F5442]" },
  item: { title: "任せた管理画面", cls: "bg-amber-50 text-amber-900" },
  karte: { title: "育成の担当", cls: "bg-[#E6E9F2] text-[#3E4A5E]" },
  access: { title: "見られる記録", cls: "bg-violet-50 text-violet-900" },
};
const ORDER: Grant["kind"][] = ["duty", "item", "karte", "access"];

export default function AssignmentsPage() {
  const [people, setPeople] = useState<Person[] | null>(null);
  const [mode, setMode] = useState<"person" | "what">("person");
  const [q, setQ] = useState("");
  useEffect(() => {
    let alive = true;
    fetch("/api/admin/assignments", { cache: "no-store", credentials: "same-origin" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { people?: Person[] } | null) => alive && setPeople(j?.people ?? []))
      .catch(() => alive && setPeople([]));
    return () => {
      alive = false;
    };
  }, []);

  const byWhat = useMemo(() => {
    const m = new Map<string, { g: Grant; names: string[] }>();
    for (const p of people ?? [])
      for (const g of p.grants) {
        const k = `${g.kind}:${g.label}`;
        if (!m.has(k)) m.set(k, { g, names: [] });
        m.get(k)!.names.push(`${p.name}${g.kind === "duty" && g.detail ? `（${g.detail === "主担当" ? "主" : "副"}）` : ""}`);
      }
    return Array.from(m.values()).sort((a, b) => ORDER.indexOf(a.g.kind) - ORDER.indexOf(b.g.kind) || a.g.label.localeCompare(b.g.label, "ja"));
  }, [people]);
  const shown = (people ?? []).filter((p) => !q || p.name.includes(q) || p.grants.some((g) => g.label.includes(q)));

  return (
    <div className="max-w-5xl space-y-4" data-assignments>
      <AdminHubTabs hub="roles" />
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="mr-auto text-2xl font-bold text-[#2F3A34]">📋 任せていること一覧</h1>
        <div role="tablist" aria-label="見方" className="flex gap-1 rounded-lg bg-[#ECE8E1] p-1">
          {(
            [
              ["person", "人ごと"],
              ["what", "任せることごと"],
            ] as const
          ).map(([k, l]) => (
            <button key={k} type="button" role="tab" aria-selected={mode === k} onClick={() => setMode(k)} className={`min-h-[40px] rounded-md px-3 text-sm ${mode === k ? "bg-white font-semibold text-[#2F3A34] shadow-sm" : "text-[#5F6B64]"}`}>
              {l}
            </button>
          ))}
        </div>
      </div>
      <p className="text-sm text-[#5F6B64]">だれに何を任せているかを、ここだけで確かめられます。変えるときは各行の「変更 →」から。</p>
      <div className="flex flex-wrap gap-2 text-[11px]">
        {ORDER.map((k) => (
          <span key={k} className={`rounded-full px-2 py-0.5 ${KIND[k].cls}`}>
            {KIND[k].title}
          </span>
        ))}
      </div>

      {people === null ? (
        <p className="text-sm text-[#5F6B64]">読み込み中…</p>
      ) : people.length === 0 ? (
        <p className="rounded-xl border border-[#E3DED6] bg-white p-4 text-sm text-[#5F6B64]">まだ、だれにも任せていません。</p>
      ) : mode === "person" ? (
        <>
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="🔎 名前・任せることで探す" aria-label="探す" className="min-h-[40px] w-full rounded-lg border border-[#DDD6CB] bg-white px-3 text-sm sm:w-72" />
          <div className="grid gap-3 md:grid-cols-2">
            {shown.map((p) => (
              <section key={p.userId} className="rounded-xl border border-[#E3DED6] bg-white p-3">
                <div className="mb-2 flex items-center gap-2">
                  <span aria-hidden className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#E4ECE2] text-sm font-semibold text-[#38443E]">
                    {p.name.slice(0, 1)}
                  </span>
                  <Link href={`/admin/staff-members/${encodeURIComponent(p.userId)}?view=roles`} className="flex-1 font-semibold text-[#2F3A34] hover:underline">
                    {p.name}
                  </Link>
                  <span className="text-xs text-[#5F6B64]">{p.grants.length}件</span>
                </div>
                {ORDER.map((k) => {
                  const list = p.grants.filter((g) => g.kind === k);
                  if (list.length === 0) return null;
                  return (
                    <div key={k} className="mt-2">
                      <p className={`mb-1 inline-block rounded-full px-2 py-0.5 text-[11px] ${KIND[k].cls}`}>{KIND[k].title}</p>
                      <ul className="space-y-1">
                        {list.map((g, i) => (
                          <li key={`${g.label}-${i}`} className="flex items-start gap-2 text-sm">
                            <span aria-hidden className="w-5 shrink-0 text-center">
                              {g.icon}
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="text-[#2F3A34]">{g.label}</span>
                              {g.detail && <span className="block text-xs text-[#5F6B64]">{g.detail}</span>}
                            </span>
                            <Link href={g.href} className="shrink-0 text-xs text-[#56705A] underline underline-offset-2">
                              変更 →
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </div>
                  );
                })}
              </section>
            ))}
          </div>
        </>
      ) : (
        <ul className="divide-y divide-[#F1EEE8] rounded-xl border border-[#E3DED6] bg-white">
          {byWhat.map(({ g, names }) => (
            <li key={`${g.kind}:${g.label}`} className="flex flex-wrap items-center gap-3 px-3 py-2.5">
              <span aria-hidden className="w-6 text-center text-lg">
                {g.icon}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium text-[#2F3A34]">{g.label}</span>
                <span className={`mt-0.5 inline-block rounded-full px-2 py-0.5 text-[10px] ${KIND[g.kind].cls}`}>{KIND[g.kind].title}</span>
              </span>
              <span className="text-sm text-[#38443E]">{names.join("・")}</span>
              <Link href={g.href} className="shrink-0 text-xs text-[#56705A] underline underline-offset-2">
                変更 →
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
