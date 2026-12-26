// 第52便: 関係先の名簿を見られるか（院長＝管理者と「gifts」を任された人だけ・在籍中のアカウント）
import type { User } from "@supabase/supabase-js";
import { serverGetContentRow, serverPutContentRow } from "@/lib/content-store-server";
import { GIFT_BOOK_KEY, bookNeedsTidy, normalizeBook, type GiftBook } from "@/lib/gifts";
import { isAdminUser } from "@/lib/admin-role";
import { isActiveAccountId, loadDelegatedItems } from "@/lib/admin-delegation-server";

export async function canManageGifts(user: User): Promise<boolean> {
  if (!(await isActiveAccountId(user.id))) return false;
  if (isAdminUser(user)) return true;
  return (await loadDelegatedItems(user.id).catch(() => [] as string[])).includes("gifts");
}

/**
 * 第60便: 名簿を読む。前に入れた分の表記（全角/半角・スペース・ハイフン）がそろっていなければ、
 * そろえた形で自動で保存し直す（中身は変えない・updatedAt も変えないので、開いている画面の保存とぶつからない）
 */
export async function loadGiftBook(): Promise<GiftBook> {
  const row = await serverGetContentRow(GIFT_BOOK_KEY).catch(() => null);
  const book = normalizeBook(row?.data ?? null);
  if (row?.data && bookNeedsTidy(row.data, book)) {
    await serverPutContentRow(GIFT_BOOK_KEY, "admin", book, book.updatedBy || "表記の自動そろえ").catch(() => false);
  }
  return book;
}
