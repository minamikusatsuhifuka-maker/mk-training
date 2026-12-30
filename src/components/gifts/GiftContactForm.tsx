"use client";

// 第37便→第49便: 関係先の名簿の1件を入れる・直す欄（院長と任された人だけが使う）
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { GIFT_CATEGORIES, GIFT_KINDS, handOver, honorificOf, type GiftContact } from "@/lib/gifts";

const DIFF_KEYS = ["org", "dept", "name", "kana", "zip", "address", "tel", "mobile", "email"] as const;
type Diff = { key: (typeof DIFF_KEYS)[number]; now: string; read: string };
const DIFF_LABEL: Record<Diff["key"], string> = { org: "会社名", dept: "部署・役職", name: "お名前", kana: "ふりがな", zip: "郵便番号", address: "住所", tel: "電話", mobile: "携帯", email: "メール" };
const normSame = (v: string) => v.normalize("NFKC").replace(/[\s\u3000\-‐‑–—―−ー]/g, "").toLowerCase();

export function ContactForm({
  value,
  saving,
  onSave,
  onCancel,
  onDelete,
  title,
  staffNames = [],
}: {
  value: GiftContact;
  /** 第49便: 院内の担当の候補（スタッフ名簿） */
  staffNames?: string[];
  saving: boolean;
  onSave: (c: GiftContact) => void;
  onCancel: () => void;
  /** 第43便: 名簿から消す（あるときだけボタンを出す） */
  onDelete?: () => void;
  title?: string;
}) {
  const [c, setC] = useState<GiftContact>(value);
  const [handed, setHanded] = useState(false);
  const [diffs, setDiffs] = useState<Diff[]>([]);
  const set = (patch: Partial<GiftContact>) => setC((p) => ({ ...p, ...patch }));
  // 第44便: 名簿の写真の読み取り・郵便番号から住所
  const [scan, setScan] = useState<"idle" | "busy" | "done" | "error">("idle");
  const [scanMsg, setScanMsg] = useState("");
  const [zipMsg, setZipMsg] = useState("");
  const lastAutoAddress = useRef("");
  const fileRef = useRef<HTMLInputElement>(null);
  const camRef = useRef<HTMLInputElement>(null);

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
    setScanMsg("読み取っています…（10秒ほど）");
    setDiffs([]);
    const form = new FormData();
    form.set("file", file);
    const r = await fetch("/api/admin/gifts/card-scan", { method: "POST", body: form, credentials: "same-origin" }).catch(() => null);
    const j = r ? ((await r.json().catch(() => null)) as { fields?: Partial<GiftContact>; kind?: string; error?: string } | null) : null;
    if (!r || !r.ok || !j?.fields) {
      setScan("error");
      setScanMsg(j?.error || "読み取れませんでした。もう一度お試しください");
      return;
    }
    const f = j.fields;
    const isCard = (j.kind ?? "card") === "card";
    const found: Diff[] = [];
    const fresh = !value.org && !value.name;
    const next = { ...c };
    for (const k of DIFF_KEYS) {
      const v = (f[k] as string | undefined)?.trim();
      if (!v) continue;
      // 新しい方は全部入れる。直すときは、空の欄だけ埋める（入れてある内容は消さない）
      if (!c[k] || fresh) {
        next[k] = v;
      } else if (normSame(c[k]) !== normSame(v)) {
        // 第64便: 入れてある内容とちがうとき（引っ越し・担当の交代など）は、置きかえるかを選べるように出す
        found.push({ key: k, now: c[k], read: v });
      }
    }
    if (isCard && !next.cardDate) next.cardDate = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Tokyo" });
    setC(next);
    setDiffs(found);
    setScan("done");
    setScanMsg("読み取りました。まちがいがないか確かめてから「保存する」を押してください");
    if (f.zip && !f.address) void lookupZip(f.zip, "");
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
        {/* 第65便: 「カメラで撮る」と「取り込んだ写真から選ぶ」の2つ */}
        <input
          ref={camRef}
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
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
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
          onClick={() => camRef.current?.click()}
          className="min-h-[44px] rounded-full bg-[#5F735D] px-4 text-sm font-medium text-white transition-transform hover:bg-[#4F614D] active:scale-95 disabled:opacity-60"
        >
          {scan === "busy" ? "読み取り中…" : "📷 カメラで撮る"}
        </button>
        <button
          type="button"
          disabled={scan === "busy"}
          onClick={() => fileRef.current?.click()}
          className="min-h-[44px] rounded-full border border-[#5F735D] bg-white px-4 text-sm font-medium text-[#3C4F3D] transition-transform active:scale-95 disabled:opacity-60"
        >
          🖼 取り込んだ写真から選ぶ
        </button>
        <span className={`text-xs ${scan === "error" ? "text-rose-700" : "text-[#3C4F3D]"}`} role="status" aria-live="polite">
          {scanMsg || "名刺・はがき・書類を撮るか、取り込んだ写真を選ぶと、会社名・お名前・住所・電話などが自動で入ります。はがき・封筒は差出人を読みます（写真は保存しません）"}
        </span>
      </div>
      {diffs.length > 0 && (
        <div className="space-y-2 rounded-lg border border-amber-300 bg-amber-50 p-3" data-scan-diffs>
          <p className="text-sm font-medium text-amber-900">写真の内容が、入れてある内容とちがいます。新しくする欄を選んでください</p>
          {diffs.map((d) => (
            <div key={d.key} className="flex flex-wrap items-center gap-2 text-sm">
              <span className="w-20 shrink-0 text-xs text-gray-600">{DIFF_LABEL[d.key]}</span>
              <span className="text-gray-500 line-through">{d.now}</span>
              <span aria-hidden="true">→</span>
              <span className="font-medium text-gray-900">{d.read}</span>
              <button
                type="button"
                onClick={() => {
                  setC((p) => ({ ...p, [d.key]: d.read }));
                  setDiffs((x) => x.filter((y) => y.key !== d.key));
                }}
                className="min-h-[36px] rounded-full bg-[#5F735D] px-3 text-xs font-medium text-white active:scale-95 transition-transform"
              >
                新しくする
              </button>
              <button type="button" onClick={() => setDiffs((x) => x.filter((y) => y.key !== d.key))} className="text-xs text-gray-600 underline underline-offset-2">
                今のまま
              </button>
            </div>
          ))}
        </div>
      )}
      <div className="grid gap-2 sm:grid-cols-3">
        <label className="block text-xs text-slate-600">
          区分
          <select value={c.category} onChange={(e) => set({ category: e.target.value })} className="mt-0.5 h-9 w-full rounded-md border border-slate-300 bg-white px-2 text-sm">
            {(GIFT_CATEGORIES as readonly string[]).includes(c.category) || !c.category ? null : <option>{c.category}</option>}
            {GIFT_CATEGORIES.filter((x) => x !== "取引先" && x !== "団体").map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
        {field("会社・団体名", "org")}
        {field("部署・役職", "dept")}
        {field("お名前", "name")}
        {field("ふりがな", "kana")}
        <label className="block text-xs text-slate-600">
          敬称（自動）
          <select value={c.honorific === "先生" ? "先生" : ""} onChange={(e) => set({ honorific: e.target.value })} className="mt-0.5 h-9 w-full rounded-md border border-slate-300 bg-white px-2 text-sm">
            <option value="">{`自動（今は「${honorificOf({ ...c, honorific: "" }) || "—"}」）`}</option>
            <option value="先生">先生（医師・先生とお呼びする方）</option>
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

      {/* 第49便: だれに・どう連絡するか（院内の担当・先方の担当の移り変わり） */}
      <div className="grid gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 sm:grid-cols-3">
        {field("どんなことでお世話になっている方か", "whatFor", "例：薬の卸・注文、税務、機器の保守")}
        <label className="block text-xs text-slate-600">
          院内の担当
          <select value={c.staffInCharge} onChange={(e) => set({ staffInCharge: e.target.value })} className="mt-0.5 h-9 w-full rounded-md border border-slate-300 bg-white px-2 text-sm">
            <option value="">（決めていない）</option>
            {c.staffInCharge && !staffNames.includes(c.staffInCharge) && <option>{c.staffInCharge}</option>}
            {staffNames.map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
        {field("連絡のしかた", "howToContact", "例：注文はFAX、急ぎは携帯")}
        {/* 第171便: スタッフ全員に連絡先を見せる（休診日の画面の「📞 関係先・設備」） */}
        <label className="flex min-h-[44px] items-center gap-2 text-xs text-slate-600 sm:col-span-3">
          <input type="checkbox" checked={c.staffVisible} onChange={(e) => set({ staffVisible: e.target.checked })} />
          スタッフにも連絡先を見せる（会社名・お名前・電話・メール・用件・連絡のしかた・院内の担当だけ。住所・メモ・贈り物の記録は見せません）
        </label>
        {value.name && !handed && (
          <div className="sm:col-span-3">
            <button
              type="button"
              onClick={() => {
                setC((p) => handOver(p, new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Tokyo" })));
                setHanded(true);
              }}
              className="min-h-[40px] rounded-full border border-[#5F735D] bg-white px-4 text-sm text-[#3C4F3D] active:scale-95 transition-transform"
            >
              🔁 先方の担当の方が変わった
            </button>
            <span className="ml-2 text-[11px] text-slate-500">今の {value.name} 様を「前の担当」に残して、新しい方を入れる欄を空けます（会社の住所・電話はそのまま）</span>
          </div>
        )}
        {handed && <p className="sm:col-span-3 text-xs font-medium text-[#3C4F3D]">上の「お名前・部署・携帯・メール」に新しい方を入れて、保存してください。名刺の写真からも入れられます。</p>}
        {c.past.length > 0 && (
          <details className="sm:col-span-3 text-xs text-slate-600">
            <summary className="cursor-pointer">前の担当（{c.past.length}人）</summary>
            <ul className="mt-1 space-y-0.5">
              {c.past.map((x, i) => (
                <li key={i}>
                  {x.until && `〜${x.until}　`}
                  {[x.dept, x.name && `${x.name} 様`].filter(Boolean).join(" ")}
                  {x.memo && `（${x.memo}）`}
                </li>
              ))}
            </ul>
          </details>
        )}
      </div>
      <div className="flex flex-wrap gap-3 text-sm">
        <span className="text-xs text-slate-600">年賀状・お歳暮など（送る方だけ印）：</span>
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
