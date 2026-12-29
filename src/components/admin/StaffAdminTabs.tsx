"use client";

// 第94便: スタッフまわりの画面を1つにまとめるタブ（名簿・連絡先・ポートフォリオ・アカウント・項目の設定）。
// どの画面を開いても同じ並びのタブが上に出て、迷わず行き来できる。出すのは管理者だけ（任された幹部には出さない）。
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

export const STAFF_HUB_TABS = [
  { href: "/admin/staff-members", label: "👥 スタッフ一覧" },
  { href: "/staff-contacts", label: "📇 連絡先" },
  { href: "/staff-growth", label: "📄 ポートフォリオ" },
  { href: "/admin/staff-accounts", label: "🔐 アカウント" },
  { href: "/admin/profile-fields", label: "⚙️ 項目の設定" },
] as const;

// 第98便: 担当・役割まわり（みんなの担当・役割／任せる機能と育成の担当／スタッフの画面での見え方）も同じ形のタブに
export const ROLES_HUB_TABS = [
  // 第104便: だれに何を任せているかを1か所で（読むだけ）
  { href: "/admin/assignments", label: "🔑 任せること" },
  { href: "/admin/delegation/table", label: "📋 権限の一覧表" },
  { href: "/admin/role-board", label: "🧑‍🤝‍🧑 みんなの担当・役割" },
  { href: "/roles", label: "👀 スタッフの画面での見え方" },
] as const;

// 第103便: 人材育成も2つのまとまりのタブに（1on1の準備／成長の仕組み）
export const ONE_ON_ONE_HUB_TABS = [
  { href: "/admin/one-on-one-slots", label: "🗓 1on1の日程" },
  { href: "/admin/presurvey-answers", label: "📝 事前アンケートの回答" },
  { href: "/admin/presurvey", label: "✏️ 事前アンケートの質問" },
] as const;
export const GROWTH_HUB_TABS = [
  { href: "/admin/michishirube", label: "🧭 成長の道しるべ" },
  // 第119便: スタッフが入れた講座を承認すると、道しるべ・必須の学びに反映
  { href: "/admin/learning-approvals", label: "✅ 承認（休暇・講座・資格）" },
  { href: "/admin/expert", label: "⭐ エキスパート要件" },
  { href: "/staff-growth/courses", label: "🗂 講座" },
  { href: "/admin/needs-overview", label: "💗 欲求の一覧" },
  { href: "/admin/people-training/guide", label: "📘 欲求別ガイド" },
  { href: "/admin/people-training", label: "🎓 人材育成研修" },
] as const;

const HUBS = {
  staff: { title: "スタッフ管理", tabs: STAFF_HUB_TABS },
  roles: { title: "担当・役割管理", tabs: ROLES_HUB_TABS },
  oneonone: { title: "人材育成 › 1on1の準備", tabs: ONE_ON_ONE_HUB_TABS },
  growth: { title: "人材育成 › 成長の仕組み", tabs: GROWTH_HUB_TABS },
} as const;

export function StaffAdminTabs() {
  return <AdminHubTabs hub="staff" />;
}

export function AdminHubTabs({ hub }: { hub: keyof typeof HUBS }) {
  const { title, tabs } = HUBS[hub];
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
  const active = [...tabs].sort((a, b) => b.href.length - a.href.length).find((t) => pathname === t.href || pathname.startsWith(`${t.href}/`))?.href;
  return (
    <nav aria-label={`${title}の切り替え`} className="mb-4 -mx-1 overflow-x-auto" data-admin-hub-tabs={hub}>
      <p className="mb-1 px-1 text-xs font-semibold text-[#56705A]">{title}</p>
      <div className="flex min-w-max gap-1 rounded-xl border border-[#E3DED6] bg-[#F4F2EE] p-1">
        {tabs.map((t) => (
          <Link
            key={t.href}
            href={t.href}
            aria-current={active === t.href ? "page" : undefined}
            className={`inline-flex min-h-[40px] pointer-coarse:min-h-[44px] items-center whitespace-nowrap rounded-lg px-3 text-sm ${active === t.href ? "bg-white font-semibold text-[#2F3A34] shadow-sm" : "text-[#5F6B64] hover:text-[#2F3A34]"}`}
          >
            {t.label}
          </Link>
        ))}
      </div>
    </nav>
  );
}
