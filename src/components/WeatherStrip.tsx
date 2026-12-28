"use client";

// 第71便: 草津市の天気・気温・警報・注意報・地震（気象庁）。表紙とホームで使う
// - ふだんは1行。警報（レベル3）以上は目立つ帯、注意報は小さな札
// - 取れなかったものは「取得できていません」と出す（正常とは表示しない）
import { reloadWeather, useWeather } from "@/lib/use-weather";
import { useState } from "react";
import Link from "next/link";
import { RegionLine, RegionTabs, useRegionWeather, type RegionItem } from "@/components/WeatherRegions";

const icon = (code: string, text: string) => {
  const c = code.charAt(0);
  if (c === "4" || text.includes("雪")) return "❄️";
  if (c === "3" || text.includes("雨")) return "☔";
  if (c === "2" || text.startsWith("くもり")) return "☁️";
  if (c === "1" || text.startsWith("晴")) return "☀️";
  return "🌤";
};
const WD = ["日", "月", "火", "水", "木", "金", "土"];
const dayLabel = (ymd: string, i: number) => {
  const d = new Date(`${ymd}T00:00:00+09:00`);
  return { top: ["今日", "明日", "あさって"][i] ?? "", sub: `${d.getMonth() + 1}/${d.getDate()}(${WD[d.getDay()]})` };
};
const hm = (iso: string) => (iso ? new Date(iso).toLocaleTimeString("ja-JP", { timeZone: "Asia/Tokyo", hour: "2-digit", minute: "2-digit" }) : "");

