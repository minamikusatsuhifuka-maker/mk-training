// 第19便: どの画面が何回開かれたか（個人は特定しない・画面ごとの回数だけ）— 純関数
//   保存: content_store "usage:YYYY-MM" = { counts: { "/tasks": 12, "/staff-growth/[id]": 3, ... } }

/** 個別のIDを含む道（/staff-growth/abc123 など）を1つにまとめる。数え過ぎない・人を特定しないため */
export function normalizeUsagePath(raw: string): string | null {
  if (typeof raw !== "string" || !raw.startsWith("/")) return null;
  const path = raw.split("?")[0].split("#")[0].replace(/\/+$/, "") || "/";
  if (path.length > 120) return null;
  if (/^\/(login|reset-password|join|api)(\/|$)/.test(path)) return null;
  const segs = path.split("/").filter(Boolean).slice(0, 3);
  const norm = segs.map((s) =>
    /^[0-9a-f-]{16,}$/i.test(s) || /^\d+$/.test(s) || /^[A-Za-z0-9_-]{20,}$/.test(s) ? "[id]" : s
  );
  return "/" + norm.join("/");
}

export const usageKey = (ym: string) => `usage:${ym}`;

export function topUsage(counts: Record<string, number>, n = 10): { path: string; count: number }[] {
  return Object.entries(counts)
    .map(([path, count]) => ({ path, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, n);
}
