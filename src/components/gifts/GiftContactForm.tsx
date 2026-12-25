"use client";

// 第37便: ごあいさつ・贈り物名簿の1件を入れる・直す欄（院長と任された人だけが使う）
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { GIFT_CATEGORIES, GIFT_KINDS, HONORIFICS, type GiftContact } from "@/lib/gifts";

export function ContactForm({
  value,
  saving,
  onSave,
  onCancel,
  onDelete,
  title,
}: {
  value: GiftContact;
  saving: boolean;
  onSave: (c: GiftContact) => void;
  onCancel: () => void;
  /** 第43便: 名簿から消す（あるときだけボタンを出す） */
  onDelete?: () => void;
  title?: string;
}) {
  const [c, setC] = useState<GiftContact>(value);
  const set = (patch: Partial<GiftContact>) => setC((p) => ({ ...p, ...patch }));
  const field = (label: string, key: keyof GiftContact, placeholder = "") => (
    <label className="block text-xs text-slate-600">
      {label}
      <Input value={String(c[key] ?? "")} placeholder={placeholder} onChange={(e) => set({ [key]: e.target.value } as Partial<GiftContact>)} />
    </label>
  );
  return (
    <div className="space-y-3 rounded-xl border-2 border-[#5F735D] bg-white p-4 shadow-sm" data-gift-contact-form>
      {title && <p className="text-base font-bold text-gray-900">{title}</p>}
      <div className="grid gap-2 sm:grid-cols-3">
        <label className="block text-xs text-slate-600">
          区分
          <select value={c.category} onChange={(e) => set({ category: e.target.value })} className="mt-0.5 h-9 w-full rounded-md border border-slate-300 bg-white px-2 text-sm">
            {GIFT_CATEGORIES.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
        {field("会社・団体名", "org")}
        {field("部署・役職", "dept")}
        {field("お名前", "name")}
        {field("ふりがな", "kana")}
        <label className="block text-xs text-slate-600">
          敬称
          <select value={c.honorific} onChange={(e) => set({ honorific: e.target.value })} className="mt-0.5 h-9 w-full rounded-md border border-slate-300 bg-white px-2 text-sm">
            {HONORIFICS.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
        {field("郵便番号", "zip", "525-0000")}
        <div className="sm:col-span-2">{field("住所", "address")}</div>
        {field("電話", "tel")}
        {field("携帯", "mobile")}
        {field("メール", "email")}
        <label className="block text-xs text-slate-600">
          名刺をもらった日
          <Input type="date" value={c.cardDate} onChange={(e) => set({ cardDate: e.target.value })} />
        </label>
        <div className="sm:col-span-2">{field("メモ（出会ったきっかけ・確認ごと）", "memo")}</div>
      </div>
      <div className="flex flex-wrap gap-3 text-sm">
        <span className="text-xs text-slate-600">送る：</span>
        {GIFT_KINDS.map((k) => (
          <label key={k.id} className="inline-flex items-center gap-1">
            <input type="checkbox" className="h-4 w-4" checked={c.sends[k.id]} onChange={(e) => set({ sends: { ...c.sends, [k.id]: e.target.checked } })} />
            {k.label}
          </label>
        ))}
        <label className="inline-flex items-center gap-1 text-slate-500">
          <input type="checkbox" className="h-4 w-4" checked={c.archived} onChange={(e) => set({ archived: e.target.checked })} />
          今はおつきあいなし
        </label>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button className="min-h-[44px] px-6 active:scale-95 transition-transform" disabled={saving || (!c.org.trim() && !c.name.trim())} onClick={() => onSave(c)}>
          {saving ? "保存中…" : "保存する"}
        </Button>
        <Button variant="outline" className="min-h-[44px] active:scale-95 transition-transform" onClick={onCancel}>
          やめる
        </Button>
        {onDelete && (
          <button
            type="button"
            onClick={onDelete}
            className="ml-auto min-h-[44px] rounded-md px-3 text-sm text-rose-700 hover:bg-rose-50 active:scale-95 transition-transform"
          >
            名簿から消す
          </button>
        )}
      </div>
    </div>
  );
}
