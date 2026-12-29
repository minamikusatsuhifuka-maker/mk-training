"use client";

// 管理画面の共通シェル（ヘッダー＋サイドナビ）。
// 認可は src/app/admin/layout.tsx（サーバー側）と proxy.ts で行う。
// 183: 項目一覧の正本は lib/admin-items.ts。委任された幹部には指名された項目だけを出す（allowedKeys）。

import { useEffect, useState } from "react";
import Link from "next/link";
import { WhoAmIBar } from "@/components/WhoAmIBar";
import { useNavFavorites } from "@/lib/nav-favorites";
import { BackBar } from "@/components/BackBar";
import { FavoritesEditor } from "@/components/FavoritesEditor";
import { usePathname } from "next/navigation";
import { RouteSkeleton } from "@/components/RouteSkeleton";
import { useNavPending } from "@/components/NavFeedback";
import { FontSwitcher } from "@/components/FontSwitcher";
import { lookLabel, useAdminLook } from "@/lib/ui-mode";
import { ADMIN_ITEMS, PEOPLE_TRAINING_ITEM_KEY } from "@/lib/admin-items";
import { loadPortalObject } from "@/lib/portal-store";
import {
  ADMIN_MENU_GROUPS_KEY,
  ADMIN_MENU_UPDATED_EVENT,
  EXTRA_MENU_ITEMS,
  NEEDS_OVERVIEW_MENU_KEY,
  groupOfHref,
  normalizeAdminMenuConfig,
  resolveAdminMenu,
  type AdminMenuConfig,
  type MenuItemLike,
} from "@/lib/admin-menu-groups";

/** 241: グループの開け閉めをこのブラウザで覚える（読み書きできなくても画面は出る） */
const MENU_OPEN_LS_KEY = "mk_admin_menu_open";

function readOpen(): Record<string, boolean> {
  try {
    const v = JSON.parse(localStorage.getItem(MENU_OPEN_LS_KEY) || "{}") as unknown;
    return v && typeof v === "object" ? (v as Record<string, boolean>) : {};
  } catch {
    return {};
  }
}
function writeOpen(v: Record<string, boolean>): void {
  try {
    localStorage.setItem(MENU_OPEN_LS_KEY, JSON.stringify(v));
  } catch {
    /* 覚えられなくても開け閉めはできる */
  }
}

// 項目一覧（表示順は lib/admin-items.ts の定義順。241 からはグループの並びで出す）
const adminNav = ADMIN_ITEMS.filter((i) => !i.hidden).map((i) => ({ key: i.key, label: i.label, href: i.href }));
const extra = (key: string): MenuItemLike => EXTRA_MENU_ITEMS.find((i) => i.key === key)!;

/** 第46便: メニューを探すときに、名前のほかに当てる言葉（説明＋よく使う言い方） */
const SEARCH_WORDS: Record<string, string> = {
  ...Object.fromEntries(ADMIN_ITEMS.map((i) => [i.key, i.reason])),
  gifts: "関係先 取引先 業者 連絡先 担当 年賀状 暑中見舞い お歳暮 お中元 名簿 名刺 住所 送り先 ごあいさつ 贈り物",
  "staff-members": "スタッフ 名簿 職員 入職 退職 ポートフォリオ 個人シート 人事台帳 履歴書",
  "x:staff-contacts": "住所 電話 緊急連絡先",
  "x:doc-tasks": "書類 手続き",
};
const norm = (v: string) => v.normalize("NFKC").toLowerCase().replace(/\s+/g, "");

// 第98便: 担当・役割管理のタブに入れた「任せる機能・育成の担当」も、メニューでは「みんなの担当・役割」にまとめる
const IN_STAFF_HUB = new Set(["x:staff-contacts", "x:staff-contacts-settings", "staff-accounts", "profile-fields", "delegation", "role-board", "x:staff-growth",
  // 第103便: 人材育成のタブ（1on1の準備／成長の仕組み）に入れたもの。メニューには先頭の「1on1の日程」「成長の道しるべ」だけ
  "presurvey-answers", "presurvey", "expert", "x:courses", "x:needs-overview", "x:needs-guide", "people-training",
  // 第106便: 知識・資料は「📚 知識・資料（一覧）」1つに。システム設定は下の「⚙ 設定のまとめ」1つに
  "knowledge-system", "ai-background", "knowledge", "diseases", "drugs", "quiz", "contraindications", "interactions", "pregnancy", "biologics", "medical-fees", "counseling", "cosmetic", "skincare",
  "nav", "publish", "font-default", "admin-menu", "terminals", "delete-password", "test-seed", "changelog",
  // 第107便: 準備中（書類進捗ボード）
  "x:doc-tasks", "x:doc-tasks-settings"]);

