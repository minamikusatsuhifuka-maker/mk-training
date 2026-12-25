// 第52便: 関係先の名簿を見られるか（院長＝管理者と「gifts」を任された人だけ・在籍中のアカウント）
import type { User } from "@supabase/supabase-js";
import { isAdminUser } from "@/lib/admin-role";
import { isActiveAccountId, loadDelegatedItems } from "@/lib/admin-delegation-server";

export async function canManageGifts(user: User): Promise<boolean> {
  if (!(await isActiveAccountId(user.id))) return false;
  if (isAdminUser(user)) return true;
  return (await loadDelegatedItems(user.id).catch(() => [] as string[])).includes("gifts");
}
