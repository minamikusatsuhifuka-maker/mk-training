// 第27便: ポートフォリオの「着せかえ」（キャラクターと色）。本人だけの好み。
// 保存先: private_store（content_type "sheet_theme"・本人だけ）。端末にも写しを持ち、すぐ表示する。
import type React from "react";
import { useCallback, useEffect, useState } from "react";
import { CHARACTER_CHOICES } from "@/lib/character-order";
import type { CharacterSvgType } from "@/types/portal";
import { getRecord, upsertRecord } from "@/lib/private-store-client";

// 第28便: キャラクターは院内にもともといる24体（もちうさ・らっこん など）から選ぶ。
//   "" = 選んでいない → その月の当番キャラ（月替わりマスコット）が出る。
export type SheetCharacter = CharacterSvgType | "";
// 第32便: 色は、くすみ・ニュアンスカラーの6色（美容皮膚科らしい、清潔感・上品さ・温かみ）。
//   どの色も「背景の上の文字」「ボタンの上の白い文字」が読みやすさの基準（4.5:1）を満たすように選んだ。
//   画面では CSS 変数（--sheet-*）で使う（sheetColorStyle）。
export type SheetColor = "pinkbrown" | "mocha" | "greige" | "sage" | "smokyblue" | "lavender";

export type SheetPalette = {
  label: string;
  band: string; // 背景（淡い）
  border: string; // 枠線
  text: string; // 見出し・文字
  button: string; // ボタン（適度に濃い・白い文字）
  buttonHover: string;
  dot: string; // 色見本
};

export const SHEET_COLORS: Record<SheetColor, SheetPalette> = {
  pinkbrown: { label: "ピンクブラウン", band: "#F8F1EE", border: "#E6D3CC", text: "#6A4840", button: "#8E6257", buttonHover: "#7A5249", dot: "#B98E83" },
  mocha: { label: "モカブラウン", band: "#F5F0EB", border: "#DED1C5", text: "#5A4434", button: "#7F624E", buttonHover: "#6C5242", dot: "#A88C77" },
  greige: { label: "グレージュ", band: "#F4F2EE", border: "#DCD6CC", text: "#4C473F", button: "#726A5F", buttonHover: "#605950", dot: "#A69E92" },
  sage: { label: "セージグリーン", band: "#EFF3EE", border: "#CCD8CA", text: "#3C4F3D", button: "#5F735D", buttonHover: "#4F614D", dot: "#8FA38C" },
  smokyblue: { label: "スモーキーブルー", band: "#EEF2F5", border: "#CAD4DD", text: "#3A4C5B", button: "#5B6F80", buttonHover: "#4C5E6E", dot: "#8A9DAD" },
  lavender: { label: "ラベンダーグレー", band: "#F3F1F6", border: "#D6D0DF", text: "#4B445C", button: "#6E6580", buttonHover: "#5D556E", dot: "#A49BB3" },
};

/** 以前の色（第27便の6色）からの読み替え。保存済みの設定はそのまま使える */
const LEGACY_COLOR: Record<string, SheetColor> = {
  rose: "pinkbrown",
  amber: "mocha",
  lime: "greige",
  teal: "sage",
  sky: "smokyblue",
  violet: "lavender",
};

/** 選んだ色を CSS 変数にして、帯・枠・ボタン・見出しにまとめて効かせる */
export function sheetColorStyle(color: SheetColor): React.CSSProperties {
  const c = SHEET_COLORS[color];
  return {
    ["--sheet-band" as string]: c.band,
    ["--sheet-border" as string]: c.border,
    ["--sheet-text" as string]: c.text,
    ["--sheet-btn" as string]: c.button,
    ["--sheet-btn-hover" as string]: c.buttonHover,
  } as React.CSSProperties;
}

export type SheetTheme = { character: SheetCharacter; color: SheetColor };
export const DEFAULT_SHEET_THEME: SheetTheme = { character: "", color: "sage" };

const TYPE = "sheet_theme";
const LS = "mk-sheet-theme";

function normalize(v: unknown): SheetTheme {
  const o = v && typeof v === "object" ? (v as Record<string, unknown>) : {};
  const character = CHARACTER_CHOICES.some((c) => c.type === o.character) ? (o.character as SheetCharacter) : DEFAULT_SHEET_THEME.character;
  const raw = typeof o.color === "string" ? o.color : "";
  const color: SheetColor =
    raw in SHEET_COLORS ? (raw as SheetColor) : (LEGACY_COLOR[raw] ?? DEFAULT_SHEET_THEME.color);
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
