"use client";

// 第139便: どの画面でも同じ位置（中身のいちばん上・左）に「← 戻る」。右にホーム（管理画面はダッシュボード）
// - 前の画面がこのポータルの中なら、その画面へ戻る（ブラウザの戻ると同じ）
// - 外から直接開いたときは、一つ上の画面（無ければホーム）へ
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

export function BackBar({ home, homeLabel, children }: { home: "/" | "/admin"; homeLabel: string; children?: React.ReactNode }) {
  const pathname = usePathname() ?? "/";
  const router = useRouter();
  if (pathname === home) return null;
  const goBack = () => {
    try {
      const sameSite = document.referrer.startsWith(window.location.origin);
      if (sameSite && window.history.length > 1) {
        router.back();
        return;
      }
    } catch {
      /* 調べられないときは一つ上へ */
    }
    const parent = pathname.replace(/\/[^/]+\/?$/, "") || home;
    router.push(parent.startsWith(home) ? parent : home);
  };
  return (
    <div className="mb-3 flex min-h-[40px] flex-wrap items-center gap-x-3 gap-y-1" data-back-bar>
      <button
        type="button"
        onClick={goBack}
        className="inline-flex min-h-[40px] items-center gap-1 rounded-full border border-[#D9E2D6] bg-white px-3 text-[13px] font-semibold text-[#3F5442] shadow-sm hover:bg-[#F3F6F2] pointer-coarse:min-h-[44px]"
        aria-label="前の画面に戻る"
      >
        <span aria-hidden="true">←</span>戻る
      </button>
      <Link href={home} className="inline-flex min-h-[40px] items-center gap-1 text-[12.5px] text-[#5F6B64] underline-offset-2 hover:underline pointer-coarse:min-h-[44px]">
        <span aria-hidden="true">{home === "/" ? "🏠" : "📊"}</span>
        {homeLabel}
      </Link>
      {children}
    </div>
  );
}
