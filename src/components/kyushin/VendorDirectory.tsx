"use client";

// 第171便: 📞 関係先・設備の連絡先（スタッフ全員）— 関係先の名簿で「スタッフにも見せる」にした方と、設備
import { useEffect, useState } from "react";
import type { GiftEquipment, StaffContact } from "@/lib/gifts";

export function VendorDirectory() {
  const [d, setD] = useState<{ contacts: StaffContact[]; equipment: GiftEquipment[] } | null>(null);
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open || d) return;
    fetch("/api/contacts-directory", { cache: "no-store", credentials: "same-origin" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => setD(j ?? { contacts: [], equipment: [] }))
      .catch(() => setD({ contacts: [], equipment: [] }));
  }, [open, d]);
  const hit = (t: string) => !q || t.toLowerCase().includes(q.toLowerCase());
  const contacts = (d?.contacts ?? []).filter((c) => hit([c.org, c.name, c.dept, c.whatFor, c.staffInCharge].join(" ")));
  const equipment = (d?.equipment ?? []).filter((e) => hit([e.name, e.model, e.place, e.staffInCharge].join(" ")));
  const orgOf = (id: string) => {
    const c = d?.contacts.find((x) => x.id === id);
    return c ? [c.org, c.name].filter(Boolean).join(" ") : "";
  };
  return (
    <details className="rounded-xl border border-[#E3DED6] bg-white p-3" onToggle={(e) => setOpen((e.target as HTMLDetailsElement).open)} data-vendor-directory>
      <summary className="min-h-[44px] cursor-pointer content-center text-sm font-semibold text-[#2F3A34]">📞 関係先・設備の連絡先</summary>
      <div className="mt-2 space-y-3 text-sm">
        <input className="h-11 w-full rounded-lg border border-[#DDD6CB] px-3" value={q} onChange={(e) => setQ(e.target.value)} placeholder="会社名・設備・担当でさがす" aria-label="さがす" />
        {!d && <p className="text-xs text-[#8A938D]">読み込み中…</p>}
        {d && (
          <>
            <section className="space-y-1">
              <p className="text-xs font-semibold text-[#5F6B64]">関係先（{contacts.length}）</p>
              {contacts.length === 0 && <p className="text-xs text-[#8A938D]">まだありません</p>}
              {contacts.map((c) => (
                <div key={c.id} className="rounded-lg border border-[#EFEBE4] p-2">
                  <p className="font-semibold">
                    {c.org}
                    {c.name && <span className="ml-1 font-normal">{c.name}</span>}
                    {c.dept && <span className="ml-1 text-xs text-[#8A938D]">{c.dept}</span>}
                  </p>
                  {c.whatFor && <p className="text-xs text-[#5F6B64]">{c.whatFor}</p>}
                  <div className="mt-1 flex flex-wrap gap-2 text-xs">
                    {c.tel && (
                      <a href={`tel:${c.tel}`} className="inline-flex min-h-[44px] items-center rounded-full border border-[#DDD6CB] px-3">
                        📞 {c.tel}
                      </a>
                    )}
                    {c.mobile && (
                      <a href={`tel:${c.mobile}`} className="inline-flex min-h-[44px] items-center rounded-full border border-[#DDD6CB] px-3">
                        📱 {c.mobile}
                      </a>
                    )}
                    {c.email && (
                      <a href={`mailto:${c.email}`} className="inline-flex min-h-[44px] items-center rounded-full border border-[#DDD6CB] px-3">
                        ✉ {c.email}
                      </a>
                    )}
                  </div>
                  {(c.howToContact || c.staffInCharge) && (
                    <p className="mt-1 text-xs text-[#5F6B64]">
                      {c.howToContact}
                      {c.staffInCharge && `　院内の担当：${c.staffInCharge}`}
                    </p>
                  )}
                </div>
              ))}
            </section>
            <section className="space-y-1">
              <p className="text-xs font-semibold text-[#5F6B64]">設備（{equipment.length}）</p>
              {equipment.length === 0 && <p className="text-xs text-[#8A938D]">まだありません</p>}
              {equipment.map((e) => (
                <div key={e.id} className="rounded-lg border border-[#EFEBE4] p-2">
                  <p className="font-semibold">
                    {e.name}
                    {e.model && <span className="ml-1 text-xs font-normal text-[#8A938D]">{e.model}</span>}
                  </p>
                  <p className="text-xs text-[#5F6B64]">{[e.place && `置き場所：${e.place}`, orgOf(e.contactId) && `連絡先：${orgOf(e.contactId)}`, e.staffInCharge && `院内の担当：${e.staffInCharge}`].filter(Boolean).join("　")}</p>
                  {e.note && <p className="mt-1 whitespace-pre-wrap text-xs text-[#8A938D]">{e.note}</p>}
                </div>
              ))}
            </section>
          </>
        )}
      </div>
    </details>
  );
}
