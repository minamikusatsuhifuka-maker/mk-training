"use client";

// 第167便: 🎭 役割の画面で使う、読み込み・送信の共通部品
import type { YakuwariPlan } from "@/lib/yakuwari";

export type YPerson = { id: string; name: string; role: string; away: string };
export type YTodoItem = { kind: string; text: string; href: string };
export type YData = { plan: YakuwariPlan; roster: YPerson[]; me: string; canManage: boolean; todos: YTodoItem[] };

export async function yPost(body: Record<string, unknown>): Promise<{ ok: true; plan: YakuwariPlan; j: Record<string, unknown> } | { ok: false; error: string }> {
  const r = await fetch("/api/yakuwari", { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "same-origin", body: JSON.stringify(body) }).catch(() => null);
  const j = (await r?.json().catch(() => null)) as (Record<string, unknown> & { plan?: YakuwariPlan; error?: string }) | null;
  if (!r?.ok || !j) return { ok: false, error: j?.error ?? "保存できませんでした。通信を確かめて、もう一度押してください" };
  return { ok: true, plan: (j.plan as YakuwariPlan) ?? null, j };
}

export async function yLoad(): Promise<{ ok: true; d: YData } | { ok: false; hidden: boolean; error: string }> {
  const r = await fetch("/api/yakuwari", { cache: "no-store", credentials: "same-origin" }).catch(() => null);
  const j = (await r?.json().catch(() => null)) as (YData & { error?: string }) | null;
  if (j?.error === "Not Found") return { ok: false, hidden: true, error: "" };
  if (!r?.ok || !j?.plan) return { ok: false, hidden: false, error: j?.error ?? "読み込めませんでした" };
  return { ok: true, d: j };
}

export const nameOf = (roster: YPerson[], id: string) => (id.startsWith("n:") ? id.slice(2) : roster.find((p) => p.id === id)?.name ?? "（名簿にいない人）");
export const md = (d: string) => (d ? `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}` : "日付未定");
export const dt = (iso: string) => {
  if (!iso) return "";
  const d = new Date(new Date(iso).getTime() + 9 * 3600_000);
  return `${d.getUTCMonth() + 1}/${d.getUTCDate()} ${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")}`;
};
export const STAGE_STYLE: Record<string, string> = {
  draft: "bg-[#F1EEE8] text-[#5F6B64] border-[#DDD6CB]",
  scheduled: "bg-[#EAF2FB] text-[#2C5A85] border-[#C7DBF0]",
  open: "bg-[#FFF5DD] text-[#8A5A00] border-[#F2D58F]",
  closed: "bg-[#F3ECFA] text-[#5B3D85] border-[#DCCBF0]",
  fixed: "bg-[#E4ECE2] text-[#3F5442] border-[#C9D6C6]",
  done: "bg-[#F4F2EE] text-[#8A938D] border-[#E3DED6]",
  cancelled: "bg-[#FBECEC] text-[#A9443C] border-[#F0CACA]",
};
