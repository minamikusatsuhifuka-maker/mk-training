"use client";

// 第85便: 本人が登録した天気の地域（最大3つ）。本人だけの保存（private_store・ほかのスタッフには見えない・別の端末でも同じ）
import { useEffect, useState } from "react";
import { getRecord, upsertRecord } from "@/lib/private-store-client";

export type MyRegion = { code: string; name: string; pref: string };
const TYPE = "weather_regions";
const KEY = "regions";
export const MAX_REGIONS = 3;
export const REGIONS_CHANGED = "portal:weather-regions-changed";

export async function loadMyRegions(): Promise<MyRegion[]> {
  const rec = await getRecord<{ list?: MyRegion[] }>(TYPE, KEY).catch(() => null);
  const list = Array.isArray(rec?.data?.list) ? rec!.data!.list! : [];
  return list.filter((r) => r && /^\d{7}$/.test(r.code)).slice(0, MAX_REGIONS);
}
export async function saveMyRegions(list: MyRegion[]): Promise<void> {
  await upsertRecord(TYPE, KEY, { list: list.slice(0, MAX_REGIONS), updatedAt: new Date().toISOString() });
  window.dispatchEvent(new Event(REGIONS_CHANGED));
}
export function useMyRegions(): MyRegion[] | null {
  const [list, setList] = useState<MyRegion[] | null>(null);
  useEffect(() => {
    let alive = true;
    const load = () => loadMyRegions().then((l) => alive && setList(l));
    void load();
    window.addEventListener(REGIONS_CHANGED, load);
    return () => {
      alive = false;
      window.removeEventListener(REGIONS_CHANGED, load);
    };
  }, []);
  return list;
}
