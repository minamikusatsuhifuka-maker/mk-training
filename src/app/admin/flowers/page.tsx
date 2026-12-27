"use client";

// 第90便: 💐 お花の演出（管理画面）— 当院のお誕生日にお花を贈る文化を、チワワの部屋に
// 反映先：スタッフのホーム（チワワの部屋のサイドボードの花・当日のチワワのひとこと）。表紙は季節のお花だけ
import { useEffect, useState } from "react";
import { MONTH_FLOWERS, type FlowerSettings } from "@/lib/flowers";

export default function AdminFlowersPage() {
  const [s, setS] = useState<FlowerSettings | null>(null);
  const [msg, setMsg] = useState("");
  useEffect(() => {
    fetch("/api/admin/flowers", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { settings?: FlowerSettings } | null) => j?.settings && setS(j.settings))
      .catch(() => setMsg("読み込めませんでした"));
  }, []);
  if (!s) return <p className="p-6 text-sm text-[#4A5650]">{msg || "読み込み中…"}</p>;
  const save = async () => {
    const r = await fetch("/api/admin/flowers", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ settings: s }) }).catch(() => null);
    setMsg(r?.ok ? "保存しました。スタッフのホームに反映されます" : "保存できませんでした");
  };
  const month = Number(new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Tokyo" }).slice(5, 7));
  return (
    <div className="mx-auto max-w-2xl space-y-4 p-4 md:p-6">
      <div>
        <h1 className="text-lg font-bold text-[#2F3A34]">💐 お花の演出</h1>
        <p className="mt-1 text-xs text-[#5F6B64]">反映先：スタッフのホーム（チワワの部屋）。表紙は季節のお花だけで、個人の情報は出しません。</p>
      </div>
      <section className="rounded-2xl border border-[#E3DED6] bg-white p-4 text-sm">
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={s.birthdayBouquet} onChange={(e) => setS({ ...s, birthdayBouquet: e.target.checked })} />
          誕生月は、1か月間、花束を飾る（同じ月の人はひとつの花束でいっしょに）
        </label>
        <label className="mt-3 block">
          お誕生日当日のチワワのひとこと（{"{names}"} に名前が入ります）
          <input value={s.message} maxLength={80} onChange={(e) => setS({ ...s, message: e.target.value })} className="mt-1 w-full rounded-lg border border-[#DDD6CB] px-3 py-2" />
        </label>
        <p className="mt-2 text-xs text-[#5F6B64]">名前が出るのは、本人がマイプロフィールで「誕生月に、みんなにお祝いしてもらう」を選び、誕生日を入れている人だけです（日付・年齢は出ません）。</p>
      </section>
      <section className="rounded-2xl border border-[#E3DED6] bg-white p-4">
        <h2 className="text-sm font-semibold">月ごとの季節のお花</h2>
        <ul className="mt-2 grid grid-cols-2 gap-1.5 text-sm sm:grid-cols-3">
          {MONTH_FLOWERS.map((f, i) => (
            <li key={f.name} className={`flex items-center gap-2 rounded-lg px-2 py-1 ${i + 1 === month ? "bg-[#EEF2EC] font-semibold" : ""}`}>
              <span className="h-3 w-3 rounded-full" style={{ background: f.petal }} aria-hidden="true" />
              {i + 1}月 {f.name}
            </li>
          ))}
        </ul>
      </section>
      <div className="flex items-center gap-3">
        <button type="button" onClick={save} className="rounded-lg bg-[#56705A] px-4 py-2 text-sm font-semibold text-white">
          保存する
        </button>
        {msg && <p className="text-sm text-[#4F5A54]">{msg}</p>}
      </div>
    </div>
  );
}
