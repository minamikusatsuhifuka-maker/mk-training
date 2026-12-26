"use client";

// 第74便: 天気を1回だけ取りに行き、表紙・ホームの天気欄・庭の景色で同じものを使う（15分ごとに更新）
import { useEffect, useSyncExternalStore } from "react";
import type { WeatherInfo } from "@/lib/weather-server";

// fresh: いま取れたもの（false＝この端末に覚えていた前回の内容）
type Cache = { at: number; data: WeatherInfo | null; failed: boolean; fresh: boolean };
let cache: Cache | null = null;
// 第77便: 前回取れた天気をこの端末に覚えておき、開いた瞬間に出す（古ければ裏で取り直す）
const LS_KEY = "portal_weather_v1";
function readSaved(): WeatherInfo | null {
  try {
    const raw = typeof window !== "undefined" ? window.localStorage.getItem(LS_KEY) : null;
    if (!raw) return null;
    const w = JSON.parse(raw) as WeatherInfo;
    // 3時間より古いものは使わない（警報などが古いまま出ないように）
    if (!w?.fetchedAt || Date.now() - new Date(w.fetchedAt).getTime() > 3 * 3600e3) return null;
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
  // 古いiPhoneでも動くよう AbortController で打ち切る
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 12000);
  inflight = fetch("/api/weather", { cache: "no-store", signal: ctl.signal })
    .then((r) => (r.ok ? (r.json() as Promise<WeatherInfo>) : Promise.reject(r.status)))
    .then((data) => {
      if (!data || typeof data !== "object" || !("forecast" in data)) throw new Error("bad");
      cache = { at: Date.now(), data, failed: false, fresh: true };
      try {
        window.localStorage.setItem(LS_KEY, JSON.stringify(data));
      } catch {
        /* 覚えられなくても動く */
      }
    })
    .catch(() => {
      cache = { at: Date.now(), data: cache?.data ?? null, failed: true, fresh: false };
    })
    .finally(() => {
      clearTimeout(timer);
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

// 第78便: React Compiler が「画面の外の変数（cache）」を読む結果を覚えてしまい、取れても表示が変わらなかった
// （いつまでも「天気を読みこんでいます…」）。React 標準の useSyncExternalStore で、変わったら必ず描き直す
type Snap = Cache | null;
const subscribe = (f: () => void) => {
  subs.add(f);
  return () => {
    subs.delete(f);
  };
};
const getSnap = (): Snap => cache;
const getServerSnap = (): Snap => null;
let started = false;

export function useWeather(): { weather: WeatherInfo | null; failed: boolean; loadFailed: boolean; fresh: boolean } {
  const snap = useSyncExternalStore(subscribe, getSnap, getServerSnap);
  useEffect(() => {
    if (!cache) {
      const saved = readSaved();
      if (saved) {
        cache = { at: 0, data: saved, failed: false, fresh: false };
        subs.forEach((f) => f());
      }
    }
    if (!cache || Date.now() - cache.at > TTL) void load();
    if (started) return;
    started = true;
    setInterval(() => void load(), TTL);
  }, []);
  // failed: 一度も取れていない／loadFailed: 最新の取得に失敗（前回の表示は残す）
  return { weather: snap?.data ?? null, failed: snap?.failed === true && !snap?.data, loadFailed: snap?.failed === true, fresh: snap?.fresh === true };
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
