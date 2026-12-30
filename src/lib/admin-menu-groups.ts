// 管理画面の左のメニューのグループ（指示書241）— 純関数・依存なし
//
// 【決まり】
//   ・「📊 ダッシュボード」はグループに入れず、いちばん上に置く
//   ・院長がグループを作る・名前を変える・消す・順番を変える・メニューを別のグループへ移す・グループの中の順番を変える
//   ・メニューが消えないように：グループを消したら中のメニューは「その他」へ。どのグループにも入っていないメニュー（今後増えた物も）は「その他」へ自動で入る。
//     「その他」は消せない。中身が無いときは左のメニューに出さない（ほかのグループも、中身が無ければ出さない）
//   ・メニューの名前・行き先・見られる人は変えない（並べ方と見せ方だけ）。見られる項目の判定は今までどおり AdminShell 側
// 保存は content_store の ADMIN_MENU_GROUPS_KEY（読むのはログイン済み・書くのは院長だけ）。
// 依存なし（"@/" を使わない）＝ node --experimental-strip-types で直接確かめられる。

/** 第46便: 一般的な並び（6つのグループ）に組み直したので、保存先を新しくした。
 *  前の振り分けは content_store の "admin_menu_groups" にそのまま残っている（戻すときはこの値を元に戻す） */
export const ADMIN_MENU_GROUPS_KEY = "admin_menu_groups_v4";
// 第90便: 院長・河村が日常的に使う前提で、目的別の10のまとまりに組み直した（v3 は "admin_menu_groups_v3" に残っている）
// 第85便: 管理画面全体を見直し、関連する設定を9つのまとまりに組み直したので保存先を新しくした。
//   前の振り分けは "admin_menu_groups_v2"（その前は "admin_menu_groups"）にそのまま残っている
/** 「🧭 サイドバー構成」で保存したら、すぐ左のメニューに反映するための合図（window のイベント名） */
export const ADMIN_MENU_UPDATED_EVENT = "mk-admin-menu-updated";
export const OTHER_GROUP_ID = "other";
export const OTHER_GROUP_LABEL = "その他";
/** グループに入れず、いちばん上に置く項目 */
export const TOP_MENU_KEY = "dashboard";
/** 第36便: ダッシュボードのすぐ下に固定で置く「⚙ 設定のまとめ」（グループに入れない） */
export const SETUP_MENU_KEY = "setup";
/** 276: 💗 欲求の一覧（院長だけ） */
export const NEEDS_OVERVIEW_MENU_KEY = "x:needs-overview";

/**
 * ADMIN_ITEMS 以外に、左のメニューに出る項目（権限を確かめてから出すもの）。key は振り分けの保存に使う目印。
 * 名前と行き先は AdminShell と同じ（変えない）。
 */
export const EXTRA_MENU_ITEMS: readonly { key: string; label: string; href: string }[] = [
  // 第106便: 知識・資料の14画面をアイコンの一覧で
  { key: "x:knowledge-hub", label: "📚 知識・資料（一覧）", href: "/admin/knowledge-hub" },
  // 第105便: だれに何を任せるかの入口（見る・任せる・外すをここ1つで）
  { key: "x:assignments", label: "🔑 任せること", href: "/admin/assignments" },
  { key: "x:member-notes", label: "📔 面談メモの設定（開ける人・取り込み）", href: "/member-notes" },
  { key: "x:doc-tasks", label: "📋 書類進捗ボード", href: "/doc-tasks" },
  { key: "x:doc-tasks-settings", label: "⚙️ 書類進捗ボードの設定", href: "/doc-tasks/settings" },
  { key: "x:staff-contacts", label: "📇 スタッフ連絡先", href: "/staff-contacts" },
  { key: "x:staff-contacts-settings", label: "⚙️ スタッフ連絡先の設定", href: "/staff-contacts/settings" },
  { key: "x:retro", label: "🧭 院長の振り返り記録", href: "/director-retrospective" },
  { key: "x:staff-growth", label: "📄 スタッフのポートフォリオ", href: "/staff-growth" },
  { key: "x:courses", label: "🗂 講座マスタ・AI下書き設定", href: "/staff-growth/courses" },
  // 院長・管理者と、人材育成研修の受講者に指定された人（判定は /api/admin/people-training/guide）
  { key: "x:needs-guide", label: "📘 欲求別成長支援ガイド", href: "/admin/people-training/guide" },
  // 276: 院長だけ（委任できない・ADMIN_ITEMS に入れない＝委任の一覧に出ない）。判定は /admin/needs-overview と /api/admin/needs-overview
  { key: NEEDS_OVERVIEW_MENU_KEY, label: "💗 欲求の一覧", href: "/admin/needs-overview" },
];

