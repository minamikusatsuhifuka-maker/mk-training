"use client";

// 第21便: ホームの「探す・よく使う」（大手サイトの入口の作り）
// - 🔎 何をしますか？：メニュー名と、よくある言い方（住所・パスワード など）で探せる
// - ⭐ よく使う：左のメニューの「よく使う」と同じもの（職種のおすすめ／自分で選んだもの）を大きなボタンで
// どちらも、院長のメニュー構成と権限でこの人に見えている項目だけを出す。
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ResolvedItem } from "@/lib/nav";
import { useResolvedNav } from "@/lib/use-nav";
import { filterNavForViewer, useGatedAccess } from "@/components/GatedNavLinks";
import { useNavFavorites } from "@/lib/nav-favorites";
import { FavoritesEditor } from "@/components/FavoritesEditor";
import { useUiLook } from "@/lib/ui-mode";

// よくある言い方 → 行き先（見えている項目にあるときだけ候補に出す。/profile・/guide は全員に出す）
const SYNONYMS: { words: string[]; href: string; label: string }[] = [
  { words: ["住所", "電話", "引っ越し", "結婚", "名前", "連絡先", "プロフィール", "写真"], href: "/profile", label: "👤 マイプロフィール" },
  { words: ["サーベイ", "欲求", "5つ", "基本的欲求", "レーダー"], href: "/profile#needs-survey", label: "🌱 5つの基本的欲求サーベイ" },
  { words: ["パスワード", "使い方", "わからない", "分からない", "困った", "ヘルプ", "質問"], href: "/guide", label: "❓ 使い方ガイド" },
  { words: ["タスク", "やること", "担当", "期限", "todo"], href: "/tasks", label: "📋 みんなのタスク" },
  { words: ["学び", "研修", "勉強会", "セミナー", "記録", "受講"], href: "/my-growth#learning-new", label: "＋ 学びを記録する（私のポートフォリオ）" },
  { words: ["ポートフォリオ", "シート", "個人シート", "目標", "願望", "成長", "資格", "ふりかえり", "振り返り"], href: "/my-growth", label: "📄 私のポートフォリオ" },
  { words: ["面談", "1on1", "ワンオンワン"], href: "/one-on-one", label: "🤝 1on1" },
  { words: ["お知らせ", "イベント", "出欠"], href: "/notices", label: "📣 お知らせ・イベント" },
  { words: ["薬", "くすり", "処方"], href: "/drugs", label: "💊 薬" },
  { words: ["料金", "点数", "診療報酬"], href: "/medical-fees", label: "💴 料金・点数" },
  { words: ["受付", "会計"], href: "/reception", label: "🏥 受付" },
];

const ALWAYS = new Set(["/profile", "/profile#needs-survey", "/guide"]);

function norm(s: string): string {
  return s.normalize("NFKC").toLowerCase().replace(/\s+/g, "");
}

function splitIcon(label: string): { icon: string; name: string } {
  const m = label.match(/^(\p{Extended_Pictographic}[️‍\p{Extended_Pictographic}]*)\s*(.*)$/u);
  return m ? { icon: m[1], name: m[2] || label } : { icon: "", name: label };
}

let roleCache = "";

