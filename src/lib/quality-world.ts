// 第80便: 上質世界のギャラリーウォール（チワワの部屋の壁）の中身。管理画面（院長）から変えられる
// - 額ごとの「題名・ひとこと（押したときに出る説明）・開く画面・出す／出さない」と、願望の4つの言葉
// - 写真・手描きの絵の取り込みは次の段階（保存場所を決めてから）。今はすべてイラスト
// - ログイン前の表紙は既定のイラストと言葉のまま（この中身は読まない）
import { WALL_SPOTS } from "@/components/home/QualityWorldWall";

export const QUALITY_WORLD_KEY = "quality_world_wall";

export type WallItem = { id: string; title: string; note: string; href: string; hidden: boolean };
export type WallConfig = { items: WallItem[]; wishes: string[]; updatedAt?: string; updatedBy?: string };

export const DEFAULT_WISHES = ["クリニックの発展", "大切な仲間", "挑戦・成長", "幸せな未来"];

const DEFAULT_NOTES: Record<string, string> = {
  vision: "わたしたちが向かう、幸せな未来。",
  history: "南草津皮フ科のこれまでの歩み。",
  values: "感謝、誠実、分かち愛。変化を楽しむ最高のチーム医療。",
  clinic: "わたしたちの大切な場所、南草津皮フ科。",
  family: "一人ひとりの大切な家族。",
  staff: "いっしょに働く、大切な仲間たち。",
  future: "いつか実現したい、未来の美容棟。",
  wish: "実現したい願望。見るたびに思い出せるように。",
  growth: "クリニックの発展と、一人ひとりの挑戦・成長。",
};

/** 保存されている中身（無い・欠けているときは既定）で、すべての額をそろえる */
export function normalizeWall(raw: unknown): WallConfig {
  const r = (raw && typeof raw === "object" ? raw : {}) as Partial<WallConfig>;
  const saved = new Map((Array.isArray(r.items) ? r.items : []).filter((i) => i && typeof i.id === "string").map((i) => [i.id, i]));
  const items: WallItem[] = WALL_SPOTS.map((s) => {
    const v = saved.get(s.id);
    return {
      id: s.id,
      title: typeof v?.title === "string" && v.title.trim() ? v.title.trim().slice(0, 40) : s.label,
      note: typeof v?.note === "string" ? v.note.slice(0, 300) : DEFAULT_NOTES[s.id] ?? "",
      href: typeof v?.href === "string" && /^\/[a-z0-9\-/]*$/i.test(v.href) ? v.href : s.href,
      hidden: v?.hidden === true,
    };
  });
  const wishes = (Array.isArray(r.wishes) ? r.wishes : DEFAULT_WISHES).map((w) => String(w ?? "").trim().slice(0, 12));
  while (wishes.length < 4) wishes.push("");
  return { items, wishes: wishes.slice(0, 4), updatedAt: r.updatedAt, updatedBy: r.updatedBy };
}