/** 276: 院長だけに出す左のメニュー（ほかの管理者・委任された幹部には、メニューにもサイドバー構成の画面にも出さない） */
export const DIRECTOR_ONLY_MENU_KEYS: readonly string[] = [NEEDS_OVERVIEW_MENU_KEY];

/**
 * 276: まだどのグループにも置かれていない項目を、はじめはこの項目のすぐ後ろに置く（院長がサイドバー構成で動かせる）。
 * 保存済みの振り分け（本番の院長の設定）に後から足した項目が「その他」に落ちないようにするため。
 */
export const DEFAULT_PLACE_AFTER: Readonly<Record<string, string>> = {
  // 第150便: 保存済みの並びでも「AIの管理」の後ろに 🔄 改善のPDCA
  pdca: "ai-hub",
  [NEEDS_OVERVIEW_MENU_KEY]: "x:staff-growth",
  // 第22便⑤: 「👁 スタッフ画面の公開（準備中）」はサイドバー構成のすぐ前後に
  publish: "nav",
  // 第36便: 管理画面のメニューの並びは、スタッフのメニューの並びの後ろに
  "admin-menu": "nav",
  // 第37便: 名簿は、タスクの設定の後ろに
  gifts: "task-categories",
  kyushin: "gifts",
  // 第105便: 保存済みの並びでも「みんなの担当・役割」の前後に出す
  "x:assignments": "delegation",
  "x:knowledge-hub": "knowledge-system",
};

export type AdminMenuGroup = { id: string; label: string; items: string[] };
export type AdminMenuConfig = { groups: AdminMenuGroup[]; updatedAt?: string };

/** はじめの振り分け（241 §1・グループの名前は仮。院長が画面で変えられる）
 *  第7便: 作業の種類ごとに並べ替え（よく使う「スタッフ」を上に。項目の中身・権限は不変） */
export const DEFAULT_ADMIN_MENU_GROUPS: readonly AdminMenuGroup[] = [
  // 第90便: 目的別の10のまとまり（スタッフの画面のカテゴリーと言葉をそろえる）。まだ作っていない機能は出さない
  { id: "g-staff", label: "👥 スタッフ管理", items: ["staff-members", "x:staff-contacts", "x:staff-contacts-settings", "staff-accounts", "profile-fields"] },
  { id: "g-roles", label: "🔑 担当・役割管理", items: ["x:assignments", "role-board", "delegation"] },
  {
    id: "g-growth",
    label: "🌱 人材育成",
    items: ["x:staff-growth", "one-on-one-slots", "presurvey-answers", "presurvey", "x:member-notes", NEEDS_OVERVIEW_MENU_KEY, "x:needs-guide", "people-training", "michishirube", "expert", "x:courses"],
  },
  { id: "g-work", label: "🗓 業務管理", items: ["task-categories", "operations", "x:doc-tasks", "x:doc-tasks-settings"] },
  { id: "g-publish", label: "📣 情報発信", items: ["portal", "notice-attendance", "air-news", "quote-of-day"] },
  {
    id: "g-knowledge",
    label: "📚 知識・資料管理",
    items: ["x:knowledge-hub", "knowledge-system", "ai-background", "knowledge", "diseases", "drugs", "quiz", "contraindications", "interactions", "pregnancy", "biologics", "medical-fees", "counseling", "cosmetic", "skincare"],
  },
  { id: "g-clinic", label: "🏥 経営・運営", items: ["gifts", "kyushin", "yakuwari", "teams", "locker", "priority-matrix", "x:retro"] },
  { id: "g-culture", label: "💐 組織文化", items: ["flowers", "quality-world"] },
  { id: "g-ai", label: "✨ AI・自動化", items: ["pdca", "ai-hub", "settings", "deep-research"] },
  { id: "g-settings", label: "⚙ システム設定", items: ["nav", "publish", "font-default", "admin-menu", "terminals", "delete-password", "test-seed", "changelog"] },
  { id: OTHER_GROUP_ID, label: OTHER_GROUP_LABEL, items: [] },
];

