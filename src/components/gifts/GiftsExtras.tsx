"use client";

// 第171便: 関係先の名簿の追加部分
//   GiftsEquipment … 🛠 設備（点検・修理の連絡先と院内の担当）。担当が直す
//   KyushinVendorImport … 旧院内アプリ（休診日の段取り）の関係先・担当者・設備を取り込む（何度やっても重ならない）
import { useState } from "react";
import { type GiftBook, type GiftEquipment, newId } from "@/lib/gifts";

const btn = "min-h-[44px] rounded-full border border-gray-300 bg-white px-3 text-sm text-gray-700 hover:bg-gray-50";
const btnMain = "min-h-[44px] rounded-full bg-[#5F735D] px-4 text-sm font-medium text-white";
const inp = "h-10 w-full rounded-md border border-slate-300 bg-white px-2 text-sm";

export function GiftsEquipment({ book, commit, staffNames }: { book: GiftBook; commit: (b: GiftBook, msg: string) => void; staffNames: string[] }) {
  const [edit, setEdit] = useState<GiftEquipment | null>(null);
  const [showOff, setShowOff] = useState(false);
  const list = book.equipment.filter((e) => showOff || !e.archived);
  const orgOf = (id: string) => {
    const c = book.contacts.find((x) => x.id === id);
    return c ? [c.org, c.name].filter(Boolean).join(" ") : "";
  };
  const save = (e: GiftEquipment) => {
    if (!e.name.trim()) return;
    const exists = book.equipment.some((x) => x.id === e.id);
    commit({ ...book, equipment: exists ? book.equipment.map((x) => (x.id === e.id ? e : x)) : [...book.equipment, e] }, exists ? "設備を直しました" : "設備を足しました");
    setEdit(null);
  };
  return (
    <section className="space-y-2 rounded-xl border border-[#E3DED6] bg-white p-3" data-gifts-equipment>
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="flex-1 text-base font-semibold text-gray-900">🛠 設備（{book.equipment.filter((e) => !e.archived).length}）</h2>
        <label className="flex min-h-[44px] items-center gap-1 text-xs">
          <input type="checkbox" checked={showOff} onChange={(e) => setShowOff(e.target.checked)} /> 使っていないものも
        </label>
        <button type="button" className={btn} onClick={() => setEdit({ id: newId("eq"), name: "", model: "", place: "", contactId: "", staffInCharge: "", note: "", archived: false, legacyId: "" })}>
          ＋ 設備
        </button>
      </div>
      <p className="text-xs text-gray-500">点検・修理のときの連絡先と院内の担当です。スタッフ全員が見られます（休診日の画面の「📞 関係先・設備」）。</p>
      {edit && (
        <div className="grid gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 sm:grid-cols-2">
          <label className="text-xs text-slate-600">
            名前
            <input className={inp} value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} />
          </label>
          <label className="text-xs text-slate-600">
            型番
            <input className={inp} value={edit.model} onChange={(e) => setEdit({ ...edit, model: e.target.value })} />
          </label>
          <label className="text-xs text-slate-600">
            置き場所
            <input className={inp} value={edit.place} onChange={(e) => setEdit({ ...edit, place: e.target.value })} />
          </label>
          <label className="text-xs text-slate-600">
            点検・修理の連絡先
            <select className={inp} value={edit.contactId} onChange={(e) => setEdit({ ...edit, contactId: e.target.value })}>
              <option value="">（決めていない）</option>
              {book.contacts.filter((c) => !c.archived).map((c) => (
                <option key={c.id} value={c.id}>
                  {[c.org, c.name].filter(Boolean).join(" ")}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs text-slate-600">
            院内の担当
            <input className={inp} list="eq-staff" value={edit.staffInCharge} onChange={(e) => setEdit({ ...edit, staffInCharge: e.target.value })} />
            <datalist id="eq-staff">
              {staffNames.map((n) => (
                <option key={n} value={n} />
              ))}
            </datalist>
          </label>
          <label className="flex min-h-[44px] items-center gap-2 text-xs text-slate-600">
            <input type="checkbox" checked={edit.archived} onChange={(e) => setEdit({ ...edit, archived: e.target.checked })} /> 今は使っていない（記録は残す）
          </label>
          <label className="text-xs text-slate-600 sm:col-span-2">
            メモ（点検・修理の記録など）
            <textarea className={`${inp} h-auto py-1`} rows={3} value={edit.note} onChange={(e) => setEdit({ ...edit, note: e.target.value })} />
          </label>
          <div className="flex justify-end gap-2 sm:col-span-2">
            <button type="button" className={btn} onClick={() => setEdit(null)}>
              キャンセル
            </button>
            <button type="button" className={btnMain} onClick={() => save(edit)}>
              保存
            </button>
          </div>
        </div>
      )}
      {list.length === 0 && <p className="text-xs text-gray-500">まだありません</p>}
      <ul className="divide-y divide-gray-100">
        {list.map((e) => (
          <li key={e.id}>
            <button type="button" className="flex min-h-[44px] w-full flex-wrap items-center gap-2 py-1 text-left text-sm" onClick={() => setEdit(e)}>
              <span className={`flex-1 ${e.archived ? "text-gray-400" : "text-gray-900"}`}>
                {e.name}
                {e.model && <span className="text-xs text-gray-500">（{e.model}）</span>}
              </span>
              <span className="text-xs text-gray-500">{[e.place, orgOf(e.contactId), e.staffInCharge && `担当 ${e.staffInCharge}`].filter(Boolean).join("・")}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

type Verify = { label: string; old: number; now: number; ok: boolean }[];
export function KyushinVendorImport({ onDone }: { onDone: () => void }) {
  const [data, setData] = useState<unknown>(null);
  const [res, setRes] = useState<{ verify: Verify; added?: Record<string, number>; preview?: boolean } | null>(null);
  const [msg, setMsg] = useState("");
  const send = async (mode: "preview" | "apply", d: unknown) => {
    setMsg("");
    const r = await fetch("/api/admin/gifts", { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "same-origin", body: JSON.stringify({ action: "importKyushin", mode, data: d }) }).catch(() => null);
    const j = (await r?.json().catch(() => null)) as { verify?: Verify; added?: Record<string, number>; error?: string } | null;
    if (!r?.ok || !j?.verify) return setMsg(`⚠️ ${j?.error ?? "読めませんでした"}`);
    setRes({ verify: j.verify, added: j.added, preview: mode === "preview" });
    if (mode === "apply") {
      setMsg("✅ 取り込みました");
      onDone();
    }
  };
  const pick = (f?: File) => {
    if (!f) return;
    const fr = new FileReader();
    fr.onload = () => {
      try {
        const j = JSON.parse(String(fr.result).replace(/^\uFEFF/, ""));
        const all = (Array.isArray(j) ? j[0]?.all_data : j.all_data) as Record<string, unknown> | undefined;
        if (!all || !Array.isArray(all.kyu_vendors)) return setMsg("⚠️ 院内アプリ_全データ_….json を選んでください");
        const keep = ["staff", "kyu_vendors", "kyu_vendor_contacts", "kyu_equipment", "kyu_karte_notes"];
        const slim = { all_data: Object.fromEntries(keep.map((k) => [k, all[k] ?? []])) };
        setData(slim);
        void send("preview", slim);
      } catch {
        setMsg("⚠️ ファイルを読めませんでした");
      }
    };
    fr.readAsText(f);
  };
  return (
    <details className="rounded-xl border border-[#E3DED6] bg-white p-3">
      <summary className="cursor-pointer text-sm font-semibold">📦 休診日の段取り（旧院内アプリ）の関係先・設備を取り込む</summary>
      <div className="mt-2 space-y-2 text-sm">
        <p className="text-xs text-gray-500">院内アプリ_全データ_….json を選ぶと、会社・先方の担当者・設備の数を確かめてから取り込めます。取り込んだ関係先は「スタッフにも見せる」になります（住所・メモ・贈り物の記録は見せません）。何度やっても重なりません。</p>
        <label className={`${btn} inline-flex cursor-pointer items-center`}>
          📂 ファイルを選ぶ
          <input type="file" accept=".json,application/json" className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
        </label>
        {msg && <p className={msg.startsWith("⚠️") ? "text-[#A9443C]" : "text-[#2F5A3A]"}>{msg}</p>}
        {res && (
          <div className="space-y-1 text-xs">
            {res.verify.map((v) => (
              <p key={v.label}>
                {v.label}：旧アプリ {v.old}件 → ポータル {v.now}件 {res.preview ? "" : v.ok ? "✓" : "✗"}
              </p>
            ))}
            {res.preview && (
              <div className="flex justify-end">
                <button type="button" className={btnMain} onClick={() => send("apply", data)}>
                  この内容で取り込む
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </details>
  );
}
