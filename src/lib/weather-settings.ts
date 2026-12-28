// 第123便: 天気の基本設定（管理画面「🌤 天気の設定」で院長・事務長が決める）
//   草津市は固定（気象庁の区域コードはサーバーの定数）。ここで決めるのは「何を出すか」だけ
//   読むのは /api/weather（表紙＝ログイン前でも使うので、中身は表示のスイッチだけ・個人の情報は持たない）
export const WEATHER_SETTINGS_KEY = "weather_settings";
export type WeatherSettings = {
  /** 表紙（ログイン画面）に天気を出す */
  showOnCover: boolean;
  /** 今日・明日・あさっての3日分を出す */
  showDays: boolean;
  /** 発生中の台風を出す */
  showTyphoon: boolean;
  /** 一人ひとりが地域を足せる（最大3つ） */
  allowRegions: boolean;
};
export const DEFAULT_WEATHER_SETTINGS: WeatherSettings = { showOnCover: true, showDays: true, showTyphoon: true, allowRegions: true };
export function normalizeWeatherSettings(v: unknown): WeatherSettings {
  const o = v && typeof v === "object" ? (v as Record<string, unknown>) : {};
  const b = (k: keyof WeatherSettings) => (typeof o[k] === "boolean" ? (o[k] as boolean) : DEFAULT_WEATHER_SETTINGS[k]);
  return { showOnCover: b("showOnCover"), showDays: b("showDays"), showTyphoon: b("showTyphoon"), allowRegions: b("allowRegions") };
}
export const FIXED_REGION = { name: "滋賀県 草津市", note: "天気は気象庁の「滋賀県南部」、気温は「大津」の観測、警報・注意報は「草津市」" };
