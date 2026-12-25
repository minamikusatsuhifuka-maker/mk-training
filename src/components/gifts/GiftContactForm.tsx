"use client";

// 第37便: ごあいさつ・贈り物名簿の1件を入れる・直す欄（院長と任された人だけが使う）
import { useRef, useState } from "react";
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
  // 第44便: 名簿の写真の読み取り・郵便番号から住所
  const [scan, setScan] = useState<"idle" | "busy" | "done" | "error">("idle");
  const [scanMsg, setScanMsg] = useState("");
  const [zipMsg, setZipMsg] = useState("");
  const lastAutoAddress = useRef("");
  const fileRef = useRef<HTMLInputElement>(null);

  /** 郵便番号（7けた）から住所を入れる。住所が空か、前に自動で入れたままのときだけ書きかえる */
  const lookupZip = async (zip: string, current: string) => {
    const code = zip.replace(/[^\d]/g, "");
    if (code.length !== 7) return;
    setZipMsg("住所を調べています…");
    const r = await fetch(`/api/admin/gifts/zip?code=${code}`, { cache: "no-store", credentials: "same-origin" }).catch(() => null);
    const j = r ? ((await r.json().catch(() => null)) as { address?: string } | null) : null;
    const addr = j?.address ?? "";
    if (!addr) {
      setZipMsg("この郵便番号の住所が見つかりませんでした");
      return;
    }
    if (!current.trim() || current === lastAutoAddress.current) {
      lastAutoAddress.current = addr;
      setC((p) => ({ ...p, address: addr }));
      setZipMsg("住所を入れました。番地・ビル名を続けて入れてください");
    } else if (!current.startsWith(addr)) {
      setZipMsg(`郵便番号の住所は「${addr}」です（今の住所はそのままにしています）`);
    } else {
      setZipMsg("");
    }
  };

  const onZip = (v: string) => {
    const digits = v.replace(/[^\d]/g, "");
    const formatted = digits.length === 7 ? `${digits.slice(0, 3)}-${digits.slice(3)}` : v;
    set({ zip: formatted });
    if (digits.length === 7) void lookupZip(digits, c.address);
    else setZipMsg("");
  };

  const readCard = async (file: File) => {
    setScan("busy");
    setScanMsg("名刺を読み取っています…（10秒ほど）");
    const form = new FormData();
    form.set("file", file);
    const r = await fetch("/api/admin/gifts/card-scan", { method: "POST", body: form, credentials: "same-origin" }).catch(() => null);
    const j = r ? ((await r.json().catch(() => null)) as { fields?: Partial<GiftContact>; error?: string } | null) : null;
    if (!r || !r.ok || !j?.fields) {
      setScan("error");
      setScanMsg(j?.error || "読み取れませんでした。もう一度お試しください");
      return;
    }
    const f = j.fields;
    let filled = 0;
    setC((p) => {
      const next = { ...p };
      for (const k of ["org", "dept", "name", "kana", "zip", "address", "tel", "mobile", "email"] as const) {
        const v = (f[k] as string | undefined)?.trim();
        // 新しい方は全部入れる。直すときは、空の欄だけ埋める（入れてある内容は消さない）
        if (v && (!p[k] || !value.org && !value.name)) {
          next[k] = v;
          filled++;
        }
      }
      if (f.name && next.honorific === "御中") next.honorific = "様";
      if (!next.cardDate) next.cardDate = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Tokyo" });
      return next;
    });
    setScan("done");
    setScanMsg("読み取りました。まちがいがないか確かめてから「保存する」を押してください");
    if (f.zip && !f.address) void lookupZip(f.zip, "");
    void filled;
  };
  const field = (label: string, key: keyof GiftContact, placeholder = "") => (
    <label className="block text-xs text-slate-600">
      {label}
      <Input value={String(c[key] ?? "")} placeholder={placeholder} onChange={(e) => set({ [key]: e.target.value } as Partial<GiftContact>)} />
    </label>
  );
  return (
    <div className="space-y-3 rounded-xl border-2 border-[#5F735D] bg-white p-4 shadow-sm" data-gift-contact-form>
      {title && <p className="text-base font-bold text-gray-900">{title}</p>}
      {/* 第44便: 名刺の写真から読み取る（写真は保存しない） */}
      <div className="flex flex-wrap items-center gap-3 rounded-lg bg-[#EFF3EE] p-3">
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (f) void readCard(f);
          }}
        />
        <button
          type="button"
          disabled={scan === "busy"}
          onClick={() => fileRef.current?.click()}
          className="min-h-[44px] rounded-full bg-[#5F735D] px-4 text-sm font-medium text-white transition-transform hover:bg-[#4F614D] active:scale-95 disabled:opacity-60"
        >
          {scan === "busy" ? "読み取り中…" : "📷 名刺の写真から読み取る"}
        </button>
        <span className={`text-xs ${scan === "error" ? "text-rose-700" : "text-[#3C4F3D]"}`} role="status" aria-live="polite">
          {scanMsg || "写真を選ぶと、会社名・お名前・住所・電話などが自動で入ります（写真は保存しません）"}
        </span>
      </div>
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
        <label className="block text-xs text-slate-600">
          郵便番号（7けたで住所が自動で入ります）
          <Input value={c.zip} inputMode="numeric" placeholder="525-0000" onChange={(e) => onZip(e.target.value)} />
        </label>
        <div className="sm:col-span-2">
          {field("住所", "address")}
          {zipMsg && <p className="mt-0.5 text-[11px] text-[#5F735D]" role="status">{zipMsg}</p>}
        </div>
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
