"use client";

// 第103便: 保存・キャンセル・削除の並びを全画面でそろえる共通の部品。
// 並び：左に「削除」（あるときだけ・赤い文字）→ 真ん中にお知らせ → 右に「キャンセル」「保存」（保存がいちばん右・緑）。
// 高さはどれも44px（タッチしやすく）。sticky を付けると画面の下に固定（長い入力欄のとき）。
import type React from "react";

export function FormActions({
  onSave,
  onCancel,
  onDelete,
  saving = false,
  disabled = false,
  saveLabel = "保存",
  message,
  sticky = false,
}: {
  onSave: () => void;
  onCancel?: () => void;
  onDelete?: () => void;
  saving?: boolean;
  disabled?: boolean;
  saveLabel?: string;
  message?: React.ReactNode;
  sticky?: boolean;
}) {
  return (
    <div
      className={`flex flex-wrap items-center gap-2 ${sticky ? "sticky bottom-0 z-10 -mx-1 border-t border-[#E3DED6] bg-[#FAF8F4]/95 px-1 py-3" : "pt-2"}`}
      data-form-actions
    >
      {onDelete && (
        <button type="button" onClick={onDelete} className="min-h-[44px] rounded-lg px-3 text-sm text-[#A9443C] hover:bg-[#FBEDEC]">
          削除
        </button>
      )}
      <div className="min-w-0 flex-1 text-sm text-[#4F5A54]" aria-live="polite">
        {message}
      </div>
      {onCancel && (
        <button type="button" onClick={onCancel} className="min-h-[44px] rounded-lg border border-[#DDD6CB] bg-white px-4 text-sm text-[#38443E] hover:bg-[#F4F2EE]">
          キャンセル
        </button>
      )}
      <button
        type="button"
        onClick={onSave}
        disabled={saving || disabled}
        className="min-h-[44px] rounded-lg bg-[#3F5442] px-5 text-sm font-semibold text-white hover:bg-[#34463A] disabled:opacity-50"
      >
        {saving ? "保存中…" : saveLabel}
      </button>
    </div>
  );
}

/** 追加ボタン（一覧の上・右に置く） */
export function AddButton({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} className="inline-flex min-h-[44px] items-center gap-1 rounded-lg bg-[#3F5442] px-4 text-sm font-semibold text-white hover:bg-[#34463A]">
      ＋ {children}
    </button>
  );
}
