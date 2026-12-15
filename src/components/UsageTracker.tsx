"use client";

// 第19便: 画面が開かれたことを1回だけ知らせる（誰が開いたかは送らない・保存しない）
import { useEffect } from "react";
import { usePathname } from "next/navigation";

export function UsageTracker() {
  const pathname = usePathname();
  useEffect(() => {
    if (!pathname || /^\/(login|reset-password|join)/.test(pathname)) return;
    const t = setTimeout(() => {
      fetch("/api/usage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ path: pathname }),
        keepalive: true,
      }).catch(() => {});
    }, 1500);
    return () => clearTimeout(t);
  }, [pathname]);
  return null;
}
