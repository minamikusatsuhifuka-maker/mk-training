// 第127便: 外部のサポートメンバーのアカウント（院長・河村＝管理者だけ）
// - 招待：アカウントを「外部メンバー」の印（app_metadata.role = "external"）つきで作り、パスワードを決めるメールを送る
//   印は作るときに同時に付く（スタッフとして一瞬でも入れる時間を作らない）。印はサーバーからしか書けない
// - 止める／戻す：ログインできなくする（データは消さない）。プロジェクトから外すのは各プロジェクトの参加者で
// - スタッフのアカウントを外部にしたり、外部を管理者にする操作は置かない
import { NextResponse, type NextRequest } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { createSupabaseAdminClient } from "@/lib/supabase-admin";
import { formatPersonName } from "@/lib/staff-sheet";
import { isExternalUser } from "@/lib/partner-role";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const NO_STORE = { "Cache-Control": "no-store" };

function siteOrigin(req: NextRequest): string {
  const proto = req.headers.get("x-forwarded-proto") ?? "https";
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host") ?? "";
  return host ? `${proto}://${host}` : req.nextUrl.origin;
}

async function listPartners() {
  const admin = createSupabaseAdminClient();
  const { data, error } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
  if (error) throw new Error(error.message);
  const now = Date.now();
  return data.users.filter(isExternalUser).map((u) => {
    const meta = (u.user_metadata ?? {}) as Record<string, unknown>;
    const until = (u as { banned_until?: string | null }).banned_until;
    return {
      userId: u.id,
      email: u.email ?? "",
      name: formatPersonName(typeof meta.display_name === "string" ? meta.display_name : ""),
      org: typeof meta.org === "string" ? meta.org : "",
      disabled: !!until && new Date(until).getTime() > now,
      signedIn: !!u.last_sign_in_at,
    };
  });
}

export async function GET() {
  const g = await requireAdmin();
  if (g.response) return g.response;
  try {
    return NextResponse.json({ partners: await listPartners() }, { headers: NO_STORE });
  } catch {
    return NextResponse.json({ error: "読み込めませんでした" }, { status: 500, headers: NO_STORE });
  }
}

export async function POST(req: NextRequest) {
  const g = await requireAdmin();
  if (g.response) return g.response;
  const body = (await req.json().catch(() => null)) as { action?: string; email?: string; name?: string; org?: string; userId?: string } | null;
  const admin = createSupabaseAdminClient();
  try {
    if (body?.action === "invite") {
      const email = (body.email ?? "").trim().toLowerCase();
      const name = formatPersonName((body.name ?? "").slice(0, 60));
      const org = (body.org ?? "").trim().slice(0, 60);
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !name) return NextResponse.json({ error: "メールアドレスと名前を入れてください" }, { status: 400 });
      const { data: list } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
      if (list?.users.some((u) => (u.email ?? "").toLowerCase() === email)) return NextResponse.json({ error: "このメールアドレスはすでに使われています（スタッフのアドレスは外部メンバーにできません）" }, { status: 400 });
      const { error } = await admin.auth.admin.createUser({
        email,
        email_confirm: true,
        app_metadata: { role: "external" },
        user_metadata: { display_name: name, org },
      });
      if (error) throw new Error(error.message);
      const { error: mailErr } = await admin.auth.resetPasswordForEmail(email, { redirectTo: `${siteOrigin(req)}/reset-password` });
      if (mailErr) return NextResponse.json({ ok: true, warning: "アカウントは作りましたが、メールを送れませんでした。少し待って「メールを送り直す」を押してください" });
      return NextResponse.json({ ok: true });
    }
    const target = (await listPartners()).find((p) => p.userId === body?.userId);
    if (!target) return NextResponse.json({ error: "外部メンバーが見つかりません" }, { status: 404 });
    if (body?.action === "disable" || body?.action === "enable") {
      const { error } = await admin.auth.admin.updateUserById(target.userId, { ban_duration: body.action === "disable" ? "876000h" : "none" });
      if (error) throw new Error(error.message);
      return NextResponse.json({ ok: true });
    }
    if (body?.action === "resend") {
      const { error } = await admin.auth.resetPasswordForEmail(target.email, { redirectTo: `${siteOrigin(req)}/reset-password` });
      if (error) throw new Error(error.message);
      return NextResponse.json({ ok: true });
    }
    if (body?.action === "update") {
      const name = formatPersonName((body.name ?? "").slice(0, 60)) || target.name;
      const org = (body.org ?? "").trim().slice(0, 60);
      const { error } = await admin.auth.admin.updateUserById(target.userId, { user_metadata: { display_name: name, org } });
      if (error) throw new Error(error.message);
      return NextResponse.json({ ok: true });
    }
    return NextResponse.json({ error: "操作が分かりません" }, { status: 400 });
  } catch {
    return NextResponse.json({ error: "できませんでした。時間をおいてもう一度お試しください" }, { status: 500 });
  }
}
