// 第34便: 入職時の記録（履歴書・職務経歴書・資格証・スカウター）を、面談に生かすために見る — 読むだけ
//
//   GET ?user=<userId> → { profile, scouter, docs }
//
// 見られる人（2026-12-17 院長の決定）：院長、または そのスタッフの担当の幹部（可能性ノートで指名された人）。
// 本人・ほかのスタッフ・未ログインは 404（あることも伏せる）。
// 登録・AI整理・削除は今までどおり院長だけ（/api/admin/hiring/*）。ここは読むだけ。
// 返すもの：
//   ・経歴と入職時の想い（184で取り出さない項目は保存時に落としてある）
//   ・スカウターは「強み・関わり方のヒント・確かめたい問い」（188で院長が確認した文章）だけ。得点の表は返さない
//   ・原本は 履歴書・職務経歴書・資格証・適性検査・面接の記録（面接は院長と幹部で対応し所感も共有しているため・2026-12-17 院長の決定）。
//     「その他」は返さない。10分の署名URL
// 幹部が開いたときは、だれのものを開いたかを採用資料の操作ログに残す（中身は残さない）。

import { NextResponse } from "next/server";
import { requireLogin } from "@/lib/require-login";
import { isAdminUser } from "@/lib/admin-role";
import { isActiveAccountId, loadKarteAssignments } from "@/lib/admin-delegation-server";
import { createSupabaseAdminClient } from "@/lib/supabase-admin";
import {
  HiringTableMissingError,
  fetchHiringDocs,
  fetchHiringProfile,
  recordHiringLog,
  signHiringDocs,
} from "@/lib/hiring-docs-server";
import { fetchScouterResults } from "@/lib/scouter-server";
import { hiringDocKindLabel } from "@/lib/hiring-docs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };
const hidden = () => NextResponse.json({ error: "Not Found" }, { status: 404, headers: NO_STORE });
const SHOWN_KINDS = new Set(["resume", "career", "license", "aptitude", "interview"]);

export async function GET(req: Request) {
  const gate = await requireLogin();
  if (gate.response) return gate.response;
  const user = gate.user;
  const staff = new URL(req.url).searchParams.get("user") ?? "";
  if (!staff || staff === user.id) return hidden();

  const isAdmin = isAdminUser(user);
  if (!isAdmin) {
    const assigned = await loadKarteAssignments(user.id).catch(() => [] as string[]);
    if (!assigned.includes(staff)) return hidden();
  }
  if (!(await isActiveAccountId(user.id))) return hidden();

  let admin: ReturnType<typeof createSupabaseAdminClient>;
  try {
    admin = createSupabaseAdminClient();
  } catch {
    return hidden();
  }

  try {
    const [profile, { docs }, { results }] = await Promise.all([
      fetchHiringProfile(admin, staff),
      fetchHiringDocs(admin, staff),
      fetchScouterResults(admin, staff),
    ]);
    const shown = docs.filter((d) => SHOWN_KINDS.has(d.kind));
    const signed = await signHiringDocs(admin, shown);
    if (!isAdmin) {
      await recordHiringLog(admin, {
        by: user.email || user.id,
        action: "入職時の記録を閲覧（担当の管理者）",
        target: staff,
        changes: [],
      });
    }
    return NextResponse.json(
      {
        profile: {
          education: profile.education,
          career: profile.career,
          licenses: profile.licenses,
          motivation: profile.motivation,
          selfPr: profile.selfPr,
        },
        scouter: results
          .filter((r) => r.points)
          .map((r) => ({
            testDate: r.testDate,
            testName: r.testName,
            strengths: r.points!.strengths.map((p) => p.text),
            hints: r.points!.hints.map((p) => p.text),
            questions: r.points!.questions.map((p) => p.text),
          })),
        docs: signed.docs.map((d) => ({
          id: d.id,
          kind: hiringDocKindLabel(d.kind),
          docDate: d.docDate,
          fileName: d.fileName,
          url: d.signedUrl ?? "",
        })),
      },
      { headers: NO_STORE }
    );
  } catch (e) {
    if (e instanceof HiringTableMissingError) return NextResponse.json({ profile: null, scouter: [], docs: [] }, { headers: NO_STORE });
    return NextResponse.json({ error: "読み込めませんでした" }, { status: 500, headers: NO_STORE });
  }
}
