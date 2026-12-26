"use client";

// 第18便: 管理の作業ページ（スタッフ連絡先・ポートフォリオ・書類進捗ボードなど）を、管理画面から開いたときに
// **管理画面の枠のまま**出す（これまでスタッフ画面の枠に切り替わり「どこにいるのか」分からなくなっていた）。
// 管理者・任された人 → 管理画面の枠（AdminShell）。それ以外（担当の幹部・連絡先を指名された一般スタッフなど）→ 今までどおりスタッフ画面の枠。
// 見られるかどうかの判定は今までどおり各ページ・各APIが行う（枠は見た目だけ）。

import { useEffect, useState } from "react";
import { AdminShell } from "@/components/admin/AdminShell";

type Me = { isAdmin: boolean; isDirector?: boolean; items: string[] };

let cached: Me | null = null;

export function AdminAreaShell({
  children,
  fallback,
}: {
  children: React.ReactNode;
  /** 管理の立場でない人に出す枠（スタッフ画面） */
  fallback: (children: React.ReactNode) => React.ReactNode;
}) {
  const [me, setMe] = useState<Me | null | "none">(cached);

  useEffect(() => {
    if (cached) return;
    let alive = true;
    fetch("/api/admin/my-items", { cache: "no-store", credentials: "same-origin" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j: Me | null) => {
        if (!alive) return;
        if (j && (j.isAdmin || j.items.length > 0)) {
          cached = j;
          setMe(j);
        } else setMe("none");
      })
      .catch(() => alive && setMe("none"));
    return () => {
      alive = false;
    };
  }, []);

  if (me === null) return <div className="min-h-screen bg-slate-50" aria-busy="true" />;
  if (me === "none") return <>{fallback(children)}</>;
  return (
    <AdminShell isAdmin={me.isAdmin} isDirector={me.isDirector === true} allowedKeys={me.items}>
      {children}
    </AdminShell>
  );
}
