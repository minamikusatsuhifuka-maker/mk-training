"use client";

// サイドバー・モバイルヘッダ・ドロワー本体（指示書161で AppShell から分離）
//
// 【なぜ分けたか】
// ここは useResolvedNav()＝**機能一覧（メニュー定義）** を読み込む。
// 以前は AppShell 本体に置いていたため、ログイン画面でも同じチャンクが配られ、
// 未ログインの人がダウンロードしたJSの中に全機能の名前が入っていた
// （指示書161 4-3「サイドメニュー（機能一覧）は出さない」に反する）。
// この階層を dynamic import に切り出すことで、/login と /reset-password では
// このチャンク自体が要求されない。

import { IdeaButton } from "@/components/ideas/IdeaButton";
import { hideHubChildren } from "@/lib/staff-hubs";
import { StaffHubBar } from "@/components/StaffHubBar";
import { PaperPlaneLayer } from "@/components/PaperPlane";
import { NotifyToasts } from "@/components/NotifyToasts";
import { useState } from "react";
import { RouteSkeleton } from "@/components/RouteSkeleton";
import { NeedsDirectorNoticeDialog } from "@/components/NeedsDirectorNotice";
import { useNavPending } from "@/components/NavFeedback";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { PresurveyNavMark } from "@/components/OneOnOneSchedule";
import { NoticesNavMark } from "@/components/notices/NoticesAlerts";
import { Sidebar } from "@/components/sidebar";
import { useResolvedNav } from "@/lib/use-nav";
import { NotifyBell } from "@/components/NotifyBell";
import { PORTAL_CATEGORIES } from "@/lib/portal-categories";
import { FavoritesNavSection } from "@/components/FavoritesNavSection";
import { BackBar } from "@/components/BackBar";
import { UserMenu } from "@/components/UserMenu";
import { NavTabSwitch, ShowAllMenusLink, useNavTabValue } from "@/components/NavTabs";
import { GatedNavLink, filterNavForViewer, useGatedAccess } from "@/components/GatedNavLinks";
import type { ResolvedCategory } from "@/lib/nav";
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


