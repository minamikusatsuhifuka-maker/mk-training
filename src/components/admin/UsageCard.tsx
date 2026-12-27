"use client";

// 第19便: 「どの画面がよく使われているか」（今月・個人は特定しない）— 管理ダッシュボード（院長）
// メニュー整理（残す・まとめる・隠す）を数字で決めるための材料。
import { useEffect, useMemo, useState } from "react";
import { MASTER_ITEMS } from "@/lib/nav";
import { ADMIN_ITEMS } from "@/lib/admin-items";
import { EXTRA_MENU_ITEMS } from "@/lib/admin-menu-groups";
import { topUsage } from "@/lib/usage-stats";

export function UsageCard() {
  const [data, setData] = useState<{ month: string; counts: Record<string, number> } | null>(null);
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    let alive = true;
    fetch("/api/usage", { cache: "no-store" })
      .then(async (r) => {
        if (!alive) return;
        if (!r.ok) return setHidden(true);
        setData((await r.json()) as { month: string; counts: Record<string, number> });
      })
      .catch(() => alive && setHidden(true));
    return () => {
      alive = false;
    };
  }, []);

  const labelOf = useMemo(() => {
    const m = new Map<string, string>();
    for (const i of MASTER_ITEMS) if (i.href?.startsWith("/")) m.set(i.href, i.label);
    for (const i of [...ADMIN_ITEMS, ...EXTRA_MENU_ITEMS]) if (!m.has(i.href)) m.set(i.href, i.label);
    m.set("/profile", "✏️ マイプロフィール");
    m.set("/staff-growth/[id]", "📄 スタッフのポートフォリオ（1人分）");
    return (p: string) => m.get(p) ?? p;
  }, []);

  if (hidden || !data) return null;
  const total = Object.values(data.counts).reduce((a, b) => a + b, 0);
  const top = topUsage(data.counts, 10);
  const unused = MASTER_ITEMS.filter((i) => i.href?.startsWith("/") && !data.counts[i.href]).map((i) => i.label);
  // 第106便: 管理画面の見直し候補（今月まだ一度も開かれていない画面）
  const adminUnused = [...ADMIN_ITEMS, ...EXTRA_MENU_ITEMS].filter((i, k, arr) => arr.findIndex((x) => x.href === i.href) === k && !data.counts[i.href]).map((i) => i.label);

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3" data-usage-card>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-sm font-bold text-slate-800">📊 よく使われている画面（{data.month.replace("-", "年")}月）</h2>
        <p className="text-[11px] text-slate-500">全部で {total} 回。誰が開いたかは記録していません（画面ごとの回数だけ）</p>
      </div>
      {total === 0 ? (
        <p className="text-xs text-slate-600">まだ記録がありません。2〜4週間ほどたまると、メニュー整理の判断に使えます。</p>
      ) : (
        <ol className="space-y-1 text-sm">
          {top.map((t, i) => (
            <li key={t.path} className="flex items-center gap-2">
              <span className="w-5 text-right text-xs text-slate-500">{i + 1}</span>
              <span className="flex-1 truncate">{labelOf(t.path)}</span>
              <span className="tabular-nums text-xs text-slate-600">{t.count}回</span>
            </li>
          ))}
        </ol>
      )}
      {total > 0 && unused.length > 0 && (
        <details className="text-xs text-slate-600">
          <summary className="cursor-pointer select-none">今月まだ開かれていないスタッフ画面のメニュー（{unused.length}）</summary>
          <p className="mt-1 leading-relaxed">{unused.join("／")}</p>
        </details>
      )}
      {total > 0 && adminUnused.length > 0 && (
        <div className="rounded-lg border border-amber-200 bg-amber-50/60 p-2 text-xs text-amber-900" data-usage-review>
          <p className="font-semibold">🔎 見直し候補：今月まだ開かれていない管理画面（{adminUnused.length}）</p>
          <p className="mt-1 leading-relaxed">{adminUnused.join("／")}</p>
          <p className="mt-1 text-[11px]">1〜2か月続けて0回なら、タブの中へ移す・まとめる・休ませる（データは消さない）を検討します。</p>
        </div>
      )}
    </section>
  );
}
