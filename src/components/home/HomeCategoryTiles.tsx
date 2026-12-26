"use client";

// 第72便: ホームの9つのカテゴリー（大きなタイル）
// - 押すと、そのカテゴリーの既存の機能が一覧で開く（中身は左のメニューと同じ行き先へのリンクだけ。新しく作り直さない）
// - 出すのは、この人に見えている項目だけ（院長のメニュー構成と権限の判定をそのまま使う）
// - まだ無い機能は「準備中」と明示する
import { useMemo, useState } from "react";
import Link from "next/link";
import { useResolvedNav } from "@/lib/use-nav";
import { filterNavForViewer, useGatedAccess } from "@/components/GatedNavLinks";

type Soon = { soon: string };
type Ext = { ext: string; label: string };
type Entry = string | Soon | Ext; // string = 左のメニューの行き先（href）

const ALWAYS: Record<string, string> = {
  "/profile": "👤 マイプロフィール",
  "/profile#needs-survey": "🌱 5つの基本的欲求サーベイ",
};

export const HOME_CATEGORIES: { id: string; icon: string; name: string; desc: string; tone: string; entries: Entry[] }[] = [
  {
    id: "daily",
    icon: "📋",
    name: "日常業務",
    desc: "予定・タスク・締切・年間計画",
    tone: "bg-[#EFF3EE] border-[#CCD8CA]",
    entries: ["/calendar", "/tasks", "/doc-tasks", "/gantt", "/notices", "/messages", "/chorei", "/operations", "/reception", "/clerk", "/medical-fees", { soon: "休診時の段取り" }],
  },
  {
    id: "apps",
    icon: "🧩",
    name: "院内アプリ",
    desc: "チームボード・経費精算・申請など",
    tone: "bg-[#F3EEEA] border-[#DCCFC6]",
    entries: [{ soon: "チームボード" }, { soon: "経費精算" }, { soon: "各種申請" }, { soon: "ロッカー・下駄箱の抽選" }, { soon: "院内アプリの登録（管理画面から足せるようにします）" }],
  },
  {
    id: "growth",
    icon: "🌱",
    name: "人材育成",
    desc: "ポートフォリオ・1on1・サーベイ・目標",
    tone: "bg-[#EEF2EC] border-[#C9D6C4]",
    entries: [
      "/my-growth",
      "/one-on-one",
      "/one-on-one/presurvey",
      "/one-on-one/booking",
      "/profile#needs-survey",
      "/self-review",
      "/michishirube",
      "/growth-actions",
      "/growth-builder",
      "/expert",
      "/hr",
      "/staff-growth",
      "/admin/people-training",
      "/admin/people-training/guide",
    ],
  },
  {
    id: "research",
    icon: "📰",
    name: "リサーチ",
    desc: "毎朝8時のA.I.R.タイムズ",
    tone: "bg-[#F1EFF4] border-[#D6D0DE]",
    entries: [{ soon: "A.I.R.タイムズ（毎朝8時のリサーチ・全スタッフ／院長／医師／幹部）" }, { soon: "過去の記事" }],
  },
  {
    id: "learn",
    icon: "📚",
    name: "学び",
    desc: "薬剤・禁忌・施術・研修資料・アチーブメント",
    tone: "bg-[#F4F0E8] border-[#E0D6C3]",
    entries: [
      "/ai-chat",
      "/drugs",
      "/contraindications",
      "/interactions",
      "/pregnancy",
      "/age-restrictions",
      "/biologics",
      "/bioscore",
      "/diseases",
      "/cosmetic",
      "/skincare",
      "/counseling",
      "/counselor",
      "/case-study",
      "/roleplay",
      "/quiz",
      "/progress",
      "/library",
      "library-manual",
      "/manual-drafts",
      "/benkyokai",
      "/knowledge",
      "/achievement",
      "/quotes",
    ],
  },
  {
    id: "safety",
    icon: "🛡",
    name: "安全管理",
    desc: "気象・防災・ヒヤリハット・診療状況",
    tone: "bg-[#F5EDEC] border-[#E2CDCA]",
    entries: [
      "/hiyari-report",
      { ext: "https://www.jma.go.jp/bosai/warning/#area_type=class20s&area_code=2520200&lang=ja", label: "⚠️ 草津市の警報・注意報（気象庁）" },
      { ext: "https://www.city.kusatsu.shiga.jp/", label: "🏠 草津市の避難情報（草津市）" },
      { soon: "診療状況・緊急連絡（確認済みボタンつき）" },
    ],
  },
  {
    id: "plaza",
    icon: "💌",
    name: "みんなの広場",
    desc: "ありがとう・紙飛行機・気づき・イベント",
    tone: "bg-[#F6EEF0] border-[#E4CFD4]",
    entries: ["/thanks", "/kizuki", "/events", "/members"],
  },
  {
    id: "links",
    icon: "🔗",
    name: "外部連携",
    desc: "Googleカレンダー・Chatworkなど",
    tone: "bg-[#ECF0F3] border-[#CBD5DC]",
    entries: [
      "/calendar",
      { ext: "https://www.chatwork.com/", label: "💬 Chatworkを開く" },
      { soon: "Google Drive・フォーム・スプレッドシートの入口" },
    ],
  },
  {
    id: "history",
    icon: "🏛",
    name: "歴史と未来",
    desc: "理念・院長の想い・当院の歩み・ビジョン",
    tone: "bg-[#F2F0EA] border-[#DAD5C8]",
    entries: ["/philosophy", "/ayumi", "/goals", "/corporate-book", { soon: "美容棟・未来のビジョン" }],
  },
];

