// 第126便: メンバーの区分の読み書き（サーバー専用）
import { serverGetContentRow, serverPutContentRow } from "@/lib/content-store-server";
import { formatPersonName } from "@/lib/staff-sheet";
import { STAFF_REGISTRY_KEY, normalizeRegistry, type StaffRegistry } from "@/lib/staff-registry";

export async function loadStaffRegistry(): Promise<StaffRegistry> {
  const row = await serverGetContentRow(STAFF_REGISTRY_KEY).catch(() => null);
  return normalizeRegistry(row?.data, formatPersonName);
}

export async function saveStaffRegistry(reg: StaffRegistry, by: string): Promise<boolean> {
  const clean = normalizeRegistry(reg, formatPersonName);
  return serverPutContentRow(STAFF_REGISTRY_KEY, "admin", { ...clean, updatedAt: new Date().toISOString(), updatedBy: by }, by);
}
