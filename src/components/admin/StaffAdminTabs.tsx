"use client";

// 第94便: スタッフまわりの画面を1つにまとめるタブ（名簿・連絡先・ポートフォリオ・アカウント・項目の設定）。
// どの画面を開いても同じ並びのタブが上に出て、迷わず行き来できる。出すのは管理者だけ（任された幹部には出さない）。
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

export const STAFF_HUB_TABS = [
  { href: "/admin/staff-members", label: "👥 名簿・一人ずつ" },
  { href: "/staff-contacts", label: "📇 連絡先" },
  { href: "/staff-growth", label: "📄 ポートフォリオ" },
  { href: "/admin/staff-accounts", label: "🔐 アカウント" },
  { href: "/admin/profile-fields", label: "⚙️ 項目の設定" },
] as const;

export function StaffAdminTabs() {
  const pathname = usePathname() ?? "";
  const [admin, setAdmin] = useState(false);
  useEffect(() => {
    let alive = true;
    fetch("/api/admin/my-items", { cache: "no-store", credentials: "same-origin" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { isAdmin?: boolean } | null) => alive && setAdmin(!!j?.isAdmin))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);
  if (!admin) return null;
  const active = [...STAFF_HUB_TABS].sort((a, b) => b.href.length - a.href.length).find((t) => pathname === t.href || pathname.startsWith(`${t.href}/`))?.href;
  return (
    <nav aria-label="スタッフ管理の切り替え" className="mb-4 -mx-1 overflow-x-auto" data-staff-hub-tabs>
      <p className="mb-1 px-1 text-xs font-semibold text-[#56705A]">スタッフ管理</p>
      <div className="flex min-w-max gap-1 rounded-xl border border-[#E3DED6] bg-[#F4F2EE] p-1">
        {STAFF_HUB_TABS.map((t) => (
          <Link
            key={t.href}
            href={t.href}
            aria-current={active === t.href ? "page" : undefined}
            className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-sm ${active === t.href ? "bg-white font-semibold text-[#2F3A34] shadow-sm" : "text-[#5F6B64] hover:text-[#2F3A34]"}`}
          >
            {t.label}
          </Link>
        ))}
      </div>
    </nav>
  );
}
