"use client";

// 第85便: 本人が登録した地域（最大3つ）の天気を、草津市の下にコンパクトに。
// 警報（レベル2以上）は切り替えなくても目立つように出す。地域の登録は「天気・地域の設定」から
import Link from "next/link";
import { useEffect, useState } from "react";
import { useMyRegions } from "@/lib/weather-regions-client";

type W = { level: number; name: string };
type R = { code: string; name: string; pref: string; jma: string; forecast: { ok: boolean; text: string; high: string; low: string; pop: string; point?: string }; warnings: { ok: boolean; list: W[] } };

export function WeatherRegions() {
  const regions = useMyRegions();
  const [items, setItems] = useState<R[] | null>(null);
  const [failed, setFailed] = useState(false);
  const codes = (regions ?? []).map((r) => r.code).join(",");
  useEffect(() => {
    if (!codes) return;
    let alive = true;
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), 12000);
    fetch(`/api/weather/regions?codes=${codes}`, { signal: ctl.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((j: { items?: R[] }) => alive && (setItems(j.items ?? []), setFailed(false)))
      .catch(() => alive && setFailed(true))
      .finally(() => clearTimeout(t));
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [codes]);
  if (regions === null) return null;
  if (regions.length === 0) {
    return (
      <Link href="/profile/weather" className="mt-1 inline-block text-[11px] text-[#5F6B64] underline-offset-2 hover:underline">
        ＋ 自分の地域の天気を追加（最大3つ）
      </Link>
    );
  }
  return (
    <ul className="mt-1.5 space-y-0.5 border-t border-[#EFEAE2] pt-1.5 text-[12px] text-[#38443E]">
      {regions.map((reg) => {
        const it = items?.find((i) => i.code === reg.code);
        const big = (it?.warnings.list ?? []).filter((w) => w.level >= 2);
        const small = (it?.warnings.list ?? []).filter((w) => w.level === 1);
        return (
          <li key={reg.code} className="flex flex-wrap items-center gap-x-2">
            <span className="font-semibold">{reg.name}</span>
            {it?.forecast.ok ? (
              <span>
                {it.forecast.text.split(" ")[0]}
                {it.forecast.high && ` ${it.forecast.high}℃`}
                {it.forecast.low && `/${it.forecast.low}℃`}
                {it.forecast.pop && ` ☔${it.forecast.pop}%`}
              </span>
            ) : (
              <span className="text-[#8A938D]">{failed ? "取得できませんでした" : items ? "取得できていません" : "…"}</span>
            )}
            {big.map((w) => (
              <span key={w.name} className="rounded bg-[#B8423A] px-1.5 text-[11px] font-bold text-white">
                {w.name}
              </span>
            ))}
            {small.length > 0 && <span className="rounded bg-[#F6E7C8] px-1.5 text-[11px] text-[#7A5418]">注意報 {small.length}</span>}
            {it && (
              <a href={it.jma} target="_blank" rel="noopener noreferrer" className="text-[11px] text-[#5F6B64] underline-offset-2 hover:underline">
                気象庁↗
              </a>
            )}
          </li>
        );
      })}
      <li>
        <Link href="/profile/weather" className="text-[11px] text-[#5F6B64] underline-offset-2 hover:underline">
          地域を変える
        </Link>
      </li>
    </ul>
  );
}
