"use client";

// 第155便: 休診日の画面で使う、読み込み・送信の共通部品
import type { KyushinPlan, RosterPerson, Todo } from "@/lib/kyushin";

export type KyData = { plan: KyushinPlan; roster: RosterPerson[]; me: string; canManage: boolean; isCoordinator: boolean; isTanto?: boolean; todos: Todo[] };

export async function kyPost(body: Record<string, unknown>): Promise<{ ok: true; plan: KyushinPlan; todos: Todo[]; preview?: unknown } | { ok: false; error: string }> {
  const r = await fetch("/api/kyushin", { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "same-origin", body: JSON.stringify(body) }).catch(() => null);
  const j = (await r?.json().catch(() => null)) as { plan?: KyushinPlan; todos?: Todo[]; preview?: unknown; error?: string } | null;
  if (!r?.ok || !j?.plan) return { ok: false, error: j?.error ?? "保存できませんでした。通信を確かめて、もう一度押してください" };
  return { ok: true, plan: j.plan, todos: j.todos ?? [], preview: j.preview };
}

export const input = "min-h-[44px] w-full rounded-lg border border-[#DDD6CB] bg-white px-3 text-sm";
/** 横に並べる欄（幅は中身なり） */
export const inputInline = "min-h-[44px] rounded-lg border border-[#DDD6CB] bg-white px-3 text-sm";
export const btn = "min-h-[44px] rounded-lg border border-[#DDD6CB] bg-white px-3 text-sm text-[#38443E] hover:bg-[#F4F2EE] disabled:opacity-50";
export const btnMain = "min-h-[44px] rounded-lg bg-[#3F5442] px-4 text-sm font-semibold text-white hover:bg-[#34463A] disabled:opacity-50";
export const chip = (on: boolean) => `min-h-[44px] whitespace-nowrap rounded-lg border px-2 text-sm sm:px-3 ${on ? "border-[#3F5442] bg-[#EEF3EC] font-semibold text-[#2F3A34]" : "border-[#DDD6CB] bg-white text-[#38443E]"}`;
