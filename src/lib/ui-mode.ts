"use client";

// 第22便: 表示のしかた（端末ごと）
//  - 見た目：simple（絵文字を減らしたすっきり表示・既定）／icons（今までどおり絵文字つき）
//  - 左メニューのタブ：fav（よく使う）／all（すべて）
// 画面のあちこちで同じ値を使うので、変えたら window のイベントで全部に知らせる。
import { useEffect, useState } from "react";

export type UiLook = "simple" | "icons";
export type NavTab = "fav" | "all";

const LOOK_KEY = "ui_look_v1";
const TAB_KEY = "nav_tab_v1";
const EVT = "mk-ui-mode";

function read<T extends string>(key: string, allowed: readonly T[], fallback: T): T {
  try {
    const v = localStorage.getItem(key);
    return (allowed as readonly string[]).includes(v ?? "") ? (v as T) : fallback;
  } catch {
    return fallback;
  }
}

function useStored<T extends string>(key: string, allowed: readonly T[], fallback: T) {
  const [value, setValue] = useState<T>(fallback);
  useEffect(() => {
    const sync = () => setValue(read(key, allowed, fallback));
    const t = setTimeout(sync, 0);
    window.addEventListener(EVT, sync);
    window.addEventListener("storage", sync);
    return () => {
      clearTimeout(t);
      window.removeEventListener(EVT, sync);
      window.removeEventListener("storage", sync);
    };
    // allowed は定数配列
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, fallback]);
  const set = (v: T) => {
    setValue(v);
    try {
      localStorage.setItem(key, v);
    } catch {
      /* ignore */
    }
    window.dispatchEvent(new Event(EVT));
  };
  return [value, set] as const;
}

const LOOKS = ["simple", "icons"] as const;
const TABS = ["fav", "all"] as const;

export function useUiLook() {
  return useStored<UiLook>(LOOK_KEY, LOOKS, "simple");
}

export function useNavTab() {
  return useStored<NavTab>(TAB_KEY, TABS, "fav");
}

const LEADING_EMOJI = /^(?:[\p{Extended_Pictographic}\p{Regional_Indicator}][️‍\p{Extended_Pictographic}]*\s*)+/u;

/** 先頭の絵文字を外した名前（「📋 みんなのタスク」→「みんなのタスク」）。外すと空になるときはそのまま */
export function plainLabel(label: string): string {
  const t = label.replace(LEADING_EMOJI, "").trim();
  return t || label;
}

/** 見た目の設定に合わせた名前 */
export function lookLabel(label: string, look: UiLook): string {
  return look === "simple" ? plainLabel(label) : label;
}

const STAFF_VIEW_KEY = "nav_staff_view_v1";
const ONOFF = ["on", "off"] as const;

/** 院長・検証用アカウント：「準備中」を隠して、スタッフと同じ見え方にする（端末ごと） */
export function useStaffView() {
  const [v, set] = useStored<"on" | "off">(STAFF_VIEW_KEY, ONOFF, "off");
  return [v === "on", (on: boolean) => set(on ? "on" : "off")] as const;
}

const ADMIN_LOOK_KEY = "ui_look_admin_v1";

/** 第33便①: 管理画面の見た目（スタッフ画面とは別に選べる・端末ごと） */
export function useAdminLook() {
  return useStored<UiLook>(ADMIN_LOOK_KEY, LOOKS, "simple");
}