export function HomeCategoryTiles() {
  const gated = useGatedAccess();
  const resolved = useResolvedNav();
  const visible = useMemo(() => {
    const { sections, bottom } = filterNavForViewer(resolved, gated);
    const m = new Map<string, { href: string; label: string }>();
    for (const i of sections.flatMap((x) => x.items)) m.set(i.key, { href: i.href, label: i.label });
    for (const g of bottom) m.set(g.key, { href: g.href, label: g.label });
    for (const [href, label] of Object.entries(ALWAYS)) m.set(href, { href, label });
    return m;
  }, [resolved, gated]);
  const [open, setOpen] = useState("");
  const cat = HOME_CATEGORIES.find((c) => c.id === open);

  return (
    <section className="px-4 pt-4" aria-label="カテゴリー" data-home-categories>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {HOME_CATEGORIES.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setOpen((v) => (v === c.id ? "" : c.id))}
            aria-expanded={open === c.id}
            className={`flex min-h-[84px] items-center gap-3 rounded-2xl border p-3 text-left transition-transform active:scale-[0.98] ${c.tone} ${
              open === c.id ? "ring-2 ring-[#5F735D]" : "hover:brightness-[0.98]"
            }`}
          >
            <span className="text-3xl leading-none" aria-hidden="true">
              {c.icon}
            </span>
            <span className="min-w-0">
              <span className="block text-base font-bold text-gray-900">{c.name}</span>
              <span className="block text-[12px] leading-snug text-gray-700">{c.desc}</span>
            </span>
          </button>
        ))}
      </div>
      {cat && (
        <div className="mt-2 rounded-2xl border border-gray-200 bg-white p-3" data-home-category-panel>
          <p className="mb-2 text-sm font-semibold text-gray-900">
            {cat.icon} {cat.name}
          </p>
          <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
            {cat.entries.map((e, i) => {
              if (typeof e === "string") {
                const v = visible.get(e);
                if (!v) return null;
                return (
                  <Link key={i} href={v.href} className="flex min-h-[44px] items-center rounded-lg border border-gray-200 px-3 text-sm text-gray-900 hover:bg-gray-50">
                    {v.label}
                  </Link>
                );
              }
              if ("ext" in e)
                return (
                  <a key={i} href={e.ext} target="_blank" rel="noopener noreferrer" className="flex min-h-[44px] items-center rounded-lg border border-gray-200 px-3 text-sm text-gray-900 hover:bg-gray-50">
                    {e.label} <span className="ml-1 text-xs text-gray-500">↗</span>
                  </a>
                );
              return (
                <span key={i} className="flex min-h-[44px] items-center rounded-lg border border-dashed border-gray-300 px-3 text-sm text-gray-500">
                  {e.soon}
                  <span className="ml-2 shrink-0 rounded-full bg-gray-100 px-2 py-0.5 text-[10px]">準備中</span>
                </span>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