export default function AppShellInner({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const resolvedNav = useResolvedNav();
  // 速度: 押した瞬間にスケルトンへ切り替える（メニューのリンクの先読みは next/link の標準＝見えたとき・カーソルを合わせたとき）
  const navPending = useNavPending();

  return (
    <div className="flex min-h-full">
      {/* Desktop sidebar（第123便: タブレット縦〈1024px未満〉は上の帯＋メニューにして、画面の幅を中身に使う） */}
      <div className="hidden lg:block">
        <Sidebar />
      </div>

      {/* Mobile header + drawer */}
      {/* min-w-0: flex項目のmin-width:autoが子の内在幅で最小幅を張るのを防ぐ（指示書92）。
          これが無いと歩みグラフ等の幅広コンテンツが狭画面でviewportを超えて膨張し、
          body{overflow-x:hidden}に右端を切られてスクロールで末尾に到達できなくなる。 */}
      <div className="flex-1 min-w-0 min-h-screen flex flex-col">
        <header className="lg:hidden bg-teal text-white px-4 py-3 flex items-center justify-between sticky top-0 z-40">
          <button type="button" onClick={() => setMenuOpen(true)} className="text-xl min-w-[44px] min-h-[44px] flex items-center justify-center">
            ☰
          </button>
          <Link href="/" className="font-bold text-sm">南草津皮フ科 STAFF PORTAL</Link>
          {/* 第77便: スマホは右上に通知と自分（押すとメニューの下の「名前」から設定・管理画面・ログアウト） */}
          <div className="flex items-center">
            <NotifyBell dark />
            <button type="button" onClick={() => setMenuOpen(true)} aria-label="自分のメニュー（マイプロフィール・設定・ログアウト）" className="inline-flex h-10 w-10 items-center justify-center rounded-full text-lg hover:bg-white/10">
              👤
            </button>
          </div>
        </header>

        {/* Mobile overlay */}
        {menuOpen && (
          <div className="lg:hidden fixed inset-0 z-50 flex">
            <div className="w-[16.25rem] max-w-[85vw] bg-white h-full overflow-y-auto shadow-xl">
              <div className="px-4 py-5 border-b">
                <h1 className="text-lg font-bold text-teal">南草津皮フ科</h1>
                <p className="text-xs font-semibold tracking-wider text-muted-foreground">STAFF PORTAL</p>
              </div>
              <DrawerNav resolved={hideHubChildren(resolvedNav)} pathname={pathname} onNavigate={() => setMenuOpen(false)} />
              <div className="px-3 py-2 border-t space-y-0.5">
                <Link href="/guide" onClick={() => setMenuOpen(false)} className="flex items-center gap-2 rounded-md px-2 py-2 text-sm text-[#38443E] hover:bg-accent">
                  <span aria-hidden="true">❓</span>使い方・ヘルプ
                </Link>
              </div>
              <div className="px-3 py-2 border-t">
                <UserMenu onNavigate={() => setMenuOpen(false)} />
              </div>
            </div>
            <div className="flex-1 bg-black/30" onClick={() => setMenuOpen(false)} />
          </div>
        )}

        {/* 第78便: PCの右上のベルは左のメニューの「お知らせ」に統合（上の空白をなくした）。スマホは上の帯に 🔔 */}
        <main className="flex-1 min-w-0 overflow-y-auto p-3 md:p-6">
          {/* 第133便: どの画面からでも 💡 改善提案 */}
          <IdeaButton />
          {/* 切り替え中は中身を隠して（消さずに残す）スケルトンを出す。新しい画面になったら戻る */}
          {navPending && <RouteSkeleton />}
          <div style={{ display: navPending ? "none" : "contents" }}>
            {/* 第109便: 1on1・成長・学びの棚は、上のタブで行き来する */}
            {/* 第139便: どの画面でも同じ位置に「← 戻る」 */}
            <BackBar home="/" homeLabel="ホーム" />
            <StaffHubBar />
            {children}
          </div>
        </main>
        {/* 第41便: 画面に出る知らせ（タスクの変更・全体と個人） */}
        <NotifyToasts />
        {/* 第70便: 紙飛行機（ありがとう・連絡を送ったとき） */}
        <PaperPlaneLayer />
        {/* 277 §4: 欲求サーベイの見え方のお知らせ（院長が ON にした回ごとに、確認するまで） */}
        <NeedsDirectorNoticeDialog />
      </div>
    </div>
  );
}

/**
 * スマートフォンのメニューの引き出し（262でPCのサイドバーと同じ並び・同じ判定にした）。
 * 引き出しを開いたときだけ描く＝任された人にだけ出る項目の判定（probe）も、開いたときだけ行う（今までどおり）。
 */
function DrawerNav({
  resolved,
  pathname,
  onNavigate,
}: {
  resolved: ResolvedCategory[];
  pathname: string;
  onNavigate: () => void;
}) {
  const gatedAccess = useGatedAccess();
  const { sections: mobileNavSections, bottom: gatedBottom } = filterNavForViewer(resolved, gatedAccess);
  // 166: カテゴリの開閉（デスクトップのサイドバーと同じ設定・記憶を共有）
  const { isOpen, toggle } = useSidebarAccordion(mobileNavSections, pathname);
  const navTab = useNavTabValue();
  return (
    <nav className="px-3 py-4 space-y-4">
      {/* 第22便: 「よく使う｜すべてのメニュー」を同じ高さのタブに */}
      <NavTabSwitch large />
      {navTab === "fav" ? (
        <div>
      {/* 第14便: 自分で選べる「⭐ よく使う」 */}
      <FavoritesNavSection
        items={[...mobileNavSections.flatMap((x) => x.items), ...gatedBottom]}
        pathname={pathname}
        gatedAccess={gatedAccess}
        variant="drawer"
        onNavigate={onNavigate}
      />
          <ShowAllMenusLink />
        </div>
      ) : (
        <>
      {/* 第137便: 全メニューでもホームをいちばん上に（PCの左メニューと同じ） */}
      <Link
        href="/"
        onClick={onNavigate}
        aria-current={pathname === "/" ? "page" : undefined}
        className={`flex min-h-[44px] items-center gap-2 rounded-md px-2 text-sm font-semibold ${pathname === "/" ? "bg-teal-light text-teal" : "text-foreground hover:bg-accent"}`}
      >
        <span aria-hidden="true">🏠</span>ホーム
      </Link>
      {mobileNavSections.map((section) => (
        <div key={section.id}>
          <button
            type="button"
            onClick={() => toggle(section.id)}
            aria-expanded={isOpen(section.id)}
            className="w-full flex items-center gap-2 rounded-lg px-2 mb-1 min-h-[44px] text-left hover:bg-[#F3F1EC]"
          >
            {/* 第77便: ホームの9つのカテゴリーと同じアイコン・色 */}
            <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border text-base ${PORTAL_CATEGORIES.find((c) => c.id === section.id)?.tone ?? "bg-gray-50 border-gray-200"}`} aria-hidden="true">
              {section.label.match(/^\p{Extended_Pictographic}\uFE0F?/u)?.[0] ?? PORTAL_CATEGORIES.find((c) => c.id === section.id)?.icon ?? "•"}
            </span>
            <span className="min-w-0 flex-1 truncate text-[14px] font-semibold text-[#38443E]">{PORTAL_CATEGORIES.find((c) => c.id === section.id)?.name ?? section.label.replace(/^\p{Extended_Pictographic}\uFE0F?\s*/u, "")}</span>
            <span aria-hidden="true" className={`text-xs text-[#789480] transition-transform ${isOpen(section.id) ? "rotate-90" : ""}`}>›</span>
          </button>
          {isOpen(section.id) && (
          <ul className="space-y-0.5">
            {section.items.map((item) => (
              <li key={item.key}>
                {item.gated ? (
                  <GatedNavLink item={item} badge={gatedAccess[item.key]?.badge} variant="drawer" onNavigate={onNavigate} />
                ) : item.external ? (
                  // 外部リンクは別タブで開く（指示書59）
                  // 171: ↗ で外部サイトだと分かるようにする（タップ領域は44px維持）
                  <a
                    href={item.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={onNavigate}
                    title={`${item.label}（外部サイト・新しいタブで開きます）`}
                    className="rounded-md px-2 py-2 text-sm min-h-[44px] flex items-center gap-1 transition-colors text-foreground hover:bg-accent"
                  >
                    <span className="min-w-0 truncate">{item.label}</span>
                    <PreviewMark on={item.preview} />
                    <span aria-hidden="true" className="shrink-0 text-[11px] text-muted-foreground">↗</span>
                    <span className="sr-only">（外部サイト・新しいタブで開きます）</span>
                  </a>
                ) : (
                  <Link
                    href={item.href}
                    onClick={onNavigate}
                    className={`block rounded-md px-2 py-2 text-sm min-h-[44px] flex items-center transition-colors ${
                      pathname === item.href
                        ? "bg-teal-light text-teal font-medium"
                        : "text-foreground hover:bg-accent"
                    }`}
                  >
                    {item.label}
                    <PreviewMark on={item.preview} />
                    <PresurveyNavMark href={item.href} />
                    <NoticesNavMark href={item.href} />
                  </Link>
                )}
              </li>
            ))}
          </ul>
          )}
        </div>
      ))}

      {/* 第85便: 任された機能は「私の担当・役割」の中にまとめた（お気に入りには登録できる） */}
        </>
      )}
    </nav>
  );
}
