"use client";

// 第17便: 開いたままの画面が古い版のままになる（直したのに変わらない）ことを防ぐ。
// 本番の版が変わったら、画面の下に「🔄 新しい版があります」を出し、押すと読み込み直す。
// 版の印が取れないとき（手元の開発など）は何もしない。
import { useEffect, useState } from "react";

const MINE = process.env.NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA ?? "";

export function NewVersionBanner() {
  const [stale, setStale] = useState(false);

  useEffect(() => {
    if (!MINE) return;
    let alive = true;
    const check = () =>
      fetch("/api/app-version", { cache: "no-store", credentials: "same-origin" })
        .then((r) => (r.ok ? r.json() : null))
        .then((j: { version?: string } | null) => {
          if (alive && j?.version && j.version !== MINE) setStale(true);
        })
        .catch(() => {});
    const t = setInterval(check, 5 * 60_000);
    const onFocus = () => void check();
    window.addEventListener("focus", onFocus);
    void check();
    return () => {
      alive = false;
      clearInterval(t);
      window.removeEventListener("focus", onFocus);
    };
  }, []);

  if (!stale) return null;
  return (
    <div className="fixed inset-x-0 bottom-3 z-50 flex justify-center px-3" role="status" data-new-version>
      <button
        type="button"
        onClick={() => window.location.reload()}
        className="rounded-full bg-slate-900 px-4 py-2.5 text-sm text-white shadow-lg hover:bg-slate-800 min-h-[44px]"
      >
        🔄 新しい版があります。押すと最新の画面になります
      </button>
    </div>
  );
}
