"use client";

import Link from "next/link";
import { PresurveyNavMark } from "@/components/OneOnOneSchedule";
import { NoticesNavMark } from "@/components/notices/NoticesAlerts";
import { usePathname } from "next/navigation";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { useResolvedNav } from "@/lib/use-nav";
import { UserMenu } from "@/components/UserMenu";
import { FavoritesNavSection } from "@/components/FavoritesNavSection";
import { FontSwitcher } from "@/components/FontSwitcher";
import { DisplaySettings, NavTabSwitch, ShowAllMenusLink, useNavTabValue } from "@/components/NavTabs";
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


export function Sidebar() {
  const pathname = usePathname();
  // 262: 任された人にだけ出る項目は、グループに置かれていればその中に、置かれていなければいちばん下に出す
  const gatedAccess = useGatedAccess();
  const { sections: navSections, bottom: gatedBottom } = filterNavForViewer(useResolvedNav(), gatedAccess);
  // 166: カテゴリの開閉。既定の開閉は管理画面「サイドバー構成」の設定（未設定は全開＝従来どおり）
  const { isOpen, toggle } = useSidebarAccordion(navSections, pathname);
  const navTab = useNavTabValue();

  return (
    <aside className="w-[13.75rem] shrink-0 border-r border-border bg-[var(--sidebar)] flex flex-col h-[100dvh] sticky top-0 overflow-hidden">
      <div className="px-5 py-6">
        <Link href="/" className="block">
          <h1 className="text-lg font-bold text-teal">南草津皮フ科</h1>
          <p className="text-xs font-semibold tracking-wider text-muted-foreground mt-0.5">STAFF PORTAL</p>
        </Link>
      </div>
      <Separator />
      {/* 第12便: min-h-0 が無いと項目が多いとき下の欄（ログイン・管理画面）が画面の外に押し出され、押せなくなる */}
      <ScrollArea className="flex-1 min-h-0 px-3 py-4">
        <nav className="space-y-5">
          {/* 第22便: 「よく使う｜すべてのメニュー」を同じ高さのタブに（下に隠れて気付かれない問題を解消） */}
          <NavTabSwitch />
          {navTab === "fav" ? (
            <div>
          {/* 第14便: 自分で選べる「⭐ よく使う」（院長のメニュー構成で見えている項目から） */}
          <FavoritesNavSection
            items={[...navSections.flatMap((x) => x.items), ...gatedBottom]}
            pathname={pathname}
            gatedAccess={gatedAccess}
            variant="sidebar"
          />
              <ShowAllMenusLink />
            </div>
          ) : (
            <>
          {navSections.map((section) => (
            <div key={section.id}>
              <button
                type="button"
                onClick={() => toggle(section.id)}
                aria-expanded={isOpen(section.id)}
                className="w-full flex items-center justify-between px-2 mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground hover:text-foreground transition-colors"
              >
                <span>{section.label}</span>
                <span aria-hidden="true">{isOpen(section.id) ? "▾" : "▸"}</span>
              </button>
              {isOpen(section.id) && (
              <ul className="space-y-0.5">
                {section.items.map((item) => {
                  if (item.gated) {
                    return (
                      <li key={item.key}>
                        <GatedNavLink item={item} badge={gatedAccess[item.key]?.badge} variant="sidebar" />
                      </li>
                    );
                  }
                  // 外部リンクは別タブで開く（現在ページのハイライトは不要）。指示書59
                  // 171: メニューに並ぶと「アプリの一機能」に見えるため、↗ で外部サイトだと分かるようにする
                  if (item.external) {
                    return (
                      <li key={item.key}>
                        <a
                          href={item.href}
                          target="_blank"
                          rel="noopener noreferrer"
                          title={`${item.label}（外部サイト・新しいタブで開きます）`}
                          className="flex items-center gap-1 rounded-md px-2 py-1.5 text-sm transition-colors text-foreground hover:bg-accent"
                        >
                          <span className="min-w-0 truncate">{item.label}</span>
                          <PreviewMark on={item.preview} />
                          <span aria-hidden="true" className="shrink-0 text-[11px] text-muted-foreground">↗</span>
                          <span className="sr-only">（外部サイト・新しいタブで開きます）</span>
                        </a>
                      </li>
                    );
                  }
                  const isActive = pathname === item.href;
                  return (
                    <li key={item.key}>
                      <Link
                        href={item.href}
                        className={`block rounded-md px-2 py-1.5 text-sm transition-colors ${
                          isActive
                            ? "bg-teal-light text-teal font-medium"
                            : "text-foreground hover:bg-accent"
                        }`}
                      >
                        {item.label}
                        <PreviewMark on={item.preview} />
                        <PresurveyNavMark href={item.href} />
                        <NoticesNavMark href={item.href} />
                      </Link>
                    </li>
                  );
                })}
              </ul>
              )}
            </div>
          ))}

          {/* 書類進捗（154）・欲求別成長支援ガイド／人材育成研修（254）・スタッフ連絡先（169）・
              院長の振り返り記録（173）・可能性ノート（179）のうち、グループに置かれていないもの。
              任された人にだけ出る（未許可には描画されない・262でまとめた） */}
          {gatedBottom.map((g) => (
            <GatedNavLink key={g.key} item={g} badge={gatedAccess[g.key]?.badge} variant="sidebar" />
          ))}
            </>
          )}
        </nav>
      </ScrollArea>

      {/* フォント切り替え（139） */}
      <Separator />
      <div className="px-3 py-2.5">
        {/* 第13便: 常に広げず、押したときだけ開く */}
        <details>
          <summary className="cursor-pointer select-none px-2 py-1 text-xs text-muted-foreground hover:text-foreground">
            表示の設定（文字の大きさ・シンプル表示）
          </summary>
          <div className="pt-1.5">
            <FontSwitcher />
            <DisplaySettings />
          </div>
        </details>
      </div>

      {/* ログイン状態 */}
      <Separator />
      <div className="px-3 py-2">
        <UserMenu />
      </div>

      {/* 第15便: 管理画面への切り替えは右上の「⚙ 管理画面へ」1か所に（ここにあった同じリンクは外した） */}
    </aside>
  );
}
