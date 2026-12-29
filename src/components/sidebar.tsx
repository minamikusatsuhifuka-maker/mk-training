"use client";

import { IdeaButton } from "@/components/ideas/IdeaButton";
import Link from "next/link";
import { useEffect, useState } from "react";
import { PORTAL_CATEGORIES } from "@/lib/portal-categories";
import { PresurveyNavMark } from "@/components/OneOnOneSchedule";
import { NoticesNavMark } from "@/components/notices/NoticesAlerts";
import { usePathname } from "next/navigation";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { useResolvedNav } from "@/lib/use-nav";
import { UserMenu } from "@/components/UserMenu";
import { useUnreadCount } from "@/components/NotifyBell";
import { FavoritesNavSection } from "@/components/FavoritesNavSection";
import { NavTabSwitch, ShowAllMenusLink, useNavTabValue } from "@/components/NavTabs";
import { GatedNavLink, filterNavForViewer, useGatedAccess } from "@/components/GatedNavLinks";
import { useSidebarAccordion } from "@/lib/sidebar-accordion";
/**
 * 203（院長の返答）: 保存された設定では「準備中」で、院長・検証用アカウントだけが
 * プレビューで開けている項目に付ける小さな印。スタッフにはそもそも項目が出ない。
 */
function PreviewMark({ on }: { on?: true }) {
  if (!on) return null;
  return (
    <span
      className="ml-1 shrink-0 rounded bg-amber-100 px-1 text-[10px] font-medium text-amber-800 align-middle"
      data-nav-preview
      title="準備中：スタッフには表示されていません"
    >
      準備中
    </span>
  );
}


const toneOf = (id: string) => PORTAL_CATEGORIES.find((c) => c.id === id)?.tone ?? "bg-gray-50 border-gray-200";
const splitIcon = (label: string): { icon: string; name: string } => {
  const m = label.match(/^(\p{Extended_Pictographic}[\uFE0F\u200D\p{Extended_Pictographic}]*)\s*(.*)$/u);
  return m ? { icon: m[1], name: m[2] || label } : { icon: "", name: label };
};

