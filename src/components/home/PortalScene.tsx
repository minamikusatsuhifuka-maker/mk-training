"use client";

// 第77便: 表紙とホームで同じ「チワワの暮らす場所」を描く（場所の決め方・部屋・家具・眠る場所を一か所にまとめた）
// - 第139便: 基本はおうちの中（理念・額・写真が見える）。庭は切り替えたときだけ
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

/** 第139便: 過ごす場所は「室内」が基本。庭は見る人が自分で切り替えたときだけ（天気・時間帯で勝手に庭へ出ない）。
 *  室内・庭のどちらでも、季節・天気・昼夜（窓の外・空・明かり）は反映する */
export type SceneView = "indoor" | "garden";
export function usePortalScene(now: Date, _napping = false, view: SceneView = "indoor"): PortalSceneState {
  const { weather } = useWeather();
  const sky = skyKindOf(weather);
  const temp = tempOf(weather);
  const h = jstHour(now);
  const phase = phaseOf(h);
  const cold = temp !== null && temp <= 6;
  const ymd = now.toLocaleDateString("sv-SE", { timeZone: "Asia/Tokyo" });
  // 第86便: 生活リズム（17:30〜はおうちでくつろぐ・21:00〜6:00は眠る）
  const bedtime = h >= 21 || h < 6;
  return {
    phase,
    sky,
    season: gardenSeasonOf(ymd),
    cold,
    indoor: view !== "garden",
    lightsOut: bedtime,
    bedtime,
  };
}

/**
 * 第78便→第80便: 景色の舞台。景色（400×260）と同じ縦横比の箱に、景色とチワワを「箱に対する割合」で置く。
 * 枠の中に部屋全体がそのまま収まる大きさにする（縦横比を保ち、どの画面でも額や家具が切れない）。
 * 表紙とホームは、同じ部屋を違う大きさで見ているだけ。枠のほうが横長・縦長のときに余る部分は、天井・床（空・芝）の色でつなぐ。
 */
export function SceneStage({ scene, level, tree = true, wall = null, children }: { scene: PortalSceneState; level: number; tree?: boolean; wall?: WallView | null; children?: React.ReactNode }) {
  const top = scene.indoor ? indoorTopColor(scene.phase, scene.lightsOut) : gardenTopColor(scene.phase, scene.sky, scene.season);
  const bottom = scene.indoor ? (scene.lightsOut ? "#4A4238" : "#E3CDAC") : "#C9D8C0"; // 床はオークのまま
  return (
    <div className="absolute inset-0 overflow-hidden" style={{ containerType: "size", background: `linear-gradient(${top} 50%, ${bottom} 50%)` }}>
      <div
        className="scene-fit absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"
      >
        <PortalSceneBg scene={scene} level={level} tree={tree} wall={wall} />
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
export type WallView = { wishes: string[]; hidden: string[]; bouquet?: boolean; bouquetCount?: number; thanksFlowers?: number };

export function PortalSceneBg({ scene, level, tree = true, wall = null }: { scene: PortalSceneState; level: number; tree?: boolean; wall?: WallView | null }) {
  return scene.indoor ? (
    <IndoorScene phase={scene.phase} sky={scene.sky} season={scene.season} cold={scene.cold} lightsOut={scene.lightsOut} wall={wall} bouquet={wall?.bouquet === true} bouquetCount={wall?.bouquetCount ?? 1} thanksFlowers={wall?.thanksFlowers ?? 0} />
  ) : (
    <GardenScene level={level} season={scene.season} tree={tree} phase={scene.phase} sky={scene.sky} />
  );
}

