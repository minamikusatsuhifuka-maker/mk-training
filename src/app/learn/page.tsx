"use client";

// 第109便: 📚 学びの棚 — 25項目を4つの棚に。見られる項目（機能スイッチ・準備中を反映）だけを並べる。
import Link from "next/link";
import { useResolvedNav } from "@/lib/use-nav";
import { LEARN_SHELVES } from "@/lib/staff-hubs";

export default function LearnShelvesPage() {
  const resolved = useResolvedNav();
  const items = new Map(resolved.flatMap((c) => c.items).map((i) => [i.key, i]));
  return (
    <div className="mx-auto max-w-5xl space-y-5 p-1">
      <div>
        <h1 className="text-2xl font-bold text-[#2F3A34]">📚 学びの棚</h1>
        <p className="mt-1 text-sm text-[#5F6B64]">知りたいことの棚から選んでください。分からないことは「🤖 AI院長」「医療・研修AI」に聞けます。</p>
      </div>
      {LEARN_SHELVES.map((s) => {
        const list = s.keys.map((k) => items.get(k)).filter((i): i is NonNullable<typeof i> => !!i);
        if (list.length === 0) return null;
        return (
          <section key={s.id}>
            <h2 className="text-base font-semibold text-[#2F3A34]">{s.title}</h2>
            <p className="mb-2 text-xs text-[#5F6B64]">{s.desc}</p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
              {list.map((i) => {
                const m = i.label.match(/^(\p{Extended_Pictographic}\uFE0F?)\s*(.*)$/u);
                return (
                  <Link key={i.key} href={i.href} className="flex min-h-[80px] flex-col justify-center rounded-xl border border-[#E3DED6] bg-white p-3 hover:bg-[#FAF8F4]">
                    <span className="text-2xl" aria-hidden>
                      {m ? m[1] : "📘"}
                    </span>
                    <span className="mt-1 text-sm font-medium text-[#2F3A34]">{m ? m[2] : i.label}</span>
                  </Link>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}