export function WeatherStrip({ variant = "home", regions: showRegions = true }: { variant?: "home" | "cover"; regions?: boolean }) {
  // 第74便: 天気は1回だけ取り、庭の景色とも同じものを使う
  const { weather: w, failed, loadFailed, fresh } = useWeather();
  // 第86便: 登録した地域はタブで切り替え（ログイン後のホームだけ）。詳細は押したときだけ開く
  const reg = useRegionWeather();
  const [sel, setSel] = useState("kusatsu");
  const [open, setOpen] = useState(false);
  const allowRegions = w?.settings?.allowRegions !== false;
  const regionsOn = allowRegions && showRegions && variant === "home" && (reg.regions?.length ?? 0) > 0;

  const cover = variant === "cover";
  const box = cover ? "text-[13px]" : "rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm";
  if (!w) {
    return (
      <div className={box} data-weather>
        {failed ? (
          <span className="text-amber-800">
            天気・防災情報を取得できませんでした。{" "}
            <button type="button" onClick={reloadWeather} className="underline underline-offset-2">
              もう一度
            </button>
            {" ／ "}
            <a href="https://www.jma.go.jp/bosai/forecast/#area_type=offices&area_code=250000" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">
              気象庁で見る↗
            </a>
          </span>
        ) : (
          <span className="text-gray-500">天気を読みこんでいます…</span>
        )}
      </div>
    );
  }
  // 第78便: 警報・注意報は、いま取れたものだけを「いま出ている」として出す（前回の内容は出さない）
  const big = fresh ? w.warnings.list.filter((x) => x.level >= 2) : [];
  const small = fresh ? w.warnings.list.filter((x) => x.level === 1) : [];
  const f = w.forecast;
  // 第123便: 管理画面で「表紙に出さない」にしたとき
  if (cover && w.settings?.showOnCover === false) return null;
  const selItem: RegionItem | undefined = regionsOn && sel !== "kusatsu" ? reg.items?.find((i) => i.code === sel) : undefined;
  const days = regionsOn && sel !== "kusatsu" ? (w.settings?.showDays === false ? [] : (selItem?.days ?? [])) : (w.days ?? []);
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
      {/* 第121便: 台風が発生しているときは、見通しを立てられるよう気象庁の台風情報へ */}
      {fresh && (w.typhoon?.list.length ?? 0) > 0 && (
        <div role="status" className="rounded-xl bg-sky-100 px-3 py-2 text-sm text-sky-950" data-weather-typhoon>
          🌀 {w.typhoon!.list.join("・")}が発生しています
          <a href={w.links.typhoon ?? "https://www.jma.go.jp/bosai/map.html#contents=typhoon"} target="_blank" rel="noopener noreferrer" className="ml-2 underline underline-offset-2">
            進路を気象庁で見る ↗
          </a>
        </div>
      )}
      {w.quake.recent && (
        <div role="alert" className="rounded-xl bg-amber-100 px-3 py-2 text-sm text-amber-950" data-weather-quake>
          🌐 地震：{w.quake.recent.place}（滋賀県で最大震度{w.quake.recent.maxShiga}・{hm(w.quake.recent.at)}）
        </div>
      )}
      <div className={box}>
        {/* 第123便: 上の段＝地域（草津市は固定＋自分で足した地域）と、右に ⚙ 地域の設定（いつも同じ場所） */}
        {!cover && (
          <div className="mb-1 flex items-start justify-between gap-2">
            {regionsOn ? (
              <RegionTabs sel={sel} onSel={setSel} regions={reg.regions ?? []} items={reg.items} kusatsuAlert={big.length > 0} />
            ) : (
              <span className="inline-flex items-center rounded-full bg-[#56705A] px-2.5 py-0.5 text-[12px] text-white">草津市</span>
            )}
            {allowRegions && (
              <Link
                href="/profile/weather"
                className="inline-flex min-h-[32px] shrink-0 items-center gap-1 rounded-full border border-[#E3DED6] bg-white px-2.5 text-[12px] text-[#4A5650] hover:bg-[#F7F5F0] pointer-coarse:min-h-[44px]"
                aria-label="天気の地域を設定する（草津市のほかに3つまで）"
                title="天気の地域を設定する（草津市のほかに3つまで）"
              >
                <span aria-hidden="true">⚙</span> 地域
              </Link>
            )}
          </div>
        )}
        {regionsOn && sel !== "kusatsu" ? (
          <RegionLine item={reg.items?.find((i) => i.code === sel)} failed={reg.failed} />
        ) : (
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
          {fresh && !w.warnings.ok && <span className="text-[11px] text-amber-800">警報・注意報：取得できていません</span>}
          {!fresh && (
            <a href={w.links.jma} target="_blank" rel="noopener noreferrer" className="text-[11px] text-amber-800 underline underline-offset-2">
              {loadFailed ? "警報・注意報：取得できません（気象庁で確認↗）" : "警報・注意報：最新を確認中…"}
            </a>
          )}
          {!cover && w.fetchedAt && <span className="text-[11px] text-gray-500">{hm(w.fetchedAt)}更新</span>}
          {cover && w.fetchedAt && (
            <span className="text-[11px] opacity-80">
              {hm(w.fetchedAt)}更新{loadFailed ? "（前回の内容）" : ""}
            </span>
          )}
        </div>
        )}
        {/* 第121便: 3日間の天気。台風・大雨の見通しを立てやすく（第123便: 登録した地域を選んだときは、その地域の3日分） */}
        {days.length > 0 && (
          <div className={`mt-1.5 grid grid-cols-3 gap-1.5 ${cover ? "" : "border-t border-gray-100 pt-1.5"}`} data-weather-days>
            {days.map((d, i) => (
              <div key={d.date} className={`rounded-lg px-1.5 py-1.5 text-center ${i === 0 ? (cover ? "bg-white/80" : "bg-[#EEF3EC]") : cover ? "bg-white/60" : "bg-gray-50"}`}>
                {/* 第123便: 文字を大きく・濃く（最高は赤・最低は青・降水確率は傘） */}
                <p className="text-[11px] font-semibold leading-tight text-[#38443E]">
                  {dayLabel(d.date, i).top} <span className="font-normal text-[#5F6B64]">{dayLabel(d.date, i).sub}</span>
                </p>
                <p className="text-xl leading-tight" title={d.text} aria-label={d.text || "天気"}>
                  {icon(d.code, d.text)}
                </p>
                <p className="text-[13px] font-semibold leading-tight">
                  {d.high ? <span className="text-[#B4232A]">{d.high}℃</span> : <span className="text-gray-400">－</span>}
                  <span className="text-gray-400"> / </span>
                  {d.low ? <span className="text-[#1F5F9E]">{d.low}℃</span> : <span className="text-gray-400">－</span>}
                </p>
                <p className="text-[12px] leading-tight text-[#1F5F9E]">☂ {d.pop ? `${d.pop}%` : "－"}</p>
              </div>
            ))}
          </div>
        )}
        {!cover && (
          <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} className="mt-0.5 text-[10px] text-gray-500 hover:underline">
            {open ? "詳細を閉じる ▴" : "情報源・更新時刻 ▾"}
          </button>
        )}
        {!cover && open && (
          <p className="mt-0.5 text-[10px] text-gray-500">
            草津市（気温は大津）・{w.source}
            {f.reportedAt && ` ${hm(f.reportedAt)}発表`}
            {w.warnings.reportedAt && `・警報 ${hm(w.warnings.reportedAt)}更新`}
            {w.fetchedAt && `・${hm(w.fetchedAt)}に取得`}
            {loadFailed && <span className="text-amber-800">（最新の取得に失敗・前回の内容）</span>}
            <a href={w.links.jma} target="_blank" rel="noopener noreferrer" className="ml-2 underline underline-offset-2">
              警報・注意報
            </a>
            <a href={w.links.city} target="_blank" rel="noopener noreferrer" className="ml-2 underline underline-offset-2">
              草津市の避難情報
            </a>
            {w.links.week && (
              <a href={w.links.week} target="_blank" rel="noopener noreferrer" className="ml-2 underline underline-offset-2">
                1週間の天気
              </a>
            )}
            <a href={w.links.typhoon ?? "https://www.jma.go.jp/bosai/map.html#contents=typhoon"} target="_blank" rel="noopener noreferrer" className="ml-2 underline underline-offset-2">
              台風情報
            </a>
          </p>
        )}
      </div>
    </div>
  );
}
