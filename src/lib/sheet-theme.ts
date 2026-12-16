// 第27便: 個人シートの「着せかえ」（キャラクターと色）。本人だけの好み。
// 保存先: private_store（content_type "sheet_theme"・本人だけ）。端末にも写しを持ち、すぐ表示する。
// キャラクターは当院オリジナルの簡単な絵（既存のキャラクターは使わない）。
import { useCallback, useEffect, useState } from "react";
import { getRecord, upsertRecord } from "@/lib/private-store-client";

export type SheetCharacter = "me" | "neko" | "usagi" | "kotori" | "kuma" | "hoshi";
export type SheetColor = "teal" | "sky" | "rose" | "amber" | "violet" | "lime";

export const SHEET_CHARACTERS: { id: SheetCharacter; name: string }[] = [
  { id: "me", name: "めばえ" },
  { id: "neko", name: "ねこ" },
  { id: "usagi", name: "うさぎ" },
  { id: "kotori", name: "ことり" },
  { id: "kuma", name: "くま" },
  { id: "hoshi", name: "ほし" },
];

/** Tailwind が拾えるよう、クラス名は文字列のまま並べる */
export const SHEET_COLORS: Record<
  SheetColor,
  { label: string; band: string; border: string; text: string; button: string; ink: string; soft: string; dot: string }
> = {
  teal: { label: "みどり", band: "bg-teal-50", border: "border-teal-200", text: "text-teal-900", button: "bg-teal-600 hover:bg-teal-700", ink: "#0d9488", soft: "#ccfbf1", dot: "bg-teal-500" },
  sky: { label: "そら", band: "bg-sky-50", border: "border-sky-200", text: "text-sky-900", button: "bg-sky-600 hover:bg-sky-700", ink: "#0284c7", soft: "#e0f2fe", dot: "bg-sky-500" },
  rose: { label: "さくら", band: "bg-rose-50", border: "border-rose-200", text: "text-rose-900", button: "bg-rose-600 hover:bg-rose-700", ink: "#e11d48", soft: "#ffe4e6", dot: "bg-rose-500" },
  amber: { label: "ひだまり", band: "bg-amber-50", border: "border-amber-200", text: "text-amber-900", button: "bg-amber-600 hover:bg-amber-700", ink: "#d97706", soft: "#fef3c7", dot: "bg-amber-500" },
  violet: { label: "すみれ", band: "bg-violet-50", border: "border-violet-200", text: "text-violet-900", button: "bg-violet-600 hover:bg-violet-700", ink: "#7c3aed", soft: "#ede9fe", dot: "bg-violet-500" },
  lime: { label: "わかば", band: "bg-lime-50", border: "border-lime-200", text: "text-lime-900", button: "bg-lime-700 hover:bg-lime-800", ink: "#65a30d", soft: "#ecfccb", dot: "bg-lime-500" },
};

export type SheetTheme = { character: SheetCharacter; color: SheetColor };
export const DEFAULT_SHEET_THEME: SheetTheme = { character: "me", color: "teal" };

const TYPE = "sheet_theme";
const LS = "mk-sheet-theme";

function normalize(v: unknown): SheetTheme {
  const o = v && typeof v === "object" ? (v as Record<string, unknown>) : {};
  const character = SHEET_CHARACTERS.some((c) => c.id === o.character) ? (o.character as SheetCharacter) : DEFAULT_SHEET_THEME.character;
  const color = typeof o.color === "string" && o.color in SHEET_COLORS ? (o.color as SheetColor) : DEFAULT_SHEET_THEME.color;
  return { character, color };
}

export function useSheetTheme() {
  const [theme, setTheme] = useState<SheetTheme>(DEFAULT_SHEET_THEME);
  useEffect(() => {
    let alive = true;
    try {
      const local = localStorage.getItem(LS);
      if (local) {
        const t = normalize(JSON.parse(local));
        void Promise.resolve().then(() => alive && setTheme(t));
      }
    } catch {
      /* ignore */
    }
    getRecord<SheetTheme>(TYPE, "me")
      .then((rec) => {
        if (!alive || !rec?.data) return;
        const t = normalize(rec.data);
        setTheme(t);
        try {
          localStorage.setItem(LS, JSON.stringify(t));
        } catch {
          /* ignore */
        }
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);
  const save = useCallback(async (t: SheetTheme) => {
    setTheme(t);
    try {
      localStorage.setItem(LS, JSON.stringify(t));
    } catch {
      /* ignore */
    }
    await upsertRecord(TYPE, "me", { ...t, updatedAt: new Date().toISOString() }).catch(() => {});
  }, []);
  return [theme, save] as const;
}
