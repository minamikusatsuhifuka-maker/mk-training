"use client";

// 第84便: 🧑‍🤝‍🧑 みんなの担当・役割 — 誰が何を担当しているか・誰に相談すればよいかを、スタッフ全員で共有
// 業務からも、人からも探せる。中身は管理画面「みんなの担当・役割」で院長・事務長が決める（同じものがそのまま出る）。
// 役割を共有する場所で、連絡先・振り返り・ポートフォリオなどの個人情報は載せない。
import { AdminHubTabs } from "@/components/admin/StaffAdminTabs";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";
import type { Duty } from "@/lib/role-board";

const fmt = (ymd: string) => (ymd ? `${Number(ymd.slice(0, 4))}/${Number(ymd.slice(5, 7))}/${Number(ymd.slice(8, 10))}` : "");

function DutyCard({ d, me }: { d: Duty; me: string }) {
  const mine = d.members.some((m) => m.userId === me);
  return (
    <li className={`rounded-xl border bg-white p-3 ${mine ? "border-[#AFC1AD]" : "border-[#E3DED6]"}`}>
      <p className="text-[15px] font-semibold text-[#2F3A34]">
        {d.name}
        {mine && <span className="ml-2 rounded-full bg-[#E6ECE3] px-1.5 text-[11px] font-normal text-[#3F5442]">わたし</span>}
      </p>
      {d.summary && <p className="mt-0.5 text-sm text-[#4F5A54]">{d.summary}</p>}
      <div className="mt-2 flex flex-wrap gap-1.5 text-xs">
        {d.members.map((m) => (
          <Link key={m.userId} href={`/roles?person=${encodeURIComponent(m.userId)}`} className={`rounded-full px-2 py-0.5 ${m.kind === "main" ? "bg-[#56705A] text-white" : "border border-[#CCD8CA] text-[#3F5442]"}`}>
            {m.kind === "main" ? "主" : "副"}・{m.name}
          </Link>
        ))}
        {d.members.length === 0 && <span className="text-[#5F6B64]">担当者は未定</span>}
      </div>
      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#4F5A54]">
        {d.consult && <span>💬 相談先：{d.consult}</span>}
        {(d.from || d.to) && <span>🗓 {fmt(d.from) || "—"} 〜 {fmt(d.to) || ""}</span>}
      </div>
      {d.links.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {d.links.map((l) => (
            <Link key={l.href} href={l.href} className="rounded-md border border-[#E3DED6] bg-[#FBF8F3] px-2 py-1 text-xs text-[#38443E] hover:bg-[#F3F1EC]">
              {l.label} →
            </Link>
          ))}
        </div>
      )}
    </li>
  );
}

function RolesInner() {
  const params = useSearchParams();
  const person = params.get("person");
  const [data, setData] = useState<{ duties: Duty[]; me: string } | null>(null);
  const [tab, setTab] = useState<"duty" | "person">(person ? "person" : "duty");
  const [q, setQ] = useState("");
  useEffect(() => {
    fetch("/api/role-board", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { duties?: Duty[]; me?: string } | null) => setData({ duties: j?.duties ?? [], me: j?.me ?? "" }))
      .catch(() => setData({ duties: [], me: "" }));
  }, []);
  const duties = useMemo(() => {
    const s = q.trim();
    return (data?.duties ?? []).filter((d) => !s || `${d.name}${d.summary}${d.consult}${d.members.map((m) => m.name).join("")}`.includes(s));
  }, [data, q]);
  const people = useMemo(() => {
    const m = new Map<string, { name: string; list: { d: Duty; kind: string }[] }>();
    for (const d of duties) for (const mem of d.members) {
      const e = m.get(mem.userId) ?? { name: mem.name, list: [] };
      e.list.push({ d, kind: mem.kind });
      m.set(mem.userId, e);
    }
    return [...m.entries()].filter(([id]) => !person || id === person).sort((a, b) => a[1].name.localeCompare(b[1].name, "ja"));
  }, [duties, person]);

  const tabBtn = (k: typeof tab, label: string) => (
    <button type="button" onClick={() => setTab(k)} aria-pressed={tab === k} className={`rounded-md px-3 py-1.5 text-sm ${tab === k ? "bg-white font-semibold shadow-sm" : "text-[#4F5A54]"}`}>
      {label}
    </button>
  );
  return (
    <div className="mx-auto max-w-3xl space-y-4 p-4 md:p-6">
      {/* 第98便: 管理者には、管理画面の担当・役割と同じタブを出す（スタッフには出ない） */}
      <AdminHubTabs hub="roles" />
      <div>
        <h1 className="text-lg font-bold text-[#2F3A34]">🧑‍🤝‍🧑 みんなの担当・役割</h1>
        <p className="mt-1 text-sm text-[#4F5A54]">誰が何を担当しているか、誰に相談すればよいかが分かります。</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <div className="inline-flex gap-1 rounded-lg bg-[#F3F0EA] p-1">
          {tabBtn("duty", "業務から")}
          {tabBtn("person", "人から")}
        </div>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="🔎 業務・名前で探す" className="min-w-0 flex-1 rounded-lg border border-[#DDD6CB] bg-white px-3 py-2 text-sm" />
      </div>
      {person && (
        <Link href="/roles" className="inline-block text-sm text-[#38443E] underline underline-offset-2">
          ← みんなの一覧に戻る
        </Link>
      )}
      {data === null ? (
        <p className="text-sm text-[#5F6B64]">読み込み中…</p>
      ) : data.duties.length === 0 ? (
        <p className="rounded-xl border border-[#E3DED6] bg-white p-4 text-sm text-[#5F6B64]">まだ登録されていません。管理者が登録すると、ここに出ます。</p>
      ) : tab === "duty" ? (
        <ul className="space-y-2">
          {duties.map((d) => (
            <DutyCard key={d.id} d={d} me={data.me} />
          ))}
        </ul>
      ) : (
        <ul className="space-y-2">
          {people.map(([id, p]) => (
            <li key={id} className="rounded-xl border border-[#E3DED6] bg-white p-3">
              <p className="text-[15px] font-semibold text-[#2F3A34]">
                {p.name}
                {id === data.me && <span className="ml-2 rounded-full bg-[#E6ECE3] px-1.5 text-[11px] font-normal text-[#3F5442]">わたし</span>}
              </p>
              <div className="mt-1 flex flex-wrap gap-1.5 text-xs">
                {p.list.map(({ d, kind }) => (
                  <span key={d.id} className={`rounded-full px-2 py-0.5 ${kind === "main" ? "bg-[#E6ECE3] text-[#3F5442]" : "border border-[#E3DED6] text-[#4F5A54]"}`}>
                    {d.name}
                    {kind === "sub" ? "（副）" : ""}
                  </span>
                ))}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function RolesPage() {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-[#5F6B64]">読み込み中…</p>}>
      <RolesInner />
    </Suspense>
  );
}
