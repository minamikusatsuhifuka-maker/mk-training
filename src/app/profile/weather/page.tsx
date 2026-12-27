"use client";

// 第85便: ⛅ 天気・地域の設定 — 草津市（クリニック）はいつも表示。ほかに自分の地域を最大3つ（全国の市区町村から）
// 本人だけの保存（ほかのスタッフには見えない）・別の端末でも同じ。住所やGPSは使わない
import Link from "next/link";
import { useEffect, useState } from "react";
import { MAX_REGIONS, loadMyRegions, saveMyRegions, type MyRegion } from "@/lib/weather-regions-client";

export default function WeatherSettingsPage() {
  const [list, setList] = useState<MyRegion[] | null>(null);
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<MyRegion[]>([]);
  const [msg, setMsg] = useState("");
  useEffect(() => {
    loadMyRegions().then(setList);
  }, []);
  useEffect(() => {
    const term = q.trim();
    if (!term) {
      const t = setTimeout(() => setHits([]), 0);
      return () => clearTimeout(t);
    }
    const t = setTimeout(() => {
      fetch(`/api/weather/areas?q=${encodeURIComponent(term)}`)
        .then((r) => r.json())
        .then((j: { items?: MyRegion[]; error?: string }) => {
          setHits(j.items ?? []);
          setMsg(j.error ?? "");
        })
        .catch(() => setMsg("探せませんでした"));
    }, 300);
    return () => clearTimeout(t);
  }, [q]);

  const commit = async (next: MyRegion[]) => {
    setList(next);
    try {
      await saveMyRegions(next);
      setMsg("保存しました");
    } catch {
      setMsg("保存できませんでした");
    }
  };
  if (!list) return <p className="p-6 text-sm text-[#5F6B64]">読み込み中…</p>;
  const move = (i: number, d: -1 | 1) => {
    const n = [...list];
    const j = i + d;
    if (j < 0 || j >= n.length) return;
    [n[i], n[j]] = [n[j], n[i]];
    void commit(n);
  };
  return (
    <div className="mx-auto max-w-xl space-y-4 p-4 md:p-6">
      <Link href="/" className="text-sm text-[#38443E] underline-offset-2 hover:underline">
        ← ホームに戻る
      </Link>
      <div>
        <h1 className="text-lg font-bold text-[#2F3A34]">⛅ 天気・地域の設定</h1>
        <p className="mt-1 text-sm text-[#4F5A54]">草津市（クリニック）はいつも表示します。ほかに、自分の地域を {MAX_REGIONS} つまで登録できます。登録した地域は自分にだけ見えます。</p>
      </div>
      <ul className="divide-y divide-[#EFEAE2] rounded-2xl border border-[#E3DED6] bg-white">
        <li className="flex items-center gap-2 px-3 py-2.5 text-sm">
          <span className="flex-1">滋賀県 草津市（クリニック）</span>
          <span className="text-xs text-[#5F6B64]">いつも表示</span>
        </li>
        {list.map((r, i) => (
          <li key={r.code} className="flex items-center gap-2 px-3 py-2.5 text-sm">
            <span className="flex-1">
              {r.pref} {r.name}
            </span>
            <button type="button" onClick={() => move(i, -1)} disabled={i === 0} className="rounded px-2 py-1 disabled:opacity-30 hover:bg-[#F3F1EC]" aria-label="上へ">
              ↑
            </button>
            <button type="button" onClick={() => move(i, 1)} disabled={i === list.length - 1} className="rounded px-2 py-1 disabled:opacity-30 hover:bg-[#F3F1EC]" aria-label="下へ">
              ↓
            </button>
            <button type="button" onClick={() => commit(list.filter((x) => x.code !== r.code))} className="rounded px-2 py-1 text-[#A9443C] hover:bg-[#FBEDEC]">
              削除
            </button>
          </li>
        ))}
      </ul>
      {list.length < MAX_REGIONS ? (
        <section className="space-y-2">
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="🔎 市区町村の名前で探す（例：大津、守山、京都市）" className="w-full rounded-lg border border-[#DDD6CB] bg-white px-3 py-2 text-sm" />
          <ul className="space-y-1">
            {hits
              .filter((h) => !list.some((x) => x.code === h.code))
              .map((h) => (
                <li key={h.code}>
                  <button type="button" onClick={() => { void commit([...list, h]); setQ(""); }} className="w-full rounded-lg border border-[#E3DED6] bg-white px-3 py-2 text-left text-sm hover:bg-[#FBF8F3]">
                    ＋ {h.pref} {h.name}
                  </button>
                </li>
              ))}
          </ul>
        </section>
      ) : (
        <p className="text-sm text-[#5F6B64]">{MAX_REGIONS} つ登録しています。変えるときは、どれかを削除してから追加します。</p>
      )}
      {msg && <p className="text-sm text-[#4F5A54]">{msg}</p>}
      <p className="text-xs text-[#5F6B64]">情報源：気象庁（天気予報・警報・注意報）。休診や出勤の判断は、院長・事務長からの連絡に従ってください。</p>
    </div>
  );
}
