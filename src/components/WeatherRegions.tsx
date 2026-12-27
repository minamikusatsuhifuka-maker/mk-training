"use client";

// 第85便→第86便: 自分で登録した地域（最大3つ）。草津市とタブで切り替える（ログイン後のホームだけ）
// - ふだんは草津市。タブを押した地域の天気を、同じ1行の大きさで出す（ホームの配置は変わらない）
// - 登録した地域に警報（レベル2以上）が出ていれば、切り替えなくてもタブに赤い印と名前
// - 地域の登録は名前のメニューの「⛅ 天気・地域の設定」
import Link from "next/link";
import { useEffect, useState } from "react";
import { useMyRegions } from "@/lib/weather-regions-client";

type W = { level: number; name: string };
export type RegionItem = {
  code: string;
  name: string;
  pref: string;
  jma: string;
  forecast: { ok: boolean; text: string; high: string; low: string; pop: string; point?: string; reportedAt?: string };
  warnings: { ok: boolean; list: W[]; reportedAt?: string };
};

/** 登録した地域と、その天気（12秒で打ち切り） */
export function useRegionWeather(): { regions: { code: string; name: string }[] | null; items: RegionItem[] | null; failed: boolean } {
  const regions = useMyRegions();
  const [items, setItems] = useState<RegionItem[] | null>(null);
  const [failed, setFailed] = useState(false);
  const codes = (regions ?? []).map((r) => r.code).join(",");
  useEffect(() => {
    if (!codes) return;
    let alive = true;
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), 12000);
    fetch(`/api/weather/regions?codes=${codes}`, { signal: ctl.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((j: { items?: RegionItem[] }) => alive && (setItems(j.items ?? []), setFailed(false)))
      .catch(() => alive && setFailed(true))
      .finally(() => clearTimeout(t));
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [codes]);
  return { regions, items, failed };
}

/** 地域のタブ（草津市＋登録した地域）。警報が出ている地域には赤い印 */
export function RegionTabs({
  sel,
  onSel,
  regions,
  items,
  kusatsuAlert,
}: {
  sel: string;
  onSel: (code: string) => void;
  regions: { code: string; name: string }[];
  items: RegionItem[] | null;
  kusatsuAlert: boolean;
}) {
  const tab = (code: string, name: string, alert: boolean) => (
    <button
      key={code}
      type="button"
      role="tab"
      aria-selected={sel === code}
      onClick={() => onSel(code)}
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[12px] ${sel === code ? "bg-[#56705A] text-white" : "bg-[#F3F0EA] text-[#38443E] hover:bg-[#E9E5DD]"}`}
    >
      {alert && <span className="h-2 w-2 rounded-full bg-[#C2392F]" aria-label="警報あり" />}
      {name}
    </button>
  );
  return (
    <div role="tablist" aria-label="天気の地域" className="flex flex-wrap items-center gap-1">
      {tab("kusatsu", "草津市", kusatsuAlert)}
      {regions.map((r) => tab(r.code, r.name, !!items?.find((i) => i.code === r.code)?.warnings.list.some((w) => w.level >= 2)))}
      <Link href="/profile/weather" className="px-1 text-[12px] text-[#5F6B64] hover:underline" aria-label="天気の地域を設定する" title="天気の地域を設定する">
        ⚙
      </Link>
    </div>
  );
}

/** 選んだ地域の1行（草津市と同じ大きさ） */
export function RegionLine({ item, failed }: { item: RegionItem | undefined; failed: boolean }) {
  if (!item) return <span className="text-[#8A938D]">{failed ? "取得できませんでした" : "読みこんでいます…"}</span>;
  const big = item.warnings.list.filter((w) => w.level >= 2);
  const small = item.warnings.list.filter((w) => w.level === 1);
  return (
    <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
      <span className="font-semibold">
        {item.pref} {item.name}
      </span>
      {item.forecast.ok ? (
        <span>
          {item.forecast.text.split(" ")[0]}
          {item.forecast.high && ` ${item.forecast.high}℃`}
          {item.forecast.low && ` / ${item.forecast.low}℃`}
          {item.forecast.pop && ` ☔${item.forecast.pop}%`}
        </span>
      ) : (
        <span className="text-[#8A938D]">天気：取得できていません</span>
      )}
      {big.map((w) => (
        <span key={w.name} className="rounded bg-[#B8423A] px-1.5 text-[11px] font-bold text-white">
          {w.name}
        </span>
      ))}
      {small.length > 0 && <span className="rounded bg-[#F6E7C8] px-1.5 text-[11px] text-[#7A5418]">{small.map((w) => w.name).join("・")}</span>}
      {!item.warnings.ok && <span className="text-[11px] text-[#8A6420]">警報・注意報：取得できていません</span>}
      <a href={item.jma} target="_blank" rel="noopener noreferrer" className="text-[11px] text-[#5F6B64] underline-offset-2 hover:underline">
        気象庁↗
      </a>
    </span>
  );
}