// 第123便: only="search" は部屋の右の欄（探すだけ）、only="favorites" はスマホ・タブレット縦のお気に入りだけ
export function HomeLauncher({ only }: { only?: "search" | "favorites" } = {}) {
  const router = useRouter();
  const [look] = useUiLook();
  const gatedAccess = useGatedAccess();
  const resolved = useResolvedNav();
  const items = useMemo(() => {
    const { sections, bottom } = filterNavForViewer(resolved, gatedAccess);
    const list: ResolvedItem[] = [
      ...sections.flatMap((s) => s.items),
      ...bottom.map((g) => ({ key: g.key, href: g.href, label: g.label })),
    ];
    return list.filter((i) => i.href !== "/");
  }, [resolved, gatedAccess]);

  const [role, setRole] = useState(roleCache);
  useEffect(() => {
    if (roleCache) return;
    let alive = true;
    fetch("/api/profile", { cache: "no-store", credentials: "same-origin" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { profile?: { role?: string } } | null) => {
        const r = j?.profile?.role ?? "";
        roleCache = r;
        if (alive && r) setRole(r);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);
  const { keys, isDefault, save } = useNavFavorites("staff", role);
  const favs = keys
    .map((k) => items.find((i) => i.key === k))
    .filter((i): i is ResolvedItem => !!i)
    .slice(0, 8);
  const [editing, setEditing] = useState(false);

  // 🔎 探す
  const [q, setQ] = useState("");
  const results = useMemo(() => {
    const k = norm(q);
    if (!k) return [];
    const visible = new Set(items.map((i) => i.href));
    const out: { href: string; label: string; external?: boolean }[] = [];
    const push = (href: string, label: string, external?: boolean) => {
      if (!out.some((o) => o.href === href)) out.push({ href, label, external });
    };
    for (const s of SYNONYMS) {
      if (!s.words.some((w) => norm(w).includes(k) || k.includes(norm(w)))) continue;
      const base = s.href.split("#")[0];
      if (ALWAYS.has(s.href) || visible.has(base)) {
        const hit = items.find((i) => i.href === base);
        push(s.href, s.href.includes("#") || !hit ? s.label : hit.label);
      }
    }
    for (const i of items) {
      if (norm(i.label).includes(k)) push(i.href, i.label, !!i.external);
    }
    return out.slice(0, 8);
  }, [q, items]);

  const open = (r: { href: string; external?: boolean }) => {
    if (r.external) window.open(r.href, "_blank", "noopener,noreferrer");
    else router.push(r.href);
  };

  return (
    <section className={only === "search" ? "mb-2" : "px-4 pt-4 space-y-4"} data-home-launcher>
      {/* 🔎 何をしますか？ */}
      {only !== "favorites" && <div className="relative">
        <label htmlFor="home-search" className="sr-only">
          何をしますか？
        </label>
        <div className="flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-3 py-2.5 shadow-sm focus-within:border-teal-400 focus-within:ring-2 focus-within:ring-teal-100">
          <span aria-hidden="true">🔎</span>
          <input
            id="home-search"
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.nativeEvent.isComposing && results[0]) {
                e.preventDefault();
                open(results[0]);
              }
            }}
            placeholder="何をしますか？（例：タスク、薬、住所の変更、サーベイ）"
            className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-gray-400"
            autoComplete="off"
          />
        </div>
        {q.trim() !== "" && (
          <div className="mt-1.5 rounded-xl border border-gray-200 bg-white p-1.5 shadow-sm">
            {results.length === 0 ? (
              <p className="px-2 py-2 text-xs text-gray-600">
                見つかりませんでした。左の「📂 すべてのメニュー」か、
                <Link href="/guide" className="text-teal-700 underline underline-offset-2">
                  ❓ 使い方ガイド
                </Link>
                を見てください。
              </p>
            ) : (
              <ul>
                {results.map((r, i) => (
                  <li key={r.href}>
                    <button
                      type="button"
                      onClick={() => open(r)}
                      className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-sm hover:bg-teal-50 ${
                        i === 0 ? "bg-teal-50/60" : ""
                      }`}
                    >
                      <span>{r.label}</span>
                      <span className="text-xs text-gray-400">{i === 0 ? "Enterで開く ›" : "›"}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>}

      {/* ⭐ よく使う（第74便: PC・タブレットは左のメニューの「よく使う」に一本化。スマホだけここに出す）
          第123便: 左のメニューが出ない幅（スマホ・タブレット縦）で出す。ボタンは小さめの2〜3列 */}
      {only !== "search" && <div className="lg:hidden">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-xs font-semibold tracking-wider text-teal-800">
            {look === "simple" ? "お気に入り" : "⭐ お気に入り"}
            {isDefault && (
              <span className="ml-1 font-normal text-gray-500">
                （{role ? `${role}のおすすめ` : "おすすめ"}）
              </span>
            )}
          </h2>
          <button
            type="button"
            onClick={() => setEditing((v) => !v)}
            className="min-h-[32px] text-xs text-gray-500 underline underline-offset-2 hover:text-gray-800"
          >
            {editing ? "閉じる" : "✏️ 自分用に選ぶ"}
          </button>
        </div>
        {editing ? (
          <FavoritesEditor
            items={items.map((i) => ({ key: i.key, label: i.label }))}
            keys={keys}
            onSave={save}
            onClose={() => setEditing(false)}
          />
        ) : favs.length === 0 ? (
          <p className="text-xs text-gray-500">「✏️ 自分用に選ぶ」から、お気に入りの画面を選べます。</p>
        ) : (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {favs.map((f) => {
              const { icon, name } = splitIcon(f.label);
              const cls =
                "flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[#E3DED6] bg-white px-2 py-1.5 text-center hover:border-teal-200 hover:bg-teal-50 active:bg-teal-100 transition-colors";
              const inner = (
                <>
                  {icon && (
                    <span className="text-lg leading-none" aria-hidden="true">
                      {icon}
                    </span>
                  )}
                  <span className="text-sm font-medium text-gray-800 leading-tight">{name}</span>
                </>
              );
              return f.external ? (
                <a key={f.key} href={f.href} target="_blank" rel="noopener noreferrer" className={cls}>
                  {inner}
                </a>
              ) : (
                <Link key={f.key} href={f.href} className={cls}>
                  {inner}
                </Link>
              );
            })}
          </div>
        )}
      </div>}
    </section>
  );
}
