// 第126便: メンバーの区分（院長・河村だけ）— 純関数と型
//
// 何を持つか（ほかの場所と重ねない）:
// - 全員: 職種（アカウントのない人だけ。アカウントのある人は本人のプロフィールの役職）・勤務形態（常勤／非常勤）・拠点
// - アカウントのない人（運用開始前から育休中の人・医師など）: 在籍の状態・入職日・ふりがな・メモ
//   アカウントのある人の在籍は、今までどおり その人のページ › 基本情報（人事手続きと連動）が正本。ここでは持たない
// - 拠点は、美容棟（2028年12月予定）・分院に備えて最初から持つ（既定＝南草津皮フ科）
// 保存先: content_store "staff_registry"（管理者だけ書ける・サーバーだけ読める）
// 名前は formatPersonName でそろえる（第116便）。行は消さず「退職」で管理（間違いで足した行だけ削除できる）

export const STAFF_REGISTRY_KEY = "staff_registry";

export const JOB_TYPES = ["医師", "看護師", "マルチタスク医療事務", "その他"] as const;
export type JobType = (typeof JOB_TYPES)[number];

export type WorkStyle = "full" | "part";
export const WORK_STYLES: { value: WorkStyle; label: string }[] = [
  { value: "full", label: "常勤" },
  { value: "part", label: "非常勤" },
];

/** アカウントのない人の在籍（アカウントのある人は staff-contacts の employment が正本） */
export type RegistryStatus = "active" | "prenatal" | "childcare" | "leave" | "left";
export const REGISTRY_STATUSES: { value: RegistryStatus; label: string; badge: string }[] = [
  { value: "active", label: "在職中", badge: "在職中" },
  { value: "prenatal", label: "産休中（産前・産後）", badge: "🤱 産休中" },
  { value: "childcare", label: "育休中", badge: "🍼 育休中" },
  { value: "leave", label: "休職中", badge: "🌿 休職中" },
  { value: "left", label: "退職", badge: "退職" },
];
/** 一覧の絞り込み（在職／休み中／退職）にそろえるための読み替え */
export function statusToEmployment(s: RegistryStatus): "active" | "maternity" | "leave" | "left" {
  return s === "prenatal" || s === "childcare" ? "maternity" : s;
}

export type Site = { id: string; name: string };
export const DEFAULT_SITE: Site = { id: "minamikusatsu", name: "南草津皮フ科" };

export type RegistryEntry = {
  /** "u:<userId>"（アカウントあり）か "n:<名前>"（アカウントなし・名前は formatPersonName 済み） */
  key: string;
  name: string;
  kana: string;
  /** アカウントのない人だけ使う（ある人は本人のプロフィールの役職） */
  jobType: JobType | "";
  workStyle: WorkStyle;
  siteId: string;
  /** アカウントのない人だけ */
  status: RegistryStatus;
  joinedOn: string;
  memo: string;
  updatedAt: string;
};

export type StaffRegistry = { sites: Site[]; items: RegistryEntry[] };

const ymd = (v: unknown) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : "");
const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

export function normalizeRegistry(v: unknown, formatName: (s: string) => string): StaffRegistry {
  const o = v && typeof v === "object" ? (v as Record<string, unknown>) : {};
  const sitesRaw = Array.isArray(o.sites) ? o.sites : [];
  const sites: Site[] = [];
  for (const s of sitesRaw) {
    const r = s && typeof s === "object" ? (s as Record<string, unknown>) : {};
    const id = str(r.id, 40).replace(/[^a-z0-9_-]/gi, "");
    const name = str(r.name, 40);
    if (id && name && !sites.some((x) => x.id === id)) sites.push({ id, name });
  }
  if (!sites.some((s) => s.id === DEFAULT_SITE.id)) sites.unshift(DEFAULT_SITE);
  const items: RegistryEntry[] = [];
  for (const it of Array.isArray(o.items) ? o.items : []) {
    const e = it && typeof it === "object" ? (it as Record<string, unknown>) : {};
    let key = str(e.key, 120);
    const name = formatName(str(e.name, 60));
    if (key.startsWith("n:")) key = `n:${formatName(key.slice(2))}`;
    if (!/^(u|n):.+/.test(key) || !name || items.some((x) => x.key === key)) continue;
    const siteId = sites.some((s) => s.id === e.siteId) ? (e.siteId as string) : DEFAULT_SITE.id;
    items.push({
      key,
      name,
      kana: str(e.kana, 60),
      jobType: (JOB_TYPES as readonly string[]).includes(e.jobType as string) ? (e.jobType as JobType) : "",
      workStyle: e.workStyle === "part" ? "part" : "full",
      siteId,
      status: REGISTRY_STATUSES.some((x) => x.value === e.status) ? (e.status as RegistryStatus) : "active",
      joinedOn: ymd(e.joinedOn),
      memo: str(e.memo, 500),
      updatedAt: str(e.updatedAt, 40),
    });
  }
  return { sites, items };
}

export const registryKeyForUser = (userId: string) => `u:${userId}`;
export const registryKeyForName = (name: string) => `n:${name}`;
export const workStyleLabel = (w: WorkStyle) => (w === "part" ? "非常勤" : "常勤");
export const registryStatusBadge = (s: RegistryStatus) => REGISTRY_STATUSES.find((x) => x.value === s)?.badge ?? "在職中";
