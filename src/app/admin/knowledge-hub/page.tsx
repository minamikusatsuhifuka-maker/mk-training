// 第106便: 📚 知識・資料 — 14の管理画面を、アイコンの一覧で1画面に（左メニューはこの1項目だけ）
import Link from "next/link";
import { ADMIN_ITEMS } from "@/lib/admin-items";

const GROUPS: { title: string; keys: string[] }[] = [
  { title: "院の知識・理念", keys: ["knowledge-system", "ai-background", "knowledge"] },
  { title: "診療の知識", keys: ["diseases", "drugs", "contraindications", "interactions", "pregnancy", "biologics", "medical-fees"] },
  { title: "美容・カウンセリング", keys: ["cosmetic", "skincare", "counseling"] },
  { title: "学びの確認", keys: ["quiz"] },
];

export default function KnowledgeHubPage() {
  return (
    <div className="max-w-5xl space-y-5">
      <h1 className="text-2xl font-bold text-[#2F3A34]">📚 知識・資料</h1>
      {GROUPS.map((g) => (
        <section key={g.title}>
          <h2 className="mb-2 text-sm font-semibold text-[#56705A]">{g.title}</h2>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
            {g.keys
              .map((k) => ADMIN_ITEMS.find((i) => i.key === k))
              .filter((i): i is (typeof ADMIN_ITEMS)[number] => !!i)
              .map((i) => {
                const [icon, ...rest] = i.label.split(" ");
                return (
                  <Link key={i.key} href={i.href} className="flex min-h-[88px] flex-col justify-center rounded-xl border border-[#E3DED6] bg-white p-3 hover:bg-[#FAF8F4]">
                    <span className="text-2xl" aria-hidden>
                      {icon}
                    </span>
                    <span className="mt-1 text-sm font-medium text-[#2F3A34]">{rest.join(" ").replace(/管理$/, "")}</span>
                  </Link>
                );
              })}
          </div>
        </section>
      ))}
    </div>
  );
}
