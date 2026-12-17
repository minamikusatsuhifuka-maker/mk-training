"use client";

// 第36便: 🗂 管理画面のメニューの並び（院長のみ）— もとは「サイドバー構成」の下にあった欄（指示書241）を独立させた
import { AdminMenuGroupsEditor } from "@/components/admin/AdminMenuGroupsEditor";

export default function AdminMenuPage() {
  return (
    <div className="max-w-3xl mx-auto space-y-4">
      <div>
        <h1 className="text-xl font-bold text-slate-800">🗂 管理画面のメニューの並び</h1>
        <p className="mt-1 text-sm text-slate-600">
          <b>管理画面</b>（院長と任された人が使う、この画面）の左のメニューのグループと並びを決めます。スタッフ画面のメニューは変わりません。
        </p>
      </div>
      <AdminMenuGroupsEditor />
    </div>
  );
}
