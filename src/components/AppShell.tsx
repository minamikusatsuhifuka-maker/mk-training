"use client";

// 画面の外枠の出し分け（指示書161で中身を AppShellInner へ分離）
//
// ログイン画面・管理画面では外枠を出さない。従来と同じ挙動だが、
// 161では **出さないだけでなく読み込みもしない** ようにした。
// 外枠は機能一覧（メニュー定義）を持つため、同じチャンクに同居していると
// 未ログインの人に配られるJSの中に全機能の名前が入ってしまう。

import { usePathname } from "next/navigation";
import dynamic from "next/dynamic";

// dynamic: /login・/reset-password ではこのチャンクを要求させない。
// ssr は既定（true）のまま＝サーバー描画は従来どおりで、分かれるのはクライアントの
// チャンクだけ。ssr:false にすると中身が初回描画で消えて体感が悪くなる。
const AppShellInner = dynamic(() => import("@/components/AppShellInner"));
// 第18便: 管理画面の枠も同じ理由で別チャンク（ログイン画面に管理メニューの名前を配らない）
const AdminAreaShell = dynamic(() => import("@/components/AdminAreaShell").then((m) => m.AdminAreaShell));

// 未ログインでも開ける画面（proxy.ts の PUBLIC_PATHS と同じ）。
// 161: /join がこの一覧から漏れていた＝**招待コードの登録画面に
// スタッフ用サイドメニューが出ていた**（未ログインで機能一覧が見える状態）。
const PUBLIC_PATHS = ["/login", "/reset-password", "/join"];

// 第18便: 管理画面のメニューから開く管理の作業ページ（URLは今のまま・枠だけ管理画面にする）
const ADMIN_AREA_PATHS = [
  "/staff-contacts",
  "/staff-growth",
  "/member-notes",
  "/doc-tasks",
  "/director-retrospective",
  "/deputy-notes",
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isAdmin = pathname.startsWith("/admin");
  const isPublic = PUBLIC_PATHS.some(
    (p) => pathname === p || pathname.startsWith(`${p}/`)
  );

  // 195: 印刷用の表示（/…/print）はサイドメニューなどの外枠を出さない
  const isPrint = pathname === "/my-growth/print" || /^\/staff-growth\/[^/]+\/print$/.test(pathname);
  // 第127便: 外部のサポートメンバーの入口（/partner）は、スタッフ用の外枠（メニューの名前）を一切読み込まない
  const isPartner = pathname === "/partner" || pathname.startsWith("/partner/");
  if (isAdmin || isPublic || isPrint || isPartner) {
    return <>{children}</>;
  }

  // 第18便: 管理の作業ページは、管理者・任された人には管理画面の枠で出す（枠が切り替わって迷わないように）
  if (ADMIN_AREA_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`))) {
    return <AdminAreaShell fallback={(c) => <AppShellInner>{c}</AppShellInner>}>{children}</AdminAreaShell>;
  }

  return <AppShellInner>{children}</AppShellInner>;
}
