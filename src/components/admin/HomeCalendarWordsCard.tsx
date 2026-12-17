"use client";

// 第35便: みんなのホームの「今日の予定」に出す予定の言葉（院長だけ）
import { useEffect, useState } from "react";

export function HomeCalendarWordsCard() {
  const [text, setText] = useState("");
  const [isDefault, setIsDefault] = useState(true);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch("/api/admin/home-calendar-words", { cache: "no-store", credentials: "same-origin" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { words?: string[]; isDefault?: boolean } | null) => {
        if (!j?.words) return;
        setText(j.words.join("、"));
        setIsDefault(!!j.isDefault);
      })
      .catch(() => {});
  }, []);

  const save = async (words: string) => {
    setBusy(true);
    setMsg("");
    try {
      const r = await fetch("/api/admin/home-calendar-words", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ words }),
      });
      const j = (await r.json().catch(() => null)) as { words?: string[]; isDefault?: boolean; error?: string } | null;
      if (!r.ok || !j?.words) throw new Error(j?.error || "保存できませんでした");
      setText(j.words.join("、"));
      setIsDefault(!!j.isDefault);
      setMsg("保存しました");
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "保存できませんでした");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4 space-y-2" data-home-calendar-words>
      <h2 className="text-base font-semibold text-slate-800">ホームの「今日の予定」に出す予定</h2>
      <p className="text-xs text-slate-600">
        Googleカレンダーの予定のうち、<b>題名か場所に下の言葉のどれかが入っている予定だけ</b>をスタッフのホームに出します（南草津皮フ科・アチーブメント・経営の予定など）。それ以外の予定は出ません。言葉は「、」か改行で区切ります。
      </p>
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={4}
        className="w-full rounded-lg border border-slate-300 p-2 text-sm"
      />
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" disabled={busy} onClick={() => save(text)} className="min-h-[40px] rounded-full bg-teal-700 px-4 text-sm text-white hover:bg-teal-800 disabled:opacity-50">
          保存する
        </button>
        {!isDefault && (
          <button type="button" disabled={busy} onClick={() => save("")} className="min-h-[40px] rounded-full border border-slate-300 px-4 text-sm text-slate-700 hover:bg-slate-50 disabled:opacity-50">
            はじめの言葉に戻す
          </button>
        )}
        {msg && <span className="text-xs text-slate-600">{msg}</span>}
      </div>
    </section>
  );
}
