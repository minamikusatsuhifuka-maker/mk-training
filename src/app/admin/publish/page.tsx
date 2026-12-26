"use client";

// 第22便⑤: 👁 スタッフへの公開（院長のみ）
// メニューの項目を1つずつ「公開中／準備中」に切り替える画面。
// - 機能スイッチがある項目 → portal_feature_flags を切り替える（⚙ 機能タブと同じ値）
// - 機能スイッチの無い項目 → portal_preparing に入れる／外す
// 準備中の項目は、スタッフのメニュー・ホームの検索・よく使うに出ない。院長・検証用アカウントには「準備中」の印つきで出る。
// ページの到達可否は proxy.ts（/admin/<項目>・院長のみ）、書き込みは content-store-policy（院長のみ）が判定する。

import { useEffect, useMemo, useState } from "react";
import { loadNavConfig } from "@/lib/nav-load";
import Link from "next/link";
import { HomeCalendarWordsCard } from "@/components/admin/HomeCalendarWordsCard";
import {
  MASTER_CATEGORIES,
  MASTER_ITEMS,
  navLabelOverride,
  type MasterItem,
  type NavConfig,
} from "@/lib/nav";
import {
  FEATURE_META,
  PAGE_FLAG_META,
  getFeatureFlags,
  saveFeatureFlags,
  type FeatureFlags,
  type PortalFlagId,
} from "@/lib/feature-flags";
import { PREPARING_KEY, normalizePreparing } from "@/lib/preparing";
import { GROWTH_INTRO_KEY, isGrowthIntro } from "@/lib/growth-intro";
import { getContentObject, saveContentObject } from "@/lib/content-store";

type Filter = "all" | "prep" | "open";

function flagDescription(id: PortalFlagId): string {
  return (
    FEATURE_META.find((m) => m.id === id)?.description ??
    PAGE_FLAG_META.find((m) => m.id === id)?.description ??
    ""
  );
}

