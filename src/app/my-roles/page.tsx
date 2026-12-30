"use client";

// 第83便→第90便: 🧑‍💼 私の担当・役割 — ひと目で「今日すること・私の担当・任されている機能・相談先」
// - 同じ機能を二度出さない（任された機能と、任された人だけの画面を一つにまとめる）
// - 担当業務（みんなの担当・役割で決めたもの）と、機能の操作権限（任せる設定）は別に管理し、ここではいっしょに見せる
// - 任された仕事は管理画面に移らず、この画面から通常の画面の中で開く。見られるかどうかはサーバー側の判定
import { formatPersonName } from "@/lib/staff-sheet";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useGatedAccess } from "@/components/GatedNavLinks";
import { ADMIN_ITEMS } from "@/lib/admin-items";
import type { Duty } from "@/lib/role-board";
import { assigneesOf, loadTasks, type StaffTask } from "@/lib/staff-tasks";
import { getSupabaseBrowserClient } from "@/lib/supabase-browser";

type Row = { href: string; label: string; note?: string; badge?: number };

/** 任された人だけの画面（サーバーの判定で見えるもの） */
const GATED: { key: string; href: string; label: string; adminKey?: string }[] = [
  { key: "/staff-growth", href: "/staff-growth", label: "🌱 可能性ノート（育成を担当している人）" },
  { key: "/admin/people-training", href: "/my-roles/people-training", label: "🎓 人材育成研修", adminKey: "people-training" },
  { key: "/admin/people-training/guide", href: "/my-roles/people-training/guide", label: "📘 欲求別成長支援ガイド" },
  { key: "/director-retrospective", href: "/director-retrospective", label: "🧭 院長の振り返り記録" },
  { key: "/staff-contacts", href: "/staff-contacts", label: "📇 スタッフ連絡先" },
  { key: "/doc-tasks", href: "/doc-tasks", label: "📋 書類進捗" },
  { key: "/gifts", href: "/gifts", label: "📇 関係先の名簿（取引先・年賀状）", adminKey: "gifts" },
  { key: "/admin/kyushin", href: "/admin/kyushin", label: "🗓️ 休診日管理", adminKey: "kyushin" },
];
const roleHref = (href: string) => (href.startsWith("/admin/") ? `/my-roles/${href.slice("/admin/".length)}` : href);
const today = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Tokyo" });