const GROUP_ID_RE = /^[a-z0-9-]{1,40}$/;
const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

/** 276: どこにも置かれていない項目を、DEFAULT_PLACE_AFTER の項目のすぐ後ろへ入れる（目印が無ければ何もしない） */
function placeByDefault(groups: { items: string[] }[], key: string): boolean {
  const anchor = DEFAULT_PLACE_AFTER[key];
  if (!anchor) return false;
  for (const g of groups) {
    const at = g.items.indexOf(anchor);
    if (at >= 0) {
      g.items.splice(at + 1, 0, key);
      return true;
    }
  }
  return false;
}

/** 保存値を整える（壊れていたら、はじめの振り分け）。「その他」は必ず1つあり、同じ項目は1か所にだけ入る */
export function normalizeAdminMenuConfig(raw: unknown): AdminMenuConfig {
  const src = raw && typeof raw === "object" ? (raw as Record<string, unknown>).groups : null;
  if (!Array.isArray(src) || src.length === 0) {
    return { groups: DEFAULT_ADMIN_MENU_GROUPS.map((g) => ({ ...g, items: [...g.items] })) };
  }
  const seenItems = new Set<string>();
  const seenIds = new Set<string>();
  const groups: AdminMenuGroup[] = [];
  for (const g of src) {
    if (!g || typeof g !== "object") continue;
    const o = g as Record<string, unknown>;
    const id = str(o.id, 40);
    if (!GROUP_ID_RE.test(id) || seenIds.has(id)) continue;
    seenIds.add(id);
    const items: string[] = [];
    for (const it of Array.isArray(o.items) ? o.items : []) {
      const k = str(it, 80);
      if (!k || k === TOP_MENU_KEY || k === SETUP_MENU_KEY || seenItems.has(k)) continue;
      seenItems.add(k);
      items.push(k);
    }
    const label = id === OTHER_GROUP_ID ? OTHER_GROUP_LABEL : str(o.label, 40) || "（名前なし）";
    groups.push({ id, label, items });
  }
  if (!groups.some((g) => g.id === OTHER_GROUP_ID)) groups.push({ id: OTHER_GROUP_ID, label: OTHER_GROUP_LABEL, items: [] });
  // 276: 後から足した項目は、保存済みの振り分けでも目印の後ろに置く
  for (const key of Object.keys(DEFAULT_PLACE_AFTER)) if (!seenItems.has(key)) placeByDefault(groups, key);
  return { groups };
}

export type MenuItemLike = { key: string; label: string; href: string };
export type ResolvedAdminMenu = {
  top: MenuItemLike | null;
  /** 第36便: ⚙ 設定のまとめ（見られる人だけ） */
  setup: MenuItemLike | null;
  groups: { id: string; label: string; items: MenuItemLike[] }[];
};

/**
 * 見られる項目（available・順不同）を、グループに並べる。
 *   ・どのグループにも入っていない項目は「その他」の末尾へ（今後増えた項目も消えない）
 *   ・中身が無いグループは出さない（委任された幹部に、開けない項目しか無いグループは出ない）
 */
export function resolveAdminMenu(cfg: AdminMenuConfig, available: readonly MenuItemLike[]): ResolvedAdminMenu {
  const byKey = new Map(available.map((i) => [i.key, i]));
  const top = byKey.get(TOP_MENU_KEY) ?? null;
  const setup = byKey.get(SETUP_MENU_KEY) ?? null;
  const placed = new Set<string>([TOP_MENU_KEY, SETUP_MENU_KEY]);
  const groups = cfg.groups.map((g) => {
    const items: MenuItemLike[] = [];
    for (const k of g.items) {
      const it = byKey.get(k);
      if (it && !placed.has(k)) {
        items.push(it);
        placed.add(k);
      }
    }
    return { id: g.id, label: g.label, items };
  });
  const other = groups.find((g) => g.id === OTHER_GROUP_ID);
  for (const it of available) {
    if (placed.has(it.key)) continue;
    if (other) other.items.push(it);
    placed.add(it.key);
  }
  return { top, setup, groups: groups.filter((g) => g.items.length > 0) };
}

/** その href を含むグループ（今のページのグループを開いておくため） */
export function groupOfHref(menu: ResolvedAdminMenu, href: string): string | null {
  for (const g of menu.groups) if (g.items.some((i) => i.href === href)) return g.id;
  return null;
}

