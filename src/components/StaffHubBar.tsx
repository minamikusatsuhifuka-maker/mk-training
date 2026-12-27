"use client";

// 第109便: スタッフの画面の「まとまり」のタブ。1on1・成長は上のタブで行き来、学びの各画面は「📚 学びの棚」に戻れる。
// どのページに出すかは pathname だけで決める（各ページを書き換えない）。
import Link from "next/link";
import { usePathname } from "next/navigation";
import { MASTER_ITEMS } from "@/lib/nav";
import { hubOf, shelfOf } from "@/lib/staff-hubs";

const labelOf = (key: string) => (MASTER_ITEMS as { key: string; label: string; href: string }[]).find((i) => i.key === key);

export function StaffHubBar() {
  const pathname = usePathname() ?? "";
  const hub = hubOf(pathname);
  const shelf = hub ? null : shelfOf(pathname);
  if (!hub && !shelf) return null;
  const tabs = hub
    ? hub.tabs
    : shelf!.keys.map((k) => {
        const it = labelOf(k);
        return { href: it?.href ?? k, label: it?.label ?? k };
      });
  const title = hub ? hub.title : `📚 学びの棚 › ${shelf!.title}`;
  return (
    <nav aria-label={`${title}の切り替え`} className="mb-3 -mx-1 overflow-x-auto px-1" data-staff-hub={hub?.id ?? shelf?.id}>
      <p className="mb-1 text-xs font-semibold text-[#56705A]">
        {shelf ? (
          <>
            <Link href="/learn" className="underline underline-offset-2">📚 学びの棚</Link> › {shelf.title}
          </>
        ) : (
          title
        )}
      </p>
      <div className="flex min-w-max gap-1 rounded-xl border border-[#E3DED6] bg-[#F4F2EE] p-1">
        {tabs.map((t) => {
          const active = t.href === pathname || t.href.split("?")[0] === pathname;
          return (
            <Link
              key={t.href}
              href={t.href}
              aria-current={active ? "page" : undefined}
              className={`inline-flex min-h-[40px] pointer-coarse:min-h-[44px] items-center whitespace-nowrap rounded-lg px-3 text-sm ${active ? "bg-white font-semibold text-[#2F3A34] shadow-sm" : "text-[#5F6B64] hover:text-[#2F3A34]"}`}
            >
              {t.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