export default function PublishAdminPage() {
  const [flags, setFlags] = useState<FeatureFlags | null>(null);
  const [prep, setPrep] = useState<string[]>([]);
  const [cfg, setCfg] = useState<NavConfig | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  // 第26便: ポートフォリオの導入期（はじめての年はふりかえり中心）
  const [intro, setIntro] = useState<boolean | null>(null);
  useEffect(() => {
    getContentObject<unknown>(GROWTH_INTRO_KEY)
      .then((v) => setIntro(isGrowthIntro(v)))
      .catch(() => setIntro(true));
  }, []);
  const toggleIntro = async () => {
    if (intro === null) return;
    const next = !intro;
    setBusy("intro");
    const ok = await saveContentObject(GROWTH_INTRO_KEY, { off: !next, updatedAt: new Date().toISOString() });
    setBusy("");
    if (!ok) {
      setErr("保存できませんでした");
      return;
    }
    setIntro(next);
    setMsg(next ? "ポートフォリオを導入期（ふりかえり中心）にしました" : "ポートフォリオを通常（成長の道のり5ステップ）にしました");
    setTimeout(() => setMsg(""), 5000);
  };
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  useEffect(() => {
    Promise.all([
      getFeatureFlags(),
      getContentObject<unknown>(PREPARING_KEY).catch(() => null),
      loadNavConfig().catch(() => null),
    ])
      .then(([f, p, c]) => {
        setFlags(f);
        setPrep(normalizePreparing(p).items);
        setCfg(c);
      })
      .catch(() => setErr("読み込めませんでした。画面を読み込み直してください"));
  }, []);

  const hiddenInNav = useMemo(() => {
    const set = new Set<string>();
    for (const it of cfg?.items ?? []) if (it?.hidden) set.add(it.key);
    return set;
  }, [cfg]);

  // 同じ機能スイッチを使う項目（1つを切り替えると一緒に変わる）
  const sharing = useMemo(() => {
    const m = new Map<string, MasterItem[]>();
    for (const it of MASTER_ITEMS) {
      if (!it.featureId) continue;
      m.set(it.featureId, [...(m.get(it.featureId) ?? []), it]);
    }
    return m;
  }, []);

  const labelOf = (it: MasterItem) => navLabelOverride(cfg, it.key) || it.label;
  const isOpen = (it: MasterItem): boolean => {
    if (!flags) return true;
    if (it.featureId && !flags[it.featureId]) return false;
    return !prep.includes(it.key);
  };

  const toggle = async (it: MasterItem) => {
    if (!flags) return;
    const open = isOpen(it);
    setBusy(it.key);
    setErr("");
    let ok = false;
    if (it.featureId && (!flags[it.featureId] || !prep.includes(it.key))) {
      // 機能スイッチがある項目はスイッチで切り替える（準備中リストに入っていたら外しておく）
      const next = { ...flags, [it.featureId]: !open };
      ok = await saveFeatureFlags(next);
      if (ok) setFlags(next);
      if (ok && prep.includes(it.key)) {
        const p = prep.filter((k) => k !== it.key);
        if (await saveContentObject(PREPARING_KEY, { items: p, updatedAt: new Date().toISOString() })) setPrep(p);
      }
    } else {
      const p = open ? [...prep, it.key] : prep.filter((k) => k !== it.key);
      ok = await saveContentObject(PREPARING_KEY, { items: p, updatedAt: new Date().toISOString() });
      if (ok) setPrep(p);
    }
    setBusy("");
    if (!ok) {
      setErr("保存できませんでした。院長のアカウントで開いているか確かめてください");
      return;
    }
    const shared = it.featureId ? (sharing.get(it.featureId) ?? []).filter((x) => x.key !== it.key) : [];
    setMsg(
      `「${labelOf(it)}」を${open ? "準備中" : "公開中"}にしました` +
        (shared.length > 0 ? `（同じスイッチの「${shared.map(labelOf).join("」「")}」も一緒に変わりました）` : "")
    );
    setTimeout(() => setMsg(""), 5000);
  };

  const counts = useMemo(() => {
    let open = 0;
    let p = 0;
    for (const it of MASTER_ITEMS) {
      if (isOpen(it)) open++;
      else p++;
    }
    return { open, prep: p };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flags, prep]);

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-slate-800">👁 スタッフに見せる画面（公開・準備中）</h1>
        <p className="mt-1 text-sm text-slate-600">
          <b>スタッフ画面</b>のメニューの画面ごとに「公開中」か「準備中」かを選びます。押すとすぐに切り替わります。
        </p>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          <div className="rounded-lg border border-teal-200 bg-teal-50 px-3 py-2 text-xs text-teal-900">
            <b>ここで切り替えるもの</b>：スタッフ画面（全スタッフが使う画面）の左メニュー・ホームの検索・よく使う
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700">
            <b>ここに出ないもの</b>：管理画面（院長と任された人だけ）。管理画面は準備中にする必要はありません
          </div>
        </div>
        <ul className="mt-2 space-y-0.5 text-xs text-slate-600">
          <li>・<b>準備中</b>：スタッフのメニュー・ホームの検索・よく使うに出ません。</li>
          <li>・例：1on1（1on1ノート・事前アンケート・日程調整）は準備中のままにして、「私のポートフォリオ」だけ公開する。スタッフはポートフォリオで目標や「今年のふりかえり」を書けて、1on1の画面はまだ見えません。</li>
          <li>・院長と検証用アカウントには「準備中」の印つきで出ます。スタッフと同じ見え方は、左のメニューの下「表示の設定」→「スタッフと同じ見え方にする」で確かめられます。</li>
          <li>・ここに無い機能（メールの知らせ・季節の装飾など）は <Link href="/admin/portal?tab=features" className="text-teal-700 underline">⚙ 機能のオン・オフ</Link> にあります。</li>
        </ul>
      </div>

      {/* 第35便: ホームの今日の予定に出す予定の言葉 */}
      <HomeCalendarWordsCard />

      {/* 第26便: ポートフォリオの導入期 */}
      <section className="rounded-2xl border border-amber-200 bg-amber-50/60 p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-slate-800">
              <span className="mr-1.5 rounded bg-teal-50 px-1.5 py-0.5 text-[10px] font-medium text-teal-800">スタッフ画面</span>
              私のポートフォリオ：導入期（はじめての年）
            </p>
            <p className="mt-0.5 text-xs text-slate-600">
              オンのあいだ、スタッフのポートフォリオの道しるべは「今年のふりかえり（まず3問）→ 面談で院長と一緒に見る」だけになります。目標・学びの欄は使えますが、道しるべには出しません。来年、目標と学びを始めるときにオフにします。
            </p>
          </div>
          <button
            type="button"
            disabled={intro === null || busy !== ""}
            onClick={toggleIntro}
            aria-pressed={intro === true}
            className={`min-h-[36px] w-28 shrink-0 rounded-full border text-xs font-medium disabled:opacity-50 ${
              intro ? "border-amber-400 bg-amber-100 text-amber-900" : "border-slate-300 bg-white text-slate-700"
            }`}
          >
            {busy === "intro" ? "保存中..." : intro === null ? "…" : intro ? "● 導入期" : "○ 通常"}
          </button>
        </div>
      </section>

      {msg && <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">✅ {msg}</p>}
      {err && <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{err}</p>}

      <div className="flex flex-wrap items-center gap-2">
        <span className="rounded-full bg-emerald-50 px-3 py-1 text-sm text-emerald-800">公開中 {counts.open}</span>
        <span className="rounded-full bg-amber-50 px-3 py-1 text-sm text-amber-800">準備中 {counts.prep}</span>
        <div className="ml-auto flex gap-1 rounded-lg bg-slate-100 p-1">
          {(
            [
              ["all", "すべて"],
              ["prep", "準備中だけ"],
              ["open", "公開中だけ"],
            ] as const
          ).map(([k, l]) => (
            <button
              key={k}
              type="button"
              onClick={() => setFilter(k)}
              className={`rounded-md px-3 py-1 text-xs ${filter === k ? "bg-white font-medium text-slate-800 shadow-sm" : "text-slate-500"}`}
            >
              {l}
            </button>
          ))}
        </div>
      </div>

      {!flags ? (
        <p className="text-sm text-slate-500">読み込み中...</p>
      ) : (
        MASTER_CATEGORIES.map((cat) => {
          const items = MASTER_ITEMS.filter((it) => it.categoryId === cat.id).filter((it) =>
            filter === "all" ? true : filter === "prep" ? !isOpen(it) : isOpen(it)
          );
          if (items.length === 0) return null;
          return (
            <section key={cat.id} className="rounded-2xl border border-slate-200 bg-white">
              <h2 className="flex items-center gap-2 border-b border-slate-100 px-4 py-2.5 text-sm font-semibold text-slate-700">
                <span className="rounded bg-teal-50 px-1.5 py-0.5 text-[10px] font-medium text-teal-800">スタッフ画面</span>
                {cat.label}
              </h2>
              <ul className="divide-y divide-slate-100">
                {items.map((it) => {
                  const open = isOpen(it);
                  const desc = it.featureId ? flagDescription(it.featureId) : "";
                  const shared = it.featureId ? (sharing.get(it.featureId) ?? []).filter((x) => x.key !== it.key) : [];
                  return (
                    <li key={it.key} className="flex flex-wrap items-center gap-3 px-4 py-2.5">
                      <div className="min-w-0 flex-1">
                        <p className="text-sm text-slate-800">
                          {labelOf(it)}
                          {hiddenInNav.has(it.key) && (
                            <span className="ml-2 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-500">
                              メニューの並びで非表示
                            </span>
                          )}
                        </p>
                        {(desc || shared.length > 0) && (
                          <p className="mt-0.5 text-[11px] text-slate-500">
                            {desc}
                            {shared.length > 0 && ` ／ 一緒に切り替わる：${shared.map(labelOf).join("・")}`}
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        disabled={busy !== ""}
                        onClick={() => toggle(it)}
                        aria-pressed={open}
                        className={`min-h-[36px] w-28 shrink-0 rounded-full border text-xs font-medium transition-colors disabled:opacity-50 ${
                          open
                            ? "border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                            : "border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100"
                        }`}
                        title={open ? "押すと準備中になります" : "押すと公開されます"}
                      >
                        {busy === it.key ? "保存中..." : open ? "● 公開中" : "○ 準備中"}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })
      )}
    </div>
  );
}