/** 第77便: 左のメニュー（ホームの9つのカテゴリーと同じ名前・アイコン・色・順番。カテゴリーを押すと中が開く） */
export function Sidebar() {
  const pathname = usePathname();
  // 262: 任された人にだけ出る項目は、グループに置かれていればその中に、置かれていなければいちばん下に出す
  const gatedAccess = useGatedAccess();
  const { sections: navSections, bottom: gatedBottom } = filterNavForViewer(useResolvedNav(), gatedAccess);
  // 166: カテゴリの開閉（第77便: 既定は閉じる・今いるページのカテゴリーは開く）
  const { isOpen, toggle } = useSidebarAccordion(navSections, pathname);
  const navTab = useNavTabValue();
  const unread = useUnreadCount();
  // 第77便: PCではメニューを細くたためる（この端末に覚える）
  const [narrow, setNarrow] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => {
      try {
        setNarrow(localStorage.getItem("sidebar_narrow") === "1");
      } catch {
        /* 既定は広げる */
      }
    }, 0);
    return () => clearTimeout(t);
  }, []);
  const setNarrowSaved = (v: boolean) => {
    setNarrow(v);
    try {
      localStorage.setItem("sidebar_narrow", v ? "1" : "0");
    } catch {
      /* 覚えられなくても動く */
    }
  };
  const home = navSections.find((x) => x.id === "home");
  // 第123便: ホームの9つのカテゴリーと同じ並び・アイコンで出す（中身がまだ外部リンクと準備中だけのカテゴリーも出す）
  const navCats = navSections.filter((x) => x.id !== "home");
  const cats = [
    ...PORTAL_CATEGORIES.map((pc) => navCats.find((c) => c.id === pc.id) ?? { id: pc.id, label: `${pc.icon} ${pc.name}`, items: [] as (typeof navCats)[number]["items"] }),
    ...navCats.filter((c) => !PORTAL_CATEGORIES.some((pc) => pc.id === c.id)),
  ];
  const catIcon = (id: string, label: string) => splitIcon(label).icon || PORTAL_CATEGORIES.find((c) => c.id === id)?.icon || "•";
  const catName = (id: string, label: string) => PORTAL_CATEGORIES.find((c) => c.id === id)?.name || splitIcon(label).name;
  const extrasOf = (id: string) => (PORTAL_CATEGORIES.find((c) => c.id === id)?.entries ?? []).filter((e): e is Exclude<typeof e, string> => typeof e !== "string");

  const itemLink = (item: (typeof navSections)[number]["items"][number]) => {
    if (item.gated) return <GatedNavLink item={item} badge={gatedAccess[item.key]?.badge} variant="sidebar" />;
    if (item.external) {
      return (
        <a
          href={item.href}
          target="_blank"
          rel="noopener noreferrer"
          title={`${item.label}（外部サイト・新しいタブで開きます）`}
          className="flex items-center gap-1 rounded-md px-2 py-1.5 text-[13.5px] text-[#38443E] hover:bg-[#F3F1EC]"
        >
          <span className="min-w-0 truncate">{item.label}</span>
          <PreviewMark on={item.preview} />
          <span aria-hidden="true" className="shrink-0 text-[11px] text-[#6B756F]">↗</span>
        </a>
      );
    }
    const active = pathname === item.href;
    return (
      <Link
        href={item.href}
        aria-current={active ? "page" : undefined}
        className={`flex items-center gap-1 rounded-md px-2 py-1.5 text-[13.5px] transition-colors ${
          active ? "bg-[#E4ECE2] font-semibold text-[#2F3A34] shadow-[inset_3px_0_0_#789480]" : "text-[#38443E] hover:bg-[#F3F1EC]"
        }`}
      >
        <span className="min-w-0 truncate">{item.label}</span>
        <PreviewMark on={item.preview} />
        <PresurveyNavMark href={item.href} />
        <NoticesNavMark href={item.href} />
      </Link>
    );
  };

  if (narrow) {
    return (
      <aside className="w-14 shrink-0 border-r border-border bg-[var(--sidebar)] flex flex-col items-center gap-1 h-[100dvh] sticky top-0 py-3" aria-label="メニュー（たたんだ状態）">
        <button type="button" onClick={() => setNarrowSaved(false)} className="mb-2 h-10 w-10 rounded-lg text-lg text-[#38443E] hover:bg-[#F3F1EC]" title="メニューを広げる" aria-label="メニューを広げる">
          »
        </button>
        <Link href="/" className="flex h-10 w-10 items-center justify-center rounded-lg text-xl hover:bg-[#F3F1EC]" title="ホーム">
          🏠
        </Link>
        <Link href="/messages" className="relative flex h-10 w-10 items-center justify-center rounded-lg text-xl hover:bg-[#F3F1EC]" title={unread > 0 ? `未読の連絡 ${unread}件` : "お知らせ・通知"}>
          🔔
          {unread > 0 && <span className="absolute -right-0.5 -top-0.5 min-w-[16px] rounded-full bg-[#C2574F] px-1 text-center text-[10px] font-bold leading-4 text-white">{unread > 99 ? "99+" : unread}</span>}
        </Link>
        {cats.map((c) => {
          const icon = catIcon(c.id, c.label);
          const name = catName(c.id, c.label);
          return (
            <button
              key={c.id}
              type="button"
              title={name}
              aria-label={name}
              onClick={() => {
                setNarrowSaved(false);
                if (!isOpen(c.id)) toggle(c.id);
              }}
              className={`flex h-10 w-10 items-center justify-center rounded-lg border text-lg ${toneOf(c.id)}`}
            >
              {icon}
            </button>
          );
        })}
      </aside>
    );
  }

  return (
    <aside className="w-60 shrink-0 border-r border-border bg-[var(--sidebar)] flex flex-col h-[100dvh] sticky top-0 overflow-hidden">
      <div className="flex items-start justify-between gap-2 px-4 pb-3 pt-5">
        <Link href="/" className="block min-w-0">
          <p className="text-[15px] font-bold leading-tight text-[#38443E]">南草津皮フ科</p>
          <p className="text-[12px] font-semibold tracking-[0.18em] text-[#5F6B64]">STAFF PORTAL</p>
        </Link>
        <button type="button" onClick={() => setNarrowSaved(true)} className="h-8 w-8 shrink-0 rounded-lg text-[#5F6B64] hover:bg-[#F3F1EC]" title="メニューをたたむ" aria-label="メニューをたたむ">
          «
        </button>
      </div>
      <div className="px-3 pb-2">
        <NavTabSwitch />
      </div>
      <Separator />
      {/* 第12便: min-h-0 が無いと項目が多いとき下の欄が画面の外に押し出される。メニューの部分だけスクロールする */}
      <ScrollArea className="flex-1 min-h-0 px-3 py-3">
        <nav className="space-y-1">
          {navTab === "fav" ? (
            <div>
              <FavoritesNavSection items={[...navSections.flatMap((x) => x.items), ...gatedBottom]} pathname={pathname} gatedAccess={gatedAccess} variant="sidebar" />
              <ShowAllMenusLink />
            </div>
          ) : (
            <>
              {/* 上：ホーム・お知らせなど（いつも開いている） */}
              {/* 第137便: 全メニューでもホームをいちばん上に（どの画面からも戻れる） */}
              {!home?.items.some((i) => i.key === "/") && (
                <Link href="/" aria-current={pathname === "/" ? "page" : undefined} className={`mb-0.5 flex items-center gap-1 rounded-md px-2 py-1.5 text-[13.5px] ${pathname === "/" ? "bg-[#E4ECE2] font-semibold text-[#2F3A34] shadow-[inset_3px_0_0_#789480]" : "text-[#38443E] hover:bg-[#F3F1EC]"}`}>
                  🏠 ホーム
                </Link>
              )}
              {home && (
                <ul className="mb-2 space-y-0.5">
                  {[...home.items].sort((a, b) => (a.key === "/" ? -1 : b.key === "/" ? 1 : 0)).map((item) => (
                    <li key={item.key}>
                      {itemLink(item)}
                      {/* 第78便: 右上のベルをここに統合（未読の連絡があるときだけ、お知らせの下に件数） */}
                      {item.key === "/notices" && unread > 0 && (
                        <Link href="/messages" className="ml-6 mt-0.5 flex items-center gap-1.5 rounded-md px-2 py-1 text-[12.5px] text-[#38443E] hover:bg-[#F3F1EC]">
                          <span aria-hidden="true">🔔</span>未読の連絡
                          <span className="ml-auto min-w-[20px] rounded-full bg-[#C2574F] px-1.5 text-center text-[11px] font-bold leading-[18px] text-white">{unread > 99 ? "99+" : unread}</span>
                        </Link>
                      )}
                    </li>
                  ))}
                </ul>
              )}
              {/* 中央：9つのカテゴリー（押すと中が開く） */}
              {cats.map((section) => {
                const icon = catIcon(section.id, section.label);
                const name = catName(section.id, section.label);
                const open = isOpen(section.id);
                return (
                  <div key={section.id}>
                    <button
                      type="button"
                      onClick={() => toggle(section.id)}
                      aria-expanded={open}
                      className={`flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left transition-colors ${open ? "bg-[#F3F1EC]" : "hover:bg-[#F3F1EC]"}`}
                    >
                      <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border text-base ${toneOf(section.id)}`} aria-hidden="true">
                        {icon}
                      </span>
                      <span className="min-w-0 flex-1 truncate text-[14px] font-semibold text-[#38443E]">{name}</span>
                      <span className={`text-xs text-[#789480] transition-transform ${open ? "rotate-90" : ""}`} aria-hidden="true">
                        ›
                      </span>
                    </button>
                    {open && (
                      <ul className="mb-1 ml-[1.15rem] mt-0.5 space-y-0.5 border-l border-[#E3DED6] pl-2">
                        {section.items.map((item) => (
                          <li key={item.key}>{itemLink(item)}</li>
                        ))}
                        {/* 第123便: ホームのタイルと同じく、外部リンクと準備中も出す */}
                        {extrasOf(section.id).map((e, i) =>
                          "ext" in e ? (
                            <li key={`x${i}`}>
                              <a href={e.ext} target="_blank" rel="noopener noreferrer" className="flex min-h-[36px] items-center rounded-md px-2 text-[13.5px] text-[#38443E] hover:bg-[#F3F1EC]">
                                {e.label.replace(/^\p{Extended_Pictographic}\s*/u, "")} <span className="ml-1 text-[11px] text-gray-500">↗</span>
                              </a>
                            </li>
                          ) : (
                            <li key={`s${i}`} className="flex min-h-[32px] items-center px-2 text-[12.5px] text-gray-500">
                              {e.soon}
                              <span className="ml-1 shrink-0 rounded-full bg-gray-100 px-1.5 text-[10px]">準備中</span>
                            </li>
                          )
                        )}
                      </ul>
                    )}
                  </div>
                );
              })}
              {/* 第85便: 任された機能は「私の担当・役割」の中にまとめた（左のメニューに重ねて出さない。お気に入りには登録できる） */}
            </>
          )}
        </nav>
      </ScrollArea>

      {/* 下：使い方・ヘルプ／ログイン中の名前・役割（押すと個人の設定） */}
      <Separator />
      <div className="space-y-0.5 px-3 py-2">
        <Link href="/guide" className="flex items-center gap-2 rounded-md px-2 py-1.5 text-[13px] text-[#38443E] hover:bg-[#F3F1EC]">
          <span aria-hidden="true">❓</span>使い方・ヘルプ
        </Link>
        {/* 第133便: 💡 改善提案（PCはここから。右下の丸いボタンはスマホ・タブレットだけ） */}
        <IdeaButton variant="menu" />
      </div>
      <Separator />
      <div className="px-3 py-2">
        <UserMenu />
      </div>
    </aside>
  );
}
