// 自分に委任された管理画面の項目（指示書183 B-3）— ログイン済みなら誰でも（**自分の情報だけ**を返す）
//   GET → { isAdmin, items: string[]（項目key）, karteAssignments: number }
// proxy.ts はこのパスだけ /api/admin の秘匿から外している（ADMIN_API_SELF_PATHS）。
// 他人の指名内容は返さない。指名の変更はできない（/api/admin/delegation・院長のみ）。

import { NextResponse } from "next/server";
import { requireLogin } from "@/lib/require-login";
import { isAdminUser } from "@/lib/admin-role";
import { isDirectorUser } from "@/lib/people-training-server";
import {
  isActiveAccountId,
  loadDelegatedItems,
  loadKarteAssignments,
} from "@/lib/admin-delegation-server";
import { ADMIN_ITEMS, findAdminItem } from "@/lib/admin-items";

export const runtime = "nodejs";

export async function GET() {
  const gate = await requireLogin();
  if (gate.response) return gate.response;
  const user = gate.user;
  if (isAdminUser(user)) {
    return NextResponse.json({
      isAdmin: true,
      // 第18便: 院長だけの項目を、管理画面の外枠（管理用ページを管理画面の枠で出すとき）でも出すため
      isDirector: isDirectorUser(user),
      items: ADMIN_ITEMS.map((i) => i.key),
      karteAssignments: 0,
    });
  }
  // 無効化されたアカウントには何も委任されていないことにする（即時反映）
  if (!(await isActiveAccountId(user.id))) {
    return NextResponse.json({ isAdmin: false, items: [], karteAssignments: 0 });
  }
  const [items, karte] = await Promise.all([
    loadDelegatedItems(user.id),
    loadKarteAssignments(user.id),
  ]);
  // 250: 管理画面の中に画面の無い項目（hidden・例「📊 ガントチャート」）だけを任された人には、管理画面の入口を出さない
  const inAdmin = items.filter((k) => !findAdminItem(k)?.hidden);
  return NextResponse.json({
    isAdmin: false,
    // 項目が1つでもあれば入口（ダッシュボード）も開ける
    items: inAdmin.length > 0 && !inAdmin.includes("dashboard") ? ["dashboard", ...inAdmin] : inAdmin,
    karteAssignments: karte.length,
  });
}
