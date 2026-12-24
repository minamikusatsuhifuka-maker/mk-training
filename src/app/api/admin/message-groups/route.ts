// 第40便: 📨 連絡のグループ（院長だけがつくる・直す）
//   GET → { groups }   PUT { groups: [{id, name, members}] }
import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { serverPutContentRow } from "@/lib/content-store-server";
import { loadGroups } from "@/lib/messages-server";
import { MESSAGE_GROUPS_KEY } from "@/lib/messages";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const NO_STORE = { "Cache-Control": "no-store" };

export async function GET() {
  const auth = await requireAdmin();
  if (auth.response) return auth.response;
  return NextResponse.json({ groups: await loadGroups() }, { headers: NO_STORE });
}

export async function PUT(req: Request) {
  const auth = await requireAdmin();
  if (auth.response) return auth.response;
  const body = (await req.json().catch(() => null)) as { groups?: unknown } | null;
  const groups = (Array.isArray(body?.groups) ? body!.groups : [])
    .map((g) => {
      const o = (g && typeof g === "object" ? g : {}) as Record<string, unknown>;
      const id = typeof o.id === "string" && /^[\w-]{1,40}$/.test(o.id) ? o.id : "";
      const name = typeof o.name === "string" ? o.name.trim().slice(0, 40) : "";
      const members = Array.isArray(o.members) ? Array.from(new Set(o.members.filter((x): x is string => typeof x === "string" && /^[0-9a-f-]{36}$/.test(x)))) : [];
      return { id, name, members };
    })
    .filter((g) => g.id && g.name)
    .slice(0, 50);
  const ok = await serverPutContentRow(MESSAGE_GROUPS_KEY, "admin", { groups }, auth.user.email || auth.user.id);
  if (!ok) return NextResponse.json({ error: "保存できませんでした" }, { status: 500, headers: NO_STORE });
  return NextResponse.json({ groups }, { headers: NO_STORE });
}
