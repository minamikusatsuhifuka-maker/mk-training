"use client";

// 第123便: 🌤 天気の設定 — 草津市は固定。ここで決めるのは「何を出すか」だけ（表紙・3日分・台風・一人ひとりの地域）
//   一人ひとりの地域（最大3つ）は本人が「⛅ 天気・地域の設定」（天気欄の ⚙ 地域）で選ぶ。管理者が他の人の地域を見ることはない
import { useEffect, useState } from "react";
import Link from "next/link";
import { FormActions } from "@/components/ui/form-actions";
import { DEFAULT_WEATHER_SETTINGS, FIXED_REGION, type WeatherSettings } from "@/lib/weather-settings";

const ITEMS: { key: keyof WeatherSettings; label: string; desc: string }[] = [
  { key: "showDays", label: "今日・明日・あさっての3日分を出す", desc: "最高・最低気温と降水確率。台風や大雨の見通しを立てやすくします" },
  { key: "showTyphoon", label: "台風が発生しているときに知らせる", desc: "「🌀 台風第◯号が発生しています」と、気象庁の進路の地図へのリンク" },
  { key: "allowRegions", label: "一人ひとりが地域を足せる（草津市のほかに3つまで）", desc: "天気欄の右上に「⚙ 地域」が出ます。足した地域は本人にだけ見えます" },
  { key: "showOnCover", label: "表紙（ログイン画面）にも天気を出す", desc: "ログインの前でも、草津市の天気と警報が見えます（個人の情報は出ません）" },
];

export default function WeatherSettingsPage() {
  const [s, setS] = useState<WeatherSettings | null>(null);
  const [saved, setSaved] = useState<WeatherSettings | null>(null);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    fetch("/api/admin/weather-settings", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { settings?: WeatherSettings } | null) => {
        const v = j?.settings ?? DEFAULT_WEATHER_SETTINGS;
        setS(v);
        setSaved(v);
      })
      .catch(() => setS(DEFAULT_WEATHER_SETTINGS));
  }, []);
  const save = async () => {
    if (!s) return;
    setBusy(true);
    const r = await fetch("/api/admin/weather-settings", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ settings: s }) });
    setBusy(false);
    if (!r.ok) return setMsg("保存できませんでした");
    setSaved(s);
    setMsg("💾 保存しました（スタッフの画面には5分ほどで反映されます）");
  };
  const dirty = s && saved && JSON.stringify(s) !== JSON.stringify(saved);
  return (
    <div className="max-w-3xl space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-[#2F3A34]">🌤 天気の設定</h1>
        <p className="mt-1 text-sm text-[#5F6B64]">ホームと表紙の天気欄に何を出すかを決めます。データは気象庁の公開情報だけです。</p>
      </div>
      <section className="rounded-xl border border-[#E3DED6] bg-white p-4">
        <h2 className="text-sm font-semibold text-[#2F3A34]">📍 いつも出す地域（固定）</h2>
        <p className="mt-1 text-base font-semibold text-[#2F3A34]">{FIXED_REGION.name}</p>
        <p className="text-xs text-[#5F6B64]">{FIXED_REGION.note}</p>
      </section>
      <section className="rounded-xl border border-[#E3DED6] bg-white p-4 space-y-1">
        <h2 className="mb-1 text-sm font-semibold text-[#2F3A34]">表示のスイッチ</h2>
        {s === null ? (
          <p className="text-sm text-gray-500">読み込み中…</p>
        ) : (
          ITEMS.map((it) => (
            <label key={it.key} className="flex min-h-[52px] cursor-pointer items-start gap-3 rounded-lg px-2 py-2 hover:bg-[#FAF8F4]">
              <input type="checkbox" className="mt-1 h-5 w-5" checked={s[it.key]} onChange={(e) => setS({ ...s, [it.key]: e.target.checked })} />
              <span>
                <span className="block text-sm font-medium text-[#2F3A34]">{it.label}</span>
                <span className="block text-xs text-[#5F6B64]">{it.desc}</span>
              </span>
            </label>
          ))
        )}
        <FormActions onSave={() => void save()} onCancel={dirty ? () => setS(saved) : undefined} saving={busy} disabled={!dirty} message={msg} />
      </section>
      <section className="rounded-xl border border-[#E3DED6] bg-[#FAF8F4] p-4 text-sm text-[#38443E] space-y-1">
        <h2 className="text-sm font-semibold">一人ひとりの地域の決め方（スタッフ向けの案内）</h2>
        <p>ホームの天気欄の右上「⚙ 地域」を押す → 市区町村の名前で探す → 「追加」。草津市のほかに3つまで。並べ替え・外すも同じ画面です。</p>
        <p>
          画面：
          <Link href="/profile/weather" className="underline underline-offset-2">
            ⛅ 天気・地域の設定
          </Link>
          （名前のメニューからも開けます）
        </p>
      </section>
    </div>
  );
}
