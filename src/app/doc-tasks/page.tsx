// 書類進捗ボード（指示書154 / 154-2）
//
// /admin 配下に置かない理由は149と同じ: admin/layout.tsx が管理者のみで弾くため、
// 指名アカウント（医療クラーク等の非管理者）を含められなくなる。独自ゲートの独立ルートにする。
//
// 非許可・未ログインには notFound()（Next の標準404）。カルテ番号を扱うため、
// 機能の存在自体を伏せる（403だと「そういうページがある」と分かってしまう）。

import { isPreparing } from "@/lib/preparing";
import { notFound } from "next/navigation";
import { authorizeDocTasks } from "@/lib/doc-tasks-server";
import { DocTasksBoard } from "@/components/DocTasksBoard";

// セッション依存のため常に動的レンダリング
export const dynamic = "force-dynamic";

export default async function DocTasksPage() {
  const auth = await authorizeDocTasks();
  if (!auth.ok) notFound();

  // 第107便: 準備中（院長・河村さんの判断）。データは残したまま、画面は閉じる
  if (isPreparing("/doc-tasks")) {
    return (
      <div className="mx-auto max-w-xl p-6">
        <div className="rounded-2xl border border-[#E3DED6] bg-white p-5 text-center">
          <p className="text-3xl" aria-hidden>🌱</p>
          <h1 className="mt-2 text-lg font-bold text-[#2F3A34]">書類進捗ボードは準備中です</h1>
          <p className="mt-1 text-sm text-[#5F6B64]">使い方を整えてから再開します。これまでの記録はそのまま残っています。</p>
        </div>
      </div>
    );
  }
  return <DocTasksBoard isAdmin={auth.isAdmin} />;
}
