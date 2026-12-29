// 第126便: メンバーの区分（院長・河村＝管理者だけ）
// GET: 拠点と区分の一覧 / PUT: 1人分を保存（key 指定）・拠点の追加 / DELETE: 間違いで足した「アカウントのない人」の行だけ消す
// アカウントのない人を足したときは、画面側で今までの名簿の追加（addStaffMemberCanonical）も行う（二重に入力しない）
import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { formatPersonName } from "@/lib/staff-sheet";
import { loadStaffRegistry, saveStaffRegistry } from "@/lib/staff-registry-server";
import { normalizeRegistry, type RegistryEntry } from "@/lib/staff-registry";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const g = await requireAdmin();
  if (g.response) return g.response;
  return NextResponse.json(await loadStaffRegistry(), { headers: { "Cache-Control": "no-store" } });
}

export async function PUT(req: Request) {
  const g = await requireAdmin();
  if (g.response) return g.response;
  const by = g.user.email || g.user.id;
  const body = (await req.json().catch(() => null)) as { entry?: unknown; site?: { name?: unknown } } | null;
  const reg = await loadStaffRegistry();
  if (body?.site) {
    const name = typeof body.site.name === "string" ? body.site.name.trim().slice(0, 40) : "";
    if (!name) return NextResponse.json({ error: "拠点の名前を入れてください" }, { status: 400 });
    if (reg.sites.some((s) => s.name === name)) return NextResponse.json({ error: "同じ名前の拠点があります" }, { status: 400 });
    reg.sites.push({ id: `site_${Date.now().toString(36)}`, name });
  }
  if (body?.entry) {
    const one = normalizeRegistry({ sites: reg.sites, items: [body.entry] }, formatPersonName).items[0] as RegistryEntry | undefined;
    if (!one) return NextResponse.json({ error: "名前と区分を確かめてください" }, { status: 400 });
    one.updatedAt = new Date().toISOString();
    const i = reg.items.findIndex((x) => x.key === one.key);
    if (i >= 0) reg.items[i] = one;
    else reg.items.push(one);
  }
  if (!(await saveStaffRegistry(reg, by))) return NextResponse.json({ error: "保存できませんでした" }, { status: 500 });
  return NextResponse.json(await loadStaffRegistry());
}

export async function DELETE(req: Request) {
  const g = await requireAdmin();
  if (g.response) return g.response;
  const key = new URL(req.url).searchParams.get("key") ?? "";
  if (!key.startsWith("n:")) return NextResponse.json({ error: "アカウントのある人は消せません（退職にしてください）" }, { status: 400 });
  const reg = await loadStaffRegistry();
  reg.items = reg.items.filter((x) => x.key !== key);
  if (!(await saveStaffRegistry(reg, g.user.email || g.user.id))) return NextResponse.json({ error: "消せませんでした" }, { status: 500 });
  return NextResponse.json(await loadStaffRegistry());
}
