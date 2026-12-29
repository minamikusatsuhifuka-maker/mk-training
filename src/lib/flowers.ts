// 第90便: チワワの部屋のお花 — 当院の「お誕生日にお花を贈る文化」（仲間を大切にする・感謝・承認・分かち愛の象徴）
// - ふだんの月：おしゃれな花瓶に季節のお花（月ごとに種類と色が変わる）
// - スタッフの誕生月：1か月間、少し華やかな花束（同じ月に何人いても、一つの花束でいっしょにお祝い）
// - 第142便: 誕生月の花束と当日のお祝いのひとことに名前は出さない（「大切な仲間」）。誕生日を入れている全員・ログイン後だけ
// - 表紙（ログイン前）は季節のお花だけ（個人の情報は出さない）
export const FLOWER_SETTINGS_KEY = "flower_settings";

export type Flower = { name: string; petal: string; center: string; leaf: string };
/** 月ごとの季節のお花（1月〜12月） */
export const MONTH_FLOWERS: Flower[] = [
  { name: "スイートピー", petal: "#E9C3CF", center: "#F4E2E7", leaf: "#8FA88E" },
  { name: "チューリップ", petal: "#E6A9A9", center: "#F2D3B8", leaf: "#7F9C80" },
  { name: "ミモザ", petal: "#EBD27A", center: "#F3E39F", leaf: "#93A88A" },
  { name: "ラナンキュラス", petal: "#EDB9B0", center: "#F6DCCF", leaf: "#7F9C80" },
  { name: "芍薬", petal: "#E7B8C3", center: "#F2D8DE", leaf: "#7F9C80" },
  { name: "紫陽花", petal: "#AFB9D6", center: "#CDD3E6", leaf: "#7F9C80" },
  { name: "ひまわり", petal: "#EFC75E", center: "#9C7B4E", leaf: "#7F9C80" },
  { name: "トルコキキョウ", petal: "#C9B8DA", center: "#E6DCEF", leaf: "#7F9C80" },
  { name: "ダリア", petal: "#D89A8E", center: "#EBC2B8", leaf: "#7F9C80" },
  { name: "コスモス", petal: "#E8B5C6", center: "#EBD27A", leaf: "#8FA88E" },
  { name: "バラ", petal: "#D9A0A6", center: "#E9C4C7", leaf: "#6E8C70" },
  { name: "ポインセチア", petal: "#C9545A", center: "#EBD27A", leaf: "#5E8A68" },
];

export type FlowerSettings = { birthdayBouquet: boolean; message: string; updatedAt?: string; updatedBy?: string };
export const DEFAULT_FLOWER_SETTINGS: FlowerSettings = { birthdayBouquet: true, message: "今日は大切な仲間のお誕生日。おめでとう！いつもありがとう🌷" };
export function normalizeFlowerSettings(raw: unknown): FlowerSettings {
  const r = (raw && typeof raw === "object" ? raw : {}) as Partial<FlowerSettings>;
  return {
    birthdayBouquet: r.birthdayBouquet !== false,
    message: typeof r.message === "string" && r.message.trim() ? r.message.trim().slice(0, 80) : DEFAULT_FLOWER_SETTINGS.message,
    updatedAt: r.updatedAt,
    updatedBy: r.updatedBy,
  };
}
export type BirthdayView = { month: number; bouquet: boolean; count: number; names: string[]; todayNames: string[]; todayCount?: number; message: string };
