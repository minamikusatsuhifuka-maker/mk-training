"use client";

// 第140便: ホーム上部（見出しの下の空いた所）に お知らせ をまとめる
// - 重要（緊急・準緊急）はいちばん上に固定
// - 🆕 新着（3日以内）・未確認（この端末でまだ開いていない）・重要 がひと目で分かる
// - 無いときは1行だけ。押すと詳しく（ホームの既存の詳細表示）／「一覧 →」でお知らせの画面へ
import { useEffect, useState } from "react";
import Link from "next/link";
import { URGENCY_META, urgencyOf, type NewsItem } from "@/types/portal";

const SEEN_KEY = "mk-news-seen";
const readSeen = (): string[] => {
  try {
    const v = JSON.parse(localStorage.getItem(SEEN_KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
};
export function markNewsSeen(id: string) {
  try {
    const s = readSeen();
    if (!s.includes(id)) localStorage.setItem(SEEN_KEY, JSON.stringify([id, ...s].slice(0, 300)));
    window.dispatchEvent(new Event("mk-news-seen"));
  } catch {
    /* 覚えられない端末でも開ける */
  }
}

export function HeaderNotices({ news, onOpen }: { news: NewsItem[]; onOpen: (n: NewsItem) => void }) {
  const [seen, setSeen] = useState<string[]>([]);
  const [now, setNow] = useState(0);
  useEffect(() => {
    const up = () => setSeen(readSeen());
    void Promise.resolve().then(() => {
      up();
      setNow(Date.now());
    });
    window.addEventListener("mk-news-seen", up);
    return () => window.removeEventListener("mk-news-seen", up);
  }, []);
  const active = news.filter((n) => n.isActive !== false);
  const isNew = (n: NewsItem) => now > 0 && now - Date.parse(n.createdAt) < 3 * 86400000;
  const important = active.filter((n) => urgencyOf(n) !== "normal");
  const rest = active.filter((n) => urgencyOf(n) === "normal").sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const rows = [...important, ...rest].slice(0, 3);
  const unseen = active.filter((n) => !seen.includes(n.id)).length;
  const fresh = active.filter(isNew).length;

  return (
    <div className="rounded-xl border border-[#E3DED6] bg-white/90" data-header-notices>
      <div className="flex items-center gap-2 px-3 py-1.5">
        <span className="text-[13px] font-semibold text-[#2F3A34]">📢 お知らせ</span>
        {important.length > 0 && <span className="rounded-full bg-[#FBE3E0] px-2 text-[11px] font-bold text-[#A9443C]">重要 {important.length}</span>}
        {fresh > 0 && <span className="rounded-full bg-[#E4ECE2] px-2 text-[11px] font-semibold text-[#3F5442]">🆕 新着 {fresh}</span>}
        {unseen > 0 && <span className="rounded-full bg-[#FFF3D6] px-2 text-[11px] text-[#7A5B1E]">未確認 {unseen}</span>}
        <Link href="/notices" className="ml-auto inline-flex min-h-[32px] items-center text-[12px] text-[#3F5442] underline-offset-2 hover:underline">一覧 →</Link>
      </div>
      {rows.length === 0 ? (
        <p className="border-t border-[#EEE8DC] px-3 py-1.5 text-[12.5px] text-[#5F6B64]">いまお知らせはありません</p>
      ) : (
        <ul className="border-t border-[#EEE8DC]">
          {rows.map((n) => {
            const u = urgencyOf(n);
            const unread = !seen.includes(n.id);
            return (
              <li key={n.id}>
                <button
                  type="button"
                  onClick={() => {
                    markNewsSeen(n.id);
                    onOpen(n);
                  }}
                  className={`flex min-h-[34px] w-full items-center gap-2 px-3 text-left text-[13px] hover:bg-[#F7F5F0] ${u !== "normal" ? "bg-[#FFF7F5]" : ""}`}
                >
                  {u !== "normal" ? (
                    <span className={`shrink-0 rounded-full px-1.5 text-[10.5px] font-bold ${URGENCY_META[u].badge}`}>
                      📌 {URGENCY_META[u].label}
                    </span>
                  ) : isNew(n) ? (
                    <span className="shrink-0 rounded-full bg-[#E4ECE2] px-1.5 text-[10.5px] font-semibold text-[#3F5442]">🆕</span>
                  ) : null}
                  <span className={`min-w-0 flex-1 truncate ${unread ? "font-semibold text-[#2F3A34]" : "text-[#4F5A54]"}`}>{n.title}</span>
                  {unread && <span className="h-2 w-2 shrink-0 rounded-full bg-[#D9822B]" aria-label="未確認" />}
                  <span className="shrink-0 text-[11px] text-[#8A938D]">{new Date(n.createdAt).toLocaleDateString("ja-JP", { month: "numeric", day: "numeric" })}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
