// 第55便: 特別な日に、当院のチワワがあいさつする（帽子もかぶる）。日付は日本時間
export type DogHat = "santa" | "newyear" | "witch";
export type DogDay = { line: string; hat: DogHat | null };

export function dogDayOf(ymd: string): DogDay | null {
  const md = ymd.slice(5);
  if (md === "12-24" || md === "12-25") return { line: "メリークリスマス！🎄 いつもありがとう。すてきな一日になりますように", hat: "santa" };
  if (md === "12-31") return { line: "今年も一年ありがとう！よいお年を", hat: null };
  if (md >= "01-01" && md <= "01-03") return { line: "あけましておめでとう！今年もよろしくね", hat: "newyear" };
  if (md === "10-31") return { line: "ハッピーハロウィン！🎃", hat: "witch" };
  return null;
}
