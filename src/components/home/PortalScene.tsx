"use client";

// 第77便: 表紙とホームで同じ「チワワの暮らす場所」を描く（場所の決め方・部屋・家具・眠る場所を一か所にまとめた）
// - 夜・雨・雪・寒い日（6℃以下）・お昼寝は、暖炉のあるおうちの中。それ以外は季節の庭
// - 眠るときは、暖炉の前のラグの上（部屋のまん中）
// - 21時〜朝5時は消灯
import type { CSSProperties } from "react";
import { GardenScene, gardenSeasonOf, type GardenSeason } from "@/components/home/GardenScene";
import { IndoorScene } from "@/components/home/IndoorScene";
import { jstHour, phaseOf, type DayPhase } from "@/lib/day-phase";
import { skyKindOf, tempOf, useWeather, type SkyKind } from "@/lib/use-weather";

export type PortalSceneState = {
  phase: DayPhase;
  sky: SkyKind | null;
  season: GardenSeason;
  cold: boolean;
  indoor: boolean;
  lightsOut: boolean;
  /** 夜（21時〜5時）はおやすみ */
  bedtime: boolean;
};

export function usePortalScene(now: Date, napping = false): PortalSceneState {
  const { weather } = useWeather();
  const sky = skyKindOf(weather);
  const temp = tempOf(weather);
  const h = jstHour(now);
  const phase = phaseOf(h);
  const cold = temp !== null && temp <= 6;
  const ymd = now.toLocaleDateString("sv-SE", { timeZone: "Asia/Tokyo" });
  const bedtime = h >= 21 || h < 5;
  return {
    phase,
    sky,
    season: gardenSeasonOf(ymd),
    cold,
    indoor: phase === "night" || sky === "rain" || sky === "snow" || cold || napping,
    lightsOut: bedtime,
    bedtime,
  };
}

/** 背景（部屋 または 庭） */
export function PortalSceneBg({ scene, level, tree = true }: { scene: PortalSceneState; level: number; tree?: boolean }) {
  return scene.indoor ? (
    <IndoorScene phase={scene.phase} sky={scene.sky} season={scene.season} cold={scene.cold} lightsOut={scene.lightsOut} />
  ) : (
    <GardenScene level={level} season={scene.season} tree={tree} phase={scene.phase} sky={scene.sky} />
  );
}

/** 眠る場所（暖炉の前のラグ・部屋のまん中） */
export const SLEEP_SPOT: CSSProperties = { left: "50%", bottom: 0, transform: "translateX(-50%)" };
