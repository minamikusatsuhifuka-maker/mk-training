"use client";

// 第161便: いまお休み中の人（産休・育休・休職・退職）をブラウザ側で使う（当番の順番・タスクの担当の候補・集計）
import { normalizePersonName } from "./staff-sheet";

export type AwaySet = { ids: Set<string>; names: Set<string> };
export const EMPTY_AWAY: AwaySet = { ids: new Set(), names: new Set() };

export async function loadAway(): Promise<AwaySet> {
  try {
    const r = await fetch("/api/away", { cache: "no-store", credentials: "same-origin" });
    if (!r.ok) return EMPTY_AWAY;
    const j = (await r.json()) as { ids?: string[]; names?: string[] };
    return { ids: new Set(j.ids ?? []), names: new Set((j.names ?? []).map((n) => normalizePersonName(n))) };
  } catch {
    return EMPTY_AWAY;
  }
}

export const isAwayName = (a: AwaySet, name: string) => a.names.has(normalizePersonName(name));
export const isAwayMember = (a: AwaySet, m: { staffId?: string; userId?: string; name: string }) => a.ids.has(m.staffId || m.userId || "") || isAwayName(a, m.name);
/** 担当が全員お休み中のタスク（集計・期限切れの知らせから外す。一覧には残す） */
export const allAssigneesAway = (a: AwaySet, names: string[]) => names.length > 0 && names.every((n) => isAwayName(a, n));