// ─── 院長の操作（どれも新しい設定を返す・元は変えない） ───

const clone = (cfg: AdminMenuConfig): AdminMenuConfig => ({ groups: cfg.groups.map((g) => ({ ...g, items: [...g.items] })) });

export function newGroupId(now = Date.now(), rand = Math.random()): string {
  return `g-${now.toString(36)}${rand.toString(36).slice(2, 6)}`;
}

/** グループを作る（「その他」の手前に足す） */
export function addGroup(cfg: AdminMenuConfig, label: string, id = newGroupId()): AdminMenuConfig {
  const next = clone(cfg);
  const at = next.groups.findIndex((g) => g.id === OTHER_GROUP_ID);
  const g = { id, label: str(label, 40) || "（名前なし）", items: [] };
  if (at >= 0) next.groups.splice(at, 0, g);
  else next.groups.push(g);
  return next;
}

export function renameGroup(cfg: AdminMenuConfig, id: string, label: string): AdminMenuConfig {
  if (id === OTHER_GROUP_ID) return cfg;
  const next = clone(cfg);
  const g = next.groups.find((x) => x.id === id);
  if (g) g.label = str(label, 40) || g.label;
  return next;
}

/** グループを消す。中のメニューは「その他」へ移す（メニューは消えない）。「その他」は消せない */
export function deleteGroup(cfg: AdminMenuConfig, id: string): AdminMenuConfig {
  if (id === OTHER_GROUP_ID) return cfg;
  const next = clone(cfg);
  const g = next.groups.find((x) => x.id === id);
  if (!g) return cfg;
  next.groups = next.groups.filter((x) => x.id !== id);
  let other = next.groups.find((x) => x.id === OTHER_GROUP_ID);
  if (!other) {
    other = { id: OTHER_GROUP_ID, label: OTHER_GROUP_LABEL, items: [] };
    next.groups.push(other);
  }
  other.items.push(...g.items);
  return next;
}

/** グループの順番を変える（dir: -1=↑ / 1=↓） */
export function moveGroup(cfg: AdminMenuConfig, id: string, dir: -1 | 1): AdminMenuConfig {
  const next = clone(cfg);
  const i = next.groups.findIndex((g) => g.id === id);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= next.groups.length) return cfg;
  [next.groups[i], next.groups[j]] = [next.groups[j], next.groups[i]];
  return next;
}

/** メニューを別のグループへ移す（移した先の末尾へ） */
export function moveItemToGroup(cfg: AdminMenuConfig, key: string, toGroupId: string): AdminMenuConfig {
  const next = clone(cfg);
  const to = next.groups.find((g) => g.id === toGroupId);
  if (!to) return cfg;
  for (const g of next.groups) g.items = g.items.filter((k) => k !== key);
  to.items.push(key);
  return next;
}

/** グループの中でメニューの順番を変える（dir: -1=↑ / 1=↓） */
export function moveItemWithin(cfg: AdminMenuConfig, groupId: string, key: string, dir: -1 | 1): AdminMenuConfig {
  const next = clone(cfg);
  const g = next.groups.find((x) => x.id === groupId);
  if (!g) return cfg;
  const i = g.items.indexOf(key);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= g.items.length) return cfg;
  [g.items[i], g.items[j]] = [g.items[j], g.items[i]];
  return next;
}

/**
 * 院長の画面で扱う形：すべての項目（allItems）を、今の設定のグループに並べる（どこにも無い項目は「その他」）。
 * 院長には全部見えるので、空のグループも出す（左のメニューと違い、空でも編集できるように）。
 */
export function editableGroups(cfg: AdminMenuConfig, allItems: readonly MenuItemLike[]): AdminMenuConfig {
  const known = new Set(allItems.map((i) => i.key));
  const next = clone(cfg);
  const placed = new Set<string>();
  for (const g of next.groups) {
    g.items = g.items.filter((k) => known.has(k) && !placed.has(k) && k !== TOP_MENU_KEY);
    g.items.forEach((k) => placed.add(k));
  }
  const other = next.groups.find((g) => g.id === OTHER_GROUP_ID)!;
  for (const it of allItems) if (it.key !== TOP_MENU_KEY && !placed.has(it.key)) other.items.push(it.key);
  return next;
}
