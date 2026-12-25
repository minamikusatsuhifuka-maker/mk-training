// 第52便: 📇 関係先の名簿（スタッフの画面から開く入口）
// 見られるのは院長と「gifts」を任された人だけ。ほかの人には 404（あることも伏せる・第39便の決定のまま）
import { notFound } from "next/navigation";
import { getSessionUser } from "@/lib/staff-profiles-server";
import { canManageGifts } from "@/lib/gifts-server";
import { GiftsBoard } from "@/components/gifts/GiftsBoard";

export const dynamic = "force-dynamic";

export default async function GiftsPage() {
  const { user } = await getSessionUser();
  if (!user || !(await canManageGifts(user))) notFound();
  return (
    <div className="px-4 py-4">
      <GiftsBoard />
    </div>
  );
}
