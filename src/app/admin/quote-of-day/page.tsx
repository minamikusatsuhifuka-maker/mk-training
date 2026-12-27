"use client";

// 第84便: 📜 今日の格言の指定（院長のみ）
// 登録済みの格言（200件）から、日付ごとにホーム・朝礼に出す格言を選ぶ。指定しない日は順番どおり（200日は同じものが出ない）。
// 格言の本文・著者は変えない。出典は著者名のみ登録されている（書名などは未登録）。
import { useEffect, useMemo, useState } from "react";

type Q = { id: number; text: string; author: string };
type View = { quotes: Q[]; schedule: { date: string; id: number; pinned: boolean }[] };
const WEEK = ["日", "月", "火", "水", "木", "金", "土"];
const label = (ymd: string) => {
  const d = new Date(`${ymd}T12:00:00+09:00`);
  return `${Number(ymd.slice(5, 7))}/${Number(ymd.slice(8, 10))}（${WEEK[d.getUTCDay()]}）`;
};

export default function AdminQuoteOfDayPage() {
  const [view, setView] = useState<View | null>(null);
  const [date, setDate] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [msg, setMsg] = useState("");
  useEffect(() => {
    fetch("/api/admin/quote-of-day", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j: View | null) => j && setView(j))
      .catch(() => setMsg("読み込めませんでした"));
  }, []);
  const byId = useMemo(() => new Map((view?.quotes ?? []).map((x) => [x.id, x])), [view]);
  const hits = useMemo(() => (view?.quotes ?? []).filter((x) => !q.trim() || `${x.text}${x.author}`.includes(q.trim())).slice(0, 60), [view, q]);

  const put = async (d: string, id: number | null) => {
    setMsg("");
    const r = await fetch("/api/admin/quote-of-day", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ date: d, id }) }).catch(() => null);
    const j = r?.ok ? ((await r.json()) as View) : null;
    if (j) {
      setView(j);
      setMsg(id === null ? "指定をやめて、順番どおりに戻しました" : "指定しました");
      setDate(null);
    } else setMsg("保存できませんでした");
  };

  if (!view) return <p className="p-6 text-sm text-[#4A5650]">{msg || "読み込み中…"}</p>;
  return (
    <div className="mx-auto max-w-3xl space-y-4 p-4 md:p-6">
      <div>
        <h1 className="text-lg font-bold text-[#2F3A34]">📜 今日の格言の指定</h1>
        <p className="mt-1 text-sm text-[#4F5A54]">日付を押して、その日にホームと朝礼に出す格言を選びます。指定しない日は順番どおりです。格言の本文・著者は変えません（出典は著者名のみ登録）。</p>
      </div>
      {msg && <p className="text-sm text-[#4F5A54]">{msg}</p>}
      <ul className="divide-y divide-[#EFEAE2] rounded-2xl border border-[#E3DED6] bg-white">
        {view.schedule.map((s, i) => {
          const x = byId.get(s.id);
          return (
            <li key={s.date} className="flex items-start gap-3 px-3 py-2.5">
              <button type="button" onClick={() => setDate(date === s.date ? null : s.date)} className={`w-24 shrink-0 rounded-md px-2 py-1 text-left text-sm ${date === s.date ? "bg-[#E4ECE2] font-semibold" : "hover:bg-[#F3F1EC]"}`}>
                {i === 0 ? "今日" : label(s.date)}
              </button>
              <div className="min-w-0 flex-1 text-sm">
                <p className="text-[#2F3A34]">{x?.text}</p>
                <p className="text-xs text-[#5F6B64]">— {x?.author}{s.pinned && <span className="ml-2 rounded-full bg-[#E4ECE2] px-1.5 text-[11px] text-[#3F5442]">指定</span>}</p>
              </div>
              {s.pinned && (
                <button type="button" onClick={() => put(s.date, null)} className="shrink-0 rounded-md px-2 py-1 text-xs text-[#5F6B64] hover:bg-[#F3F1EC]">
                  指定をやめる
                </button>
              )}
            </li>
          );
        })}
      </ul>
      {date && (
        <section className="space-y-2 rounded-2xl border border-[#CCD8CA] bg-[#F3F6F1] p-4">
          <p className="text-sm font-semibold text-[#2F3A34]">{label(date)} に出す格言を選ぶ</p>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="ことば・著者で探す" className="w-full rounded-lg border border-[#DDD6CB] bg-white px-3 py-2 text-sm" />
          <ul className="max-h-80 space-y-1 overflow-y-auto">
            {hits.map((x) => (
              <li key={x.id}>
                <button type="button" onClick={() => put(date, x.id)} className="w-full rounded-lg bg-white px-3 py-2 text-left text-sm hover:bg-[#FBF8F3]">
                  {x.text}
                  <span className="ml-2 text-xs text-[#5F6B64]">— {x.author}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
