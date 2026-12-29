"use client";

// キャラクター選択肢の表示順（指示書137）
// - ラベル定義をここに一元化（従来はホーム/管理に重複定義されていたものを集約）。
// - 表示順は content_store キー character_order（{ order: [...] }）に保存。
//   キー無し・取得失敗・不正時は既定順（オリジナル7体→既存17種）にフォールバック。
// - 並びは表示だけの設定。ID・保存値は不変＝既存投稿への影響ゼロ。
// - 「おまかせ」はこのリストに含めない（各フォームで常に先頭固定・並び替え対象外）。

import { loadPortalObject, savePortalObject } from "./portal-store";
import type { CharacterSvgType } from "@/types/portal";

export const CHARACTER_ORDER_KEY = "character_order";

export type CharacterChoice = { type: CharacterSvgType; label: string };

// 既定順: オリジナル7体 → 既存17種（指示書137）
// 第141便: 動物を先に・全身のキャラクター。ねこ・いぬは呼び名をそろえた。
//   マンチカン・ラグドール・アメショー・ロシアンブルー・はりねずみ・あざらんは選択肢から外す（選んでいる人はそのまま表示される）
export const CHARACTER_CHOICES: CharacterChoice[] = [
  { type: "chihuahua", label: "ブラックタンチワワ（当院のシンボル）" },
  { type: "chihuahuaCream", label: "いぬ（チワワ）" },
  { type: "golden", label: "いぬ（ゴールデン）" },
  { type: "shiba", label: "いぬ（しば）" },
  { type: "corgi", label: "いぬ（コーギー）" },
  { type: "dog", label: "いぬ" },
  { type: "scottish", label: "ねこ（白）" },
  { type: "scottishGray", label: "ねこ（グレー）" },
  { type: "cat", label: "ねこ（クリーム）" },
  { type: "scottishBrown", label: "ねこ（茶）" },
  { type: "blackCat", label: "くろねこ" },
  { type: "rabbit", label: "うさぎ" },
  { type: "panda", label: "ぱんだ" },
  { type: "kogumaro", label: "こぐまろ" },
  { type: "bird", label: "とり" },
  { type: "penguin", label: "ぺんぎん" },
  { type: "dolphin", label: "イルカ" },
  { type: "kawauso", label: "カワウソ" },
  { type: "sheep", label: "ひつじ" },
  { type: "poodle", label: "プードル" },
  { type: "rakkon", label: "ラッコ" },
  { type: "piyomaru", label: "ぴよまる" },
  { type: "mochi", label: "もちうさ" },
  { type: "happa", label: "はっぱまる" },
  { type: "kumopi", label: "くもぴ" },
  { type: "sakura", label: "さくら" },
  { type: "sprout", label: "ふたば" },
  { type: "star", label: "ほし" },
  { type: "moon", label: "つき" },
  { type: "rainbow", label: "にじ" },
  { type: "note", label: "おんぷ" },
  { type: "clover", label: "クローバー" },
  { type: "butterfly", label: "ちょうちょ" },
];

/** 第142便: マイポートフォリオ（自分のキャラ）で選べるもの。説明は付けず短い呼び名だけ。
 *  ほかを選んでいる人は、そのまま表示される（ここから外れても設定は消さない） */
export const PORTFOLIO_CHOICES: CharacterChoice[] = [
  // 第147便: いぬ → ねこ → ほかの動物 の順にまとめる（ちわわは先頭に固定で別に出す）
  { type: "dog", label: "コーギー" },
  { type: "poodle", label: "プードル" },
  { type: "cat", label: "スコティッシュ\nフォールド・クリーム" },
  { type: "scottishGray", label: "スコティッシュ\nフォールド・グレー" },
  { type: "blackCat", label: "くろねこ" },
  { type: "panda", label: "ぱんだ" },
  { type: "kogumaro", label: "くま" },
  { type: "sheep", label: "ひつじ" },
  { type: "bird", label: "とり" },
  { type: "penguin", label: "ぺんぎん" },
  { type: "kawauso", label: "かわうそ" },
];

/** 第141便: 選択肢から外したキャラクターの呼び名（選んでいる人・過去のお知らせの表示用） */
export const RETIRED_CHARACTER_LABELS: Partial<Record<CharacterSvgType, string>> = {
  munchkin: "マンチカン",
  ragdoll: "ラグドール",
  americanShorthair: "アメリカンショートヘア",
  russianBlue: "ロシアンブルー",
  hedgehog: "はりねずみ",
  azaran: "あざらん",
};

// 保存された並び（unknown）を choices に適用。未知IDは無視・欠落IDは既定順で末尾に補完
export function applyCharacterOrder(saved: unknown): CharacterChoice[] {
  const raw = (saved as { order?: unknown } | null)?.order;
  if (!Array.isArray(raw)) return CHARACTER_CHOICES;
  const byType = new Map(CHARACTER_CHOICES.map((c) => [c.type, c]));
  const out: CharacterChoice[] = [];
  for (const t of raw) {
    if (typeof t !== "string") continue;
    const c = byType.get(t as CharacterSvgType);
    if (c && !out.includes(c)) out.push(c);
  }
  for (const c of CHARACTER_CHOICES) {
    if (!out.includes(c)) out.push(c); // 新キャラ追加時も自動で末尾に現れる
  }
  return out;
}

export async function loadCharacterOrderedChoices(): Promise<CharacterChoice[]> {
  try {
    const saved = await loadPortalObject<unknown>(CHARACTER_ORDER_KEY, null);
    return applyCharacterOrder(saved);
  } catch {
    return CHARACTER_CHOICES;
  }
}

export async function saveCharacterOrder(
  order: CharacterSvgType[]
): Promise<boolean> {
  return savePortalObject(CHARACTER_ORDER_KEY, {
    order,
    updatedAt: new Date().toISOString(),
  });
}
