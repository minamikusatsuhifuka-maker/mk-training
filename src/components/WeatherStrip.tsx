"use client";

// 第71便: 草津市の天気・気温・警報・注意報・地震（気象庁）。表紙とホームで使う
// - ふだんは1行。警報（レベル3）以上は目立つ帯、注意報は小さな札
// - 取れなかったものは「取得できていません」と出す（正常とは表示しない）
import { useEffect, useState } from "react";
import type { WeatherInfo } from "@/lib/weather-server";

const icon = (code: string, text: string) => {
  const c = code.charAt(0);
  if (c === "4" || text.includes("雪")) return "❄️";
  if (c === "3" || text.includes("雨")) return "☔";
  if (c === "2" || text.startsWith("くもり")) return "☁️";
  if (c === "1" || text.startsWith("晴")) return "☀️";
  return "🌤";
};
const hm = (iso: string) => (iso ? new Date(iso).toLocaleTimeString("ja-JP", { timeZone: "Asia/Tokyo", hour: "2-digit", minute: "2-digit" }) : "");

export function WeatherStrip({ variant = "home" }: { variant?: "home" | "cover" }) {
  const [w, setW] = useState<WeatherInfo | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let alive = true;
    const load = () =>
      fetch("/api/weather", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
        .then((j: WeatherInfo) => {
          if (!alive) return;
          setW(j);
          setFailed(false);
        })
        .catch(() => alive && setFailed(true));
    void load();
    const t = setInterval(load, 15 * 60e3);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, []);

  const cover = variant === "cover";
  const box = cover ? "text-[13px]" : "rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm";
  if (!w) {
    return (
      <div className={box} data-weather>
        {failed ? <span className="text-amber-800">天気・防災情報：取得できていません</span> : <span className="text-gray-500">天気を読みこんでいます…</span>}
      </div>
    );
  }
  const big = w.warnings.list.filter((x) => x.level >= 2);
  const small = w.warnings.list.filter((x) => x.level === 1);
  const f = w.forecast;
  return (
    <div className="space-y-1.5" data-weather>
      {/* 警報（レベル3）以上・地震は目立たせる */}
      {big.length > 0 && (
        <div
          role="alert"
          className={`rounded-xl px-3 py-2 text-sm font-semibold ${big.some((x) => x.level >= 3) ? "bg-red-700 text-white" : "bg-orange-500 text-white"}`}
          data-weather-alert
        >
          ⚠️ 草津市に {big.map((x) => x.name).join("・")} が出ています
          <a href={w.links.jma} target="_blank" rel="noopener noreferrer" className="ml-2 underline underline-offset-2 font-normal">
            気象庁で見る ↗
          </a>
        </div>
      )}
      {w.quake.recent && (
        <div role="alert" className="rounded-xl bg-amber-100 px-3 py-2 text-sm text-amber-950" data-weather-quake>
          🌐 地震：{w.quake.recent.place}（滋賀県で最大震度{w.quake.recent.maxShiga}・{hm(w.quake.recent.at)}）
        </div>
      )}
      <div className={box}>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          {f.ok ? (
            <span className="font-medium">
              {icon(f.code, f.text)} {f.text}
            </span>
          ) : (
            <span className="text-amber-800">天気：取得できていません</span>
          )}
          {w.now.ok && <span>いま {w.now.temp}℃</span>}
          {(f.high || f.low) && (
            <span>
              {f.high && `最高 ${f.high}℃`}
              {f.low && ` / 最低 ${f.low}℃`}
            </span>
          )}
          {f.pop && <span>降水 {f.pop}%</span>}
          {small.map((x) => (
            <span key={x.code} className={`rounded-full px-2 py-0.5 text-[11px] ${cover ? "bg-white/80 text-amber-900" : "bg-amber-50 text-amber-900"}`}>
              {x.name}
            </span>
          ))}
          {!w.warnings.ok && <span className="text-[11px] text-amber-800">警報・注意報：取得できていません</span>}
        </div>
        {!cover && (
          <p className="mt-0.5 text-[10px] text-gray-500">
            草津市（気温は大津）・{w.source}
            {f.reportedAt && ` ${hm(f.reportedAt)}発表`}
            {w.warnings.reportedAt && `・警報 ${hm(w.warnings.reportedAt)}更新`}
            <a href={w.links.jma} target="_blank" rel="noopener noreferrer" className="ml-2 underline underline-offset-2">
              警報・注意報
            </a>
            <a href={w.links.city} target="_blank" rel="noopener noreferrer" className="ml-2 underline underline-offset-2">
              草津市の避難情報
            </a>
          </p>
        )}
      </div>
    </div>
  );
}
