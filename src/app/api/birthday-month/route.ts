// 第90便: 今月お誕生日のスタッフ（チワワの部屋の花束・当日のお祝いのひとこと）。ログイン必須
// 第142便: 名前は出さない（「大切な仲間」）。誕生日を入れている全員が対象（本人への聞き取りは不要）。人数と今日かどうかだけ返す
import { NextResponse } from "next/server";
import { requireLogin } from "@/lib/require-login";
import { serverGetContentRow, serverGetContentRowsByPrefix } from "@/lib/content-store-server";
import { FLOWER_SETTINGS_KEY, normalizeFlowerSettings, type BirthdayView } from "@/lib/flowers";
import type { StaffProfile } from "@/lib/staff-profiles";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const g = await requireLogin();
  if (g.response) return g.response;
  const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Tokyo" });
  const mm = today.slice(5, 7);
  const md = today.slice(5);
  const settings = normalizeFlowerSettings((await serverGetContentRow(FLOWER_SETTINGS_KEY).catch(() => null))?.data);
  const rows = await serverGetContentRowsByPrefix("staff_profile:").catch(() => []);
  const people = rows
    .map((r) => r.data as StaffProfile | null)
    .filter((p): p is StaffProfile => !!p && typeof p.birthday === "string" && p.birthday.slice(0, 2) === mm);
  const view: BirthdayView = {
    month: Number(mm),
    bouquet: settings.birthdayBouquet && people.length > 0,
    count: people.length,
    names: [],
    todayNames: [],
    todayCount: settings.birthdayBouquet ? people.filter((p) => p.birthday === md).length : 0,
    message: settings.message,
  };
  return NextResponse.json(view, { headers: { "Cache-Control": "no-store" } });
}