export function AdminShell({
  children,
  isAdmin,
  isDirector = false,
  allowedKeys,
}: {
  children: React.ReactNode;
  /** 276: 院長（DIRECTOR_USER_ID）か。院長だけの項目（💗 欲求の一覧）を出す。判定はサーバー（layout） */
  isDirector?: boolean;
  /** 183: app_metadata の管理者か（false＝委任された幹部） */
  isAdmin: boolean;
  /** 183: 出してよい項目key */
  allowedKeys: string[];
}) {
  const pathname = usePathname();
  const navPending = useNavPending();
  const [menuOpen, setMenuOpen] = useState(false);
  // 第33便①: 管理画面の見た目（シンプル／アイコンあり）。スタッフ画面とは別に選べる
  const [adminLook] = useAdminLook();
  // 149: メンバーノートは指名された人だけに見せる。
  // 許可されていないと probe が 404 を返すので、リンク自体を出さない（存在秘匿）。
  const [canSeeNotes, setCanSeeNotes] = useState(false);
  // 154: 書類進捗ボードも同じ流儀（指名された人だけ・probeが404ならリンクを出さない）
  const [canSeeDocTasks, setCanSeeDocTasks] = useState(false);
  // 169: スタッフ連絡先も同じ流儀（指名された人だけ・probeが404ならリンクを出さない）
  const [canSeeContacts, setCanSeeContacts] = useState(false);
  // 173: 院長の振り返り記録も同じ流儀（管理者だけ・probeが404ならリンクを出さない）
  const [canSeeRetro, setCanSeeRetro] = useState(false);
  // 179: スタッフ育成カルテも同じ流儀（管理者だけ・probeが404ならリンクを出さない）
  const [canSeeGrowth, setCanSeeGrowth] = useState(false);
  // 人材育成研修も同じ流儀（院長と受講者だけ・ほかの管理者には出さない。probeが404ならリンクを出さない）
  const [canSeeTraining, setCanSeeTraining] = useState(false);
  useEffect(() => {
    let cancelled = false;
    const probe = (path: string, set: (ok: boolean) => void) =>
      fetch(path, { credentials: "same-origin" })
        .then((r) => {
          if (!cancelled) set(r.ok);
        })
        .catch(() => {
          /* 判定できないときは出さない（fail-close） */
        });
    probe("/api/member-notes?probe=1", setCanSeeNotes);
    probe("/api/doc-tasks?probe=1", setCanSeeDocTasks);
    probe("/api/staff-contacts?probe=1", setCanSeeContacts);
    probe("/api/director-retrospective?probe=1", setCanSeeRetro);
    probe("/api/growth/karte?probe=1", setCanSeeGrowth);
    probe("/api/admin/people-training", setCanSeeTraining);
    return () => {
      cancelled = true;
    };
  }, []);

  const navItems: MenuItemLike[] = [
    ...adminNav.filter((i) => allowedKeys.includes(i.key) && (i.key !== PEOPLE_TRAINING_ITEM_KEY || canSeeTraining)),
    ...(canSeeNotes
      ? [extra("x:member-notes")]
      : []),
    ...(canSeeDocTasks
      ? [
          extra("x:doc-tasks"),
          // 157: 設定はここから開く（実体は /doc-tasks/settings。
          //   /admin 配下だと未ログイン・非管理者に200が返り、ルートの存在が漏れるため）
          // 211 D: **設定は院長のみ**（/doc-tasks/settings は管理者以外に404）。
          //   ボードが見える人みんなに出していたため、押すと404になっていた。
          ...(isAdmin
            ? [extra("x:doc-tasks-settings")]
            : []),
        ]
      : []),
    ...(canSeeContacts
      ? [
          extra("x:staff-contacts"),
          // 169: 設定はここから開く（実体は /staff-contacts/settings。
          //   /admin 配下だとルートの存在が漏れるため・157と同じ理由）
          // 211 D: 書類進捗の設定と**同じ作り**＝こちらも院長のみ（押すと404だった）
          ...(isAdmin
            ? [extra("x:staff-contacts-settings")]
            : []),
        ]
      : []),
    ...(canSeeRetro
      ? [extra("x:retro")]
      : []),
    ...(canSeeGrowth
      ? [
          extra("x:staff-growth"),
          // 179: 講座マスタ・設定はここから開く（/admin 配下だとルートの存在が漏れるため・157と同じ理由）。
          // 183: 講座マスタ（AI下書きの設定を含む）は院長のみ
          ...(isAdmin ? [extra("x:courses")] : []),
        ]
      : []),
    // 276: 💗 欲求の一覧（院長だけ・委任できない）
    ...(isDirector ? [extra(NEEDS_OVERVIEW_MENU_KEY)] : []),
    // 欲求別成長支援ガイド：院長・管理者と、人材育成研修の受講者（その項目を任された人）
    ...(allowedKeys.includes(PEOPLE_TRAINING_ITEM_KEY) ? [extra("x:needs-guide")] : []),
  ];

  // ─── 241: グループに分けて折りたたむ ───
  const [menuCfg, setMenuCfg] = useState<AdminMenuConfig>(() => normalizeAdminMenuConfig(null));
  useEffect(() => {
    let alive = true;
    const load = () =>
      loadPortalObject<unknown>(ADMIN_MENU_GROUPS_KEY, null)
        .then((raw) => alive && setMenuCfg(normalizeAdminMenuConfig(raw)))
        .catch(() => {
          /* 読めなければ、はじめの振り分けのまま */
        });
    void load();
    window.addEventListener(ADMIN_MENU_UPDATED_EVENT, load);
    return () => {
      alive = false;
      window.removeEventListener(ADMIN_MENU_UPDATED_EVENT, load);
    };
  }, []);
  const menu = resolveAdminMenu(menuCfg, navItems);
  // 第91便: サイドバーをたたむ／お気に入りと全メニューの切り替え（この端末に覚える）
  const [narrow, setNarrow] = useState(false);
  const [adminTab, setAdminTab] = useState<"fav" | "all">("all");
  useEffect(() => {
    const t = setTimeout(() => {
      try {
        setNarrow(localStorage.getItem("admin_sidebar_narrow") === "1");
        setAdminTab(localStorage.getItem("admin_sidebar_tab") === "fav" ? "fav" : "all");
      } catch {
        /* 既定のまま */
      }
    }, 0);
    return () => clearTimeout(t);
  }, []);
  const setNarrowSaved = (v: boolean) => {
    setNarrow(v);
    try {
      localStorage.setItem("admin_sidebar_narrow", v ? "1" : "0");
    } catch {
      /* 覚えられなくても動く */
    }
  };
  const setAdminTabSaved = (v: "fav" | "all") => {
    setAdminTab(v);
    try {
      localStorage.setItem("admin_sidebar_tab", v);
    } catch {
      /* 覚えられなくても動く */
    }
  };
  // 第14便: 自分で選べる「⭐ よく使う」（この人に見えている項目から・院長の振り分けはそのまま）
  const fav = useNavFavorites("admin");
  const [favEditing, setFavEditing] = useState(false);
  // 第46便: メニューを探す（名前・説明・よく使う言い方に当てる）
  const [query, setQuery] = useState("");
  const visibleItems = menu.groups.flatMap((g) => g.items);
  // 第137便: ダッシュボードはお気に入りの最上部に固定（保存しているお気に入りは変えない・重ねて出さない）
  const favItems = fav.keys
    .filter((k) => k !== "/admin")
    .map((k) => visibleItems.find((i) => i.key === k))
    .filter((i): i is (typeof visibleItems)[number] => !!i);
  const activeGroup = groupOfHref(menu, pathname);
  const [openMap, setOpenMap] = useState<Record<string, boolean>>({});
  useEffect(() => {
    // 覚えている開け閉めは、画面を出したあとに読む（サーバーで作る画面と食い違わないように）
    let alive = true;
    void Promise.resolve().then(() => {
      if (alive) setOpenMap(readOpen());
    });
    return () => {
      alive = false;
    };
  }, []);
  // 今開いているページを含むグループは開いておく（覚えている状態より優先）
  const isOpen = (id: string) => id === activeGroup || openMap[id] === true;
  const toggle = (id: string, open: boolean) => {
    if (id === activeGroup && !open) return; // 今のページのグループは閉じない
    setOpenMap((prev) => {
      const next = { ...prev, [id]: open };
      writeOpen(next);
      return next;
    });
  };

  const renderGroups = (variant: "mobile" | "desktop") => {
    const linkCls = (active: boolean) =>
      variant === "mobile"
        ? `block rounded-md px-3 py-2 text-sm transition-colors ${active ? "bg-[#E4ECE2] text-[#2F3A34] font-semibold" : "text-[#38443E] hover:bg-[#ECE8E1]"}`
        : `block rounded-md px-3 py-1.5 text-[13.5px] transition-colors pointer-coarse:flex pointer-coarse:min-h-[44px] pointer-coarse:items-center ${active ? "bg-[#E4ECE2] text-[#2F3A34] font-semibold shadow-[inset_3px_0_0_#789480]" : "text-[#38443E] hover:bg-[#ECE8E1]"}`;
    const link = (item: MenuItemLike) => (
      <Link
        key={item.href}
        href={item.href}
        onClick={variant === "mobile" ? () => setMenuOpen(false) : undefined}
        className={linkCls(pathname === item.href)}
      >
        {lookLabel(item.label, adminLook)}
      </Link>
    );
    const q = norm(query);
    const searchBox = (
      <div className="pb-2">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="🔎 メニューを探す（例：年賀状）"
          aria-label="メニューを探す"
          className="w-full rounded-md border border-[#DDD6CB] bg-white px-3 py-2 text-sm text-[#2F3A34] placeholder:text-[#8A938D] outline-none focus:ring-2 focus:ring-[#AFC1AD]"
        />
      </div>
    );
    if (q) {
      const hits = [menu.top, menu.setup, ...visibleItems]
        .filter((i): i is MenuItemLike => !!i)
        .filter((i) => norm(`${i.label}${SEARCH_WORDS[i.key] ?? ""}`).includes(q));
      return (
        <>
          {searchBox}
          {hits.length > 0 ? (
            <div className="space-y-1" data-admin-menu-search>
              {hits.map((i) => (
                <Link
                  key={i.href}
                  href={i.href}
                  onClick={() => {
                    setQuery("");
                    if (variant === "mobile") setMenuOpen(false);
                  }}
                  className={linkCls(pathname === i.href)}
                >
                  {lookLabel(i.label, adminLook)}
                </Link>
              ))}
            </div>
          ) : (
            <p className="px-2 py-2 text-xs text-[#5F6B64]">見つかりません。ほかの言葉でも探せます。</p>
          )}
        </>
      );
    }
    const showFav = variant === "mobile" || adminTab === "fav";
    const showAll = variant === "mobile" || adminTab === "all";
    return (
      <>
        {searchBox}
        {/* 第137便: 「全メニュー」だけのときもダッシュボードをいちばん上に（お気に入りでは下の欄の最上部に固定） */}
        {!showFav && menu.top && link(menu.top)}
        {showFav && <div className="pb-2 mb-1" data-admin-favorites>
          <div className="flex items-center justify-between px-2 py-1.5">
            <span className="text-xs font-semibold text-[#56705A]">
              ⭐ お気に入り{fav.isDefault && <span className="ml-1 font-normal text-[#8A938D]">（おすすめ）</span>}
            </span>
            <button
              type="button"
              onClick={() => setFavEditing((v) => !v)}
              className="text-[11px] text-[#5F6B64] hover:text-[#2F3A34] underline underline-offset-2"
            >
              {favEditing ? "閉じる" : "✏️ 選ぶ"}
            </button>
          </div>
          {favEditing ? (
            <FavoritesEditor
              items={visibleItems.map((i) => ({ key: i.key, label: i.label }))}
              keys={fav.keys}
              onSave={fav.save}
              onClose={() => setFavEditing(false)}
            />
          ) : (
            <div className="space-y-1">
              {menu.top && (
                <Link
                  href={menu.top.href}
                  data-pinned-dashboard
                  onClick={variant === "mobile" ? () => setMenuOpen(false) : undefined}
                  className={`${linkCls(pathname === menu.top.href).replace("block ", "flex ")} items-center gap-1.5 font-semibold`}
                >
                  <span aria-hidden="true">📊</span>ダッシュボード
                  <span className="ml-auto text-[10px] font-normal text-[#8A938D]" title="いつもいちばん上に出ます">固定</span>
                </Link>
              )}
              {favItems.map(link)}
            </div>
          )}
        </div>}
        {/* スマホの管理メニューは両方を続けて出すので、全メニュー側にもダッシュボードを */}
        {showFav && showAll && menu.top && <div className="mt-1 border-t border-[#E3DED6] pt-2">{link(menu.top)}</div>}
        {showAll && menu.groups.filter((g) => g.items.some((i) => !IN_STAFF_HUB.has(i.key))).map((g) => (
          <details
            key={g.id}
            open={isOpen(g.id)}
            data-admin-menu-group={g.id}
          >
            {/* 開け閉めは React の状態だけで決める（ブラウザ任せの開閉と食い違うと、続けて押したとき覚えそこねるため） */}
            <summary
              onClick={(e) => {
                e.preventDefault();
                toggle(g.id, !isOpen(g.id));
              }}
              className="cursor-pointer select-none rounded-md px-2 py-2 text-[13px] font-semibold text-[#38443E] hover:bg-[#ECE8E1] pointer-coarse:min-h-[44px] pointer-coarse:flex pointer-coarse:items-center">
              {lookLabel(g.label, adminLook)}
            </summary>
            {/* 第94便: スタッフ管理の中のタブに入れた画面は、メニューでは「スタッフ管理」1つにまとめる（検索では出る） */}
            <div className="space-y-1 pl-1">{g.items.filter((i) => !IN_STAFF_HUB.has(i.key)).map(link)}</div>
          </details>
        ))}
        {/* 第46便: 設定の入口は、ふつうの管理画面と同じく、いちばん下に */}
        {menu.setup && <div className="mt-2 border-t border-[#E3DED6] pt-2">{link(menu.setup)}</div>}
      </>
    );
  };

  return (
    <div className="min-h-screen bg-[#FAF8F4]">
      {/* Header */}
      <header className="bg-[#3F5442] text-white px-4 md:px-6 py-3 flex items-center justify-between gap-2 md:sticky md:top-0 md:z-40 md:h-[52px]">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setMenuOpen(!menuOpen)}
            className="lg:hidden text-xl min-h-[44px] min-w-[44px]"
            aria-label="管理画面のメニュー"
          >
            ☰
          </button>
          <span className="whitespace-nowrap text-base md:text-lg font-bold">
            {/* 第123便: スマホでは短く（折り返して帯が高くならないように） */}
            <span className="hidden sm:inline">南草津皮フ科 STAFF PORTAL </span>管理画面
            {/* 第7便: 2つの画面の違いを常に見える場所に（管理画面＝設定と運営／スタッフ画面＝毎日の利用） */}
            <span className="hidden md:inline ml-2 rounded-full bg-white/15 px-2 py-0.5 text-[11px] font-normal text-white/90">管理画面</span>
          </span>
        </div>
        <div className="flex items-center gap-4">
          {/* 第12便: いまログインしている人と立場・スタッフ画面への切り替え */}
          <WhoAmIBar where="admin" dark />
        </div>
      </header>

      {/* Mobile nav dropdown */}
      {menuOpen && (
        <div className="lg:hidden border-b border-[#E3DED6] bg-[#F4F2EE] px-4 py-2 space-y-1">
          {/* フォント切り替え（139・モバイル管理画面用） */}
          <div className="py-1.5 space-y-2">
            <FontSwitcher />
            <AdminLookSwitch />
          </div>
          {renderGroups("mobile")}
        </div>
      )}

      <div className="flex">
        {/* Desktop Sidebar（第91便: 通常画面と同じ明るい色。たためる。スタッフ画面へ戻る入口を下に） */}
        {narrow ? (
          <aside className="hidden lg:flex w-14 shrink-0 flex-col items-center gap-1 border-r border-[#E3DED6] bg-[#F4F2EE] py-3 sticky top-[52px] h-[calc(100dvh-52px)]">
            <button type="button" onClick={() => setNarrowSaved(false)} className="h-10 w-10 rounded-lg text-lg text-[#38443E] hover:bg-[#ECE8E1]" title="メニューを広げる" aria-label="メニューを広げる">
              »
            </button>
            <Link href="/admin" className="flex h-10 w-10 items-center justify-center rounded-lg text-xl hover:bg-[#ECE8E1]" title="管理ダッシュボード">
              📊
            </Link>
            {menu.groups.map((g) => (
              <button
                key={g.id}
                type="button"
                title={g.label}
                aria-label={g.label}
                onClick={() => {
                  setNarrowSaved(false);
                  toggle(g.id, true);
                }}
                className={`flex h-10 w-10 items-center justify-center rounded-lg text-lg hover:bg-[#ECE8E1] ${g.id === activeGroup ? "bg-[#E4ECE2]" : ""}`}
              >
                {(g.label.match(/^\p{Extended_Pictographic}\uFE0F?/u) ?? ["•"])[0]}
              </button>
            ))}
            <Link href="/" className="mt-auto flex h-10 w-10 items-center justify-center rounded-lg text-lg hover:bg-[#ECE8E1]" title="スタッフ画面へ">
              🏠
            </Link>
          </aside>
        ) : (
        <aside className="hidden lg:flex w-[248px] shrink-0 flex-col border-r border-[#E3DED6] bg-[#F4F2EE] sticky top-[52px] h-[calc(100dvh-52px)]">
          <div className="flex items-center gap-1 px-3 pt-3">
            <div role="tablist" aria-label="メニューの切り替え" className="flex flex-1 gap-1 rounded-lg bg-[#ECE8E1] p-1">
              {(["fav", "all"] as const).map((k) => (
                <button key={k} type="button" role="tab" aria-selected={adminTab === k} onClick={() => setAdminTabSaved(k)} className={`flex-1 rounded-md py-1 text-xs ${adminTab === k ? "bg-white font-semibold text-[#2F3A34] shadow-sm" : "text-[#5F6B64]"}`}>
                  {k === "fav" ? "⭐ お気に入り" : "📂 全メニュー"}
                </button>
              ))}
            </div>
            <button type="button" onClick={() => setNarrowSaved(true)} className="h-8 w-8 shrink-0 rounded-lg text-[#5F6B64] hover:bg-[#ECE8E1]" title="メニューをたたむ" aria-label="メニューをたたむ">
              «
            </button>
          </div>
          <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-3">{renderGroups("desktop")}</nav>
          <div className="space-y-1 border-t border-[#E3DED6] px-3 py-2">
            <details>
              <summary className="cursor-pointer select-none rounded-md px-2 py-1.5 text-[13px] text-[#38443E] hover:bg-[#ECE8E1]">🎨 表示の設定</summary>
              <div className="space-y-2 pt-2">
                <FontSwitcher />
                <AdminLookSwitch />
              </div>
            </details>
            <Link href="/" className="flex items-center gap-2 rounded-md px-2 py-1.5 text-[13px] font-medium text-[#38443E] hover:bg-[#ECE8E1]">
              🏠 スタッフ画面へ戻る
            </Link>
          </div>
        </aside>
        )}

        {/* Content */}
        <main className="flex-1 p-3 md:p-6 overflow-y-auto">
          {/* 速度: 押した瞬間にスケルトンへ切り替える（中身は消さずに隠す） */}
          {navPending && <RouteSkeleton />}
          {/* 第18便: いまどこにいて、何をするページか → 第139便: 左に「← 戻る」（通常画面と同じ位置・形） */}
          {(() => {
            const all = menu.groups.flatMap((g) => g.items.map((i) => ({ ...i, group: g.label })));
            const here = all
              .filter((i) => i.href !== "/admin" && (pathname === i.href || pathname.startsWith(`${i.href}/`)))
              .sort((a, b) => b.href.length - a.href.length)[0];
            return (
              <BackBar home="/admin" homeLabel="ダッシュボード">
                {here && (
                  <span className="text-xs text-[#5F6B64]" aria-label="いまの場所" data-admin-breadcrumb>
                    <span>{here.group}</span>
                    <span className="mx-1.5">›</span>
                    <span className="font-semibold text-[#2F3A34]">{here.label}</span>
                  </span>
                )}
              </BackBar>
            );
          })()}
          <div style={{ display: navPending ? "none" : "contents" }}>{children}</div>
        </main>
      </div>
    </div>
  );
}

// 第33便①: 管理画面の「表示のしかた」（シンプル／アイコンあり）
function AdminLookSwitch() {
  const [look, setLook] = useAdminLook();
  return (
    <div>
      <p className="mb-1 px-1 text-[11px] text-[#5F6B64]">表示のしかた</p>
      <div className="flex gap-1 rounded-lg bg-[#ECE8E1] p-1">
        {(
          [
            ["simple", "シンプル"],
            ["icons", "アイコンあり"],
          ] as const
        ).map(([k, l]) => (
          <button
            key={k}
            type="button"
            aria-pressed={look === k}
            onClick={() => setLook(k)}
            className={`flex-1 rounded-md min-h-[30px] text-xs ${look === k ? "bg-white text-[#2F3A34] font-medium shadow-sm" : "text-[#5F6B64] hover:text-[#2F3A34]"}`}
          >
            {l}
          </button>
        ))}
      </div>
    </div>
  );
}