function Block({ icon, title, children, more }: { icon: string; title: string; children: React.ReactNode; more?: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-[#E3DED6] bg-white p-4">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="text-[15px] font-semibold text-[#2F3A34]">
          <span className="mr-1.5" aria-hidden="true">{icon}</span>
          {title}
        </h2>
        {more}
      </div>
      <div className="mt-2">{children}</div>
    </section>
  );
}
function Rows({ rows, empty }: { rows: Row[]; empty: string }) {
  if (rows.length === 0) return <p className="text-sm text-[#5F6B64]">{empty}</p>;
  return (
    <ul className="divide-y divide-[#EFEAE2]">
      {rows.map((r) => (
        <li key={r.href + r.label}>
          <Link href={r.href} className="flex items-center gap-3 rounded-lg px-1 py-2.5 hover:bg-[#F7F5F0]">
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] text-[#2F3A34]">{r.label}</span>
              {r.note && <span className="block text-xs text-[#5F6B64]">{r.note}</span>}
            </span>
            {!!r.badge && r.badge > 0 && <span className="rounded-full bg-[#C2574F] px-2 text-xs font-bold leading-5 text-white">{r.badge}</span>}
            <span className="text-[#789480]" aria-hidden="true">
              ›
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export default function MyRolesPage() {
  const access = useGatedAccess();
  const [me, setMe] = useState<{ isAdmin: boolean; items: string[] } | null>(null);
  const [duties, setDuties] = useState<{ d: Duty; kind: "main" | "sub" }[]>([]);
  const [tasks, setTasks] = useState<StaffTask[]>([]);
  const [myName, setMyName] = useState("");
  useEffect(() => {
    fetch("/api/admin/my-items", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { isAdmin?: boolean; items?: string[] } | null) => setMe({ isAdmin: !!j?.isAdmin, items: j?.items ?? [] }))
      .catch(() => setMe({ isAdmin: false, items: [] }));
    fetch("/api/role-board", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { duties?: Duty[]; me?: string } | null) =>
        setDuties((j?.duties ?? []).flatMap((d) => d.members.filter((m) => m.userId === j?.me).map((m) => ({ d, kind: m.kind }))))
      )
      .catch(() => {});
    loadTasks().then(setTasks).catch(() => {});
    getSupabaseBrowserClient()
      .auth.getUser()
      .then(({ data }) => {
        const meta = (data.user?.user_metadata ?? {}) as { display_name?: string };
        setMyName(formatPersonName(meta.display_name ?? ""));
      })
      .catch(() => {});
  }, []);

  // 今日すること：自分が担当のタスクで、今日まで・期限切れのもの
  const t = today();
  const mine = tasks.filter((x) => x.status !== "done" && myName && assigneesOf(x).some((a) => a === myName || a.split(/\s+/)[0] === myName.split(/\s+/)[0]));
  const due = mine
    .filter((x) => x.due && new Date(x.due).toLocaleDateString("sv-SE", { timeZone: "Asia/Tokyo" }) <= t)
    .map((x) => ({ href: "/tasks", label: x.title, note: new Date(x.due as string).toLocaleDateString("sv-SE", { timeZone: "Asia/Tokyo" }) < t ? "期限切れ" : "今日まで" }));
  const docBadge = access["/doc-tasks"]?.badge ?? 0;
  if (docBadge > 0) due.push({ href: "/doc-tasks", label: "📋 書類進捗で止まっているもの", note: `${docBadge}件` });

  // 任されている機能（同じものは一度だけ）
  const fx = new Map<string, Row>();
  for (const g of GATED) if (access[g.key]) fx.set(g.adminKey ?? g.key, { href: g.href, label: g.label, badge: g.key === "/doc-tasks" ? docBadge : undefined });
  if (me && !me.isAdmin)
    for (const k of me.items) {
      if (k === "dashboard" || fx.has(k)) continue;
      const it = ADMIN_ITEMS.find((i) => i.key === k);
      if (it) fx.set(k, { href: roleHref(it.href), label: it.label });
    }
  const features = [...fx.values()];

  return (
    <div className="mx-auto max-w-3xl space-y-3 p-4 md:p-6">
      <h1 className="text-lg font-bold text-[#2F3A34]">🧑‍💼 私の担当・役割</h1>
      {me?.isAdmin && (
        <p className="rounded-xl bg-[#F3F6F1] px-3 py-2 text-sm text-[#38443E]">
          管理者は、すべての設定を
          <Link href="/admin" className="mx-1 font-semibold underline underline-offset-2">
            管理画面
          </Link>
          で行えます。
        </p>
      )}

      <Block icon="☀️" title="今日すること" more={<Link href="/tasks" className="text-xs text-[#5F6B64] underline">タスク一覧</Link>}>
        <Rows rows={due} empty="今日までのタスクはありません" />
      </Block>

      <Block icon="🧑‍💼" title="私の担当" more={<Link href="/roles" className="text-xs text-[#5F6B64] underline">みんなの担当</Link>}>
        {duties.length === 0 ? (
          <p className="text-sm text-[#5F6B64]">いま登録されている担当はありません</p>
        ) : (
          <ul className="divide-y divide-[#EFEAE2]">
            {duties.map(({ d, kind }) => (
              <li key={d.id} className="py-2.5">
                <p className="text-[15px] text-[#2F3A34]">
                  <span className={`mr-2 rounded-full px-1.5 text-[11px] ${kind === "main" ? "bg-[#56705A] text-white" : "border border-[#CCD8CA] text-[#3F5442]"}`}>{kind === "main" ? "主担当" : "副担当"}</span>
                  {d.name}
                </p>
                {d.summary && <p className="text-xs text-[#5F6B64]">{d.summary}</p>}
                <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs">
                  {d.consult && <span className="text-[#4F5A54]">💬 相談先：{d.consult}</span>}
                  {d.links.map((l) => (
                    <Link key={l.href} href={l.href} className="rounded-md border border-[#E3DED6] bg-[#FBF8F3] px-2 py-0.5 text-[#38443E] hover:bg-[#F3F1EC]">
                      {l.label} →
                    </Link>
                  ))}
                </div>
              </li>
            ))}
          </ul>
        )}
      </Block>

      <Block icon="🔑" title="任されている機能">
        <Rows rows={features} empty="いま任されている機能はありません" />
      </Block>
    </div>
  );
}
