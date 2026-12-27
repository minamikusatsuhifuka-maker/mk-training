"use client";

// 第77便: 表紙とホームで同じ「チワワの暮らす場所」を描く（場所の決め方・部屋・家具・眠る場所を一か所にまとめた）
// - 夜・雨・雪・寒い日（6℃以下）・お昼寝は、暖炉のあるおうちの中。それ以外は季節の庭
// - 眠るときは、暖炉の前のラグの上（部屋のまん中）
// - 21時〜朝5時は消灯
import { GardenScene, gardenSeasonOf, gardenTopColor, type GardenSeason } from "@/components/home/GardenScene";
import { IndoorScene, indoorTopColor } from "@/components/home/IndoorScene";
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

/**
 * 第78便: 景色の舞台。景色（400×260。第79便で上に天井・空をひろげた）と同じ縦横比の箱の中に、景色とチワワを「箱に対する割合」で置く。
 * 画面の大きさが変わっても、家具とチワワの位置関係がずれない。
 * 横長の枠では上（天井・空）を少し切り、縦長の枠では左右を少し切って、余った上は壁・空の色で埋める。
 */
export function SceneStage({ scene, level, tree = true, children }: { scene: PortalSceneState; level: number; tree?: boolean; children?: React.ReactNode }) {
  const top = scene.indoor ? indoorTopColor(scene.phase, scene.lightsOut) : gardenTopColor(scene.phase, scene.sky, scene.season);
  return (
    <div className="absolute inset-0 overflow-hidden" style={{ containerType: "size", background: top }}>
      <div
        className="absolute bottom-0 left-1/2 -translate-x-1/2"
        style={{ width: "max(100cqw, min(calc(100cqh * 400 / 260), 150cqw))", aspectRatio: "400 / 260" }}
      >
        <PortalSceneBg scene={scene} level={level} tree={tree} />
        {children}
      </div>
    </div>
  );
}

/** 舞台の中の位置（景色の座標 x=0〜400・下端からの高さ y=0〜260）と、チワワの幅（景色の座標） */
export function stagePos(x: number, yFromBottom: number, width: number): React.CSSProperties {
  return { position: "absolute", left: `${(x / 400) * 100}%`, bottom: `${(yFromBottom / 260) * 100}%`, width: `${(width / 400) * 100}%`, transform: "translateX(-50%)" };
}
/** 眠る場所（暖炉の前のラグの上） */
// 第79便: 小型犬らしい大きさに（暖炉の幅の6割ほど）
export const SLEEP_POS = stagePos(188, 4, 64);
/** 起きているときの大きさ（座る・歩く） */
export const DOG_AWAKE_W = 50;

/** 背景（部屋 または 庭） */
export function PortalSceneBg({ scene, level, tree = true }: { scene: PortalSceneState; level: number; tree?: boolean }) {
  return scene.indoor ? (
    <IndoorScene phase={scene.phase} sky={scene.sky} season={scene.season} cold={scene.cold} lightsOut={scene.lightsOut} />
  ) : (
    <GardenScene level={level} season={scene.season} tree={tree} phase={scene.phase} sky={scene.sky} />
  );
}

