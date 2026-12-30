// 第169便: 旧院内アプリの全データ（表ごとの配列のJSON）を読むための共通の部品
// 旧名簿（staff 表）の id → 名前 → ポータルの名簿の userId。名前が合わない人は "n:名前"（あとで付け替えられる）
import { formatPersonName } from "./staff-sheet";

export type LegacyAll = Record<string, unknown>;

export function readLegacyAll(data: unknown, need: string[]): LegacyAll {
  const d = (data ?? {}) as Record<string, unknown>;
  const all = (d.all_data && typeof d.all_data === "object" ? d.all_data : Array.isArray(d) ? (d[0] as Record<string, unknown>)?.all_data : d) as LegacyAll;
  if (!all || typeof all !== "object") throw new Error("旧院内アプリの全データ（院内アプリ_全データ_….json）を選んでください");
  if (!need.some((t) => Array.isArray(all[t]))) throw new Error(`このファイルには ${need.join("・")} の表が入っていません。旧院内アプリの全データを選んでください`);
  return all;
}

export function legacyPersonMap(all: LegacyAll, roster: { id: string; name: string }[]) {
  const byName = new Map(roster.map((p) => [formatPersonName(p.name), p.id]));
  const names = new Map<string, string>();
  for (const s of (all.staff as { id: string; name: string }[]) ?? []) names.set(String(s.id), formatPersonName(String(s.name ?? "")));
  const unknown = new Map<string, string>();
  const personOf = (oldId: string, mapping: Record<string, string> = {}) => {
    if (!oldId) return "";
    if (mapping[oldId]) return mapping[oldId];
    const nm = names.get(oldId) ?? "";
    const uid = byName.get(nm);
    if (uid) return uid;
    unknown.set(oldId, nm || oldId.slice(0, 4));
    return `n:${nm || oldId.slice(0, 4)}`;
  };
  return { personOf, unknown, names };
}
