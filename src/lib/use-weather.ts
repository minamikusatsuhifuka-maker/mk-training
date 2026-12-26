"use client";

// 第74便: 天気を1回だけ取りに行き、表紙・ホームの天気欄・庭の景色で同じものを使う（15分ごとに更新）
import { useEffect, useState } from "react";
import type { WeatherInfo } from "@/lib/weather-server";

let cache: { at: number; data: WeatherInfo | null; failed: boolean } | null = null;
// 第77便: 前回取れた天気をこの端末に覚えておき、開いた瞬間に出す（古ければ裏で取り直す）
const LS_KEY = "portal_weather_v1";
function readSaved(): WeatherInfo | null {
  try {
    const raw = typeof window !== "undefined" ? window.localStorage.getItem(LS_KEY) : null;
    if (!raw) return null;
    const w = JSON.parse(raw) as WeatherInfo;
    // 半日より古いものは使わない（警報などが古いまま出ないように）
    if (!w?.fetchedAt || Date.now() - new Date(w.fetchedAt).getTime() > 12 * 3600e3) return null;
    return w;
  } catch {
    return null;
  }
}
let inflight: Promise<void> | null = null;
const subs = new Set<() => void>();
const TTL = 15 * 60e3;

function load(): Promise<void> {
  if (inflight) return inflight;
  // 第77便: 12秒で打ち切る（いつまでも「読みこんでいます…」のままにしない）
  inflight = fetch("/api/weather", { cache: "no-store", signal: AbortSignal.timeout(12000) })
    .then((r) => (r.ok ? (r.json() as Promise<WeatherInfo>) : Promise.reject(r.status)))
    .then((data) => {
      if (!data || typeof data !== "object" || !("forecast" in data)) throw new Error("bad");
      cache = { at: Date.now(), data, failed: false };
      try {
        window.localStorage.setItem(LS_KEY, JSON.stringify(data));
      } catch {
        /* 覚えられなくても動く */
      }
    })
    .catch(() => {
      cache = { at: Date.now(), data: cache?.data ?? null, failed: true };
    })
    .finally(() => {
      inflight = null;
      subs.forEach((f) => f());
    });
  return inflight;
}

/** 取り直す（「もう一度」ボタン用） */
export function reloadWeather(): void {
  if (cache) cache = { ...cache, failed: false };
  subs.forEach((f) => f());
  void load();
}

export function useWeather(): { weather: WeatherInfo | null; failed: boolean; loadFailed: boolean } {
  const [, setTick] = useState(0);
  useEffect(() => {
    const f = () => setTick((n) => n + 1);
    subs.add(f);
    if (!cache) {
      const saved = readSaved();
      if (saved) {
        cache = { at: 0, data: saved, failed: false };
        setTimeout(f, 0);
      }
    }
    if (!cache || Date.now() - cache.at > TTL) void load();
    const t = setInterval(() => void load(), TTL);
    return () => {
      subs.delete(f);
      clearInterval(t);
    };
  }, []);
  // failed: 一度も取れていない／loadFailed: 最新の取得に失敗（前回の表示は残す）
  return { weather: cache?.data ?? null, failed: cache?.failed === true && !cache?.data, loadFailed: cache?.failed === true };
}

/** 景色に使う天気（取れていないときは null＝天気の演出はしない。推測で雨や雪を出さない） */
export type SkyKind = "clear" | "cloudy" | "rain" | "snow";
export function skyKindOf(w: WeatherInfo | null): SkyKind | null {
  if (!w?.forecast.ok) return null;
  const c = w.forecast.code.charAt(0);
  const t = w.forecast.text;
  // 今の時間帯の天気の書き出し（「くもり 時々 雨」なら くもり）を使う
  if (c === "4" || t.startsWith("雪")) return "snow";
  if (c === "3" || t.startsWith("雨")) return "rain";
  if (c === "2" || t.startsWith("くもり")) return "cloudy";
  if (c === "1" || t.startsWith("晴")) return "clear";
  return null;
}
export function tempOf(w: WeatherInfo | null): number | null {
  if (w?.now.ok && w.now.temp !== "") return Number(w.now.temp);
  return null;
}
