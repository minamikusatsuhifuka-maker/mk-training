// 第83便: 私の担当・役割 › ひとつの担当の画面（通常の画面の中で開く）
// サーバー側で「この人に任されているか」を確かめ、任されていなければ 404（あることも伏せる）。
// 中で呼ぶ API も、今までどおり /api/admin/* の委任の判定を通る（画面を通常側に置いても権限は同じ）。
import Link from "next/link";
import { notFound } from "next/navigation";
import { getSessionUser } from "@/lib/staff-profiles-server";
import { isAdminUser } from "@/lib/admin-role";
import { isActiveAccountId, loadDelegatedItems } from "@/lib/admin-delegation-server";
import { ADMIN_ITEMS, PEOPLE_TRAINING_ITEM_KEY } from "@/lib/admin-items";
import { RolePage } from "@/components/my-roles/RolePage";

export const dynamic = "force-dynamic";

export default async function MyRolePage({ params }: { params: Promise<{ key: string[] }> }) {
  const { key } = await params;
  const path = key.join("/");
  const itemKey = key[0];
  const { user } = await getSessionUser();
  if (!user) notFound();
  // 人材育成研修は、委任のほかに「受講者に指定された人」も使う（判定は研修のAPI側）
  const trainingPath = itemKey === "people-training" || itemKey === PEOPLE_TRAINING_ITEM_KEY;
  if (!isAdminUser(user) && !trainingPath) {
    if (!(await isActiveAccountId(user.id))) notFound();
    const items = await loadDelegatedItems(user.id);
    if (!items.includes(itemKey)) notFound();
  }
  const label = ADMIN_ITEMS.find((i) => i.key === itemKey || i.href === `/admin/${path}`)?.label ?? "担当の画面";
  return (
    <div>
      <nav className="flex items-center gap-1.5 border-b border-[#E3DED6] bg-white/80 px-4 py-2 text-sm" aria-label="現在の場所">
        <Link href="/my-roles" className="rounded-md px-2 py-1 text-[#38443E] hover:bg-[#F3F1EC]">
          ← 私の担当・役割
        </Link>
        <span className="text-[#9AA39D]">/</span>
        <span className="font-semibold text-[#2F3A34]">{label}</span>
      </nav>
      <RolePage path={path} />
    </div>
  );
}
